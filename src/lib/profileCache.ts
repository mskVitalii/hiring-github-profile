import { isGalleryLogin } from './gallery';
import {
  BadTokenError,
  NotFoundError,
  RateLimitError,
  scanUser,
} from './github';
import { readStoredScan, writeStoredScan } from './scanStore';
import type { ScanResult } from './types';

/**
 * Gallery profiles are served pre-scanned: repos of famous developers change
 * slowly, so the CDN keeps a scan fresh for a day and may serve it stale for a
 * week while it revalidates in the background.
 */
export const PROFILE_CACHE_CONTROL =
  'public, max-age=0, s-maxage=86400, stale-while-revalidate=604800';

/**
 * A partial scan (rate limit hit mid-scan) is still worth showing, but must
 * not stick on the CDN for a day: retry it soon.
 */
export const PARTIAL_CACHE_CONTROL =
  'public, max-age=0, s-maxage=300, stale-while-revalidate=3600';

export function profileCacheControl(result: ScanResult): string {
  return result.warnings.length ? PARTIAL_CACHE_CONTROL : PROFILE_CACHE_CONTROL;
}

/** Top repos kept in a cached scan — enough for a README, small enough to inline */
const MAX_CACHED_REPOS = 100;
/**
 * Deep limits for server scans. ~1 + 1 + 30 + 20 API requests per profile:
 * a cold CDN (after a deploy) re-scans every gallery profile at once, and the
 * client defaults (80 + 40) would burn the 5000/h token quota in one sweep.
 */
const SERVER_LANGUAGE_LIMIT = 30;
const SERVER_TREE_LIMIT = 20;

const MEMORY_TTL = 24 * 60 * 60 * 1000;
const PARTIAL_MEMORY_TTL = 5 * 60 * 1000;

/** HTTP status for a failed scan: what went wrong, not a blanket 502 */
export function scanErrorStatus(error: unknown): number {
  if (error instanceof NotFoundError) return 404;
  if (error instanceof RateLimitError) return 503;
  return 502;
}

interface Entry {
  at: number;
  ttl: number;
  result: Promise<ScanResult>;
}

// Per-instance cache: covers dev and warm serverless instances between CDN misses
const memory = new Map<string, Entry>();
// Last successful scan per profile: served when GitHub refuses a fresh one
const lastGood = new Map<string, ScanResult>();

async function scanWithFallback(login: string): Promise<ScanResult> {
  // A server token unlocks the deep scan; without it we fall back to basic mode
  const token = import.meta.env.GITHUB_TOKEN || undefined;
  const options = {
    maxRepos: MAX_CACHED_REPOS,
    languageLimit: SERVER_LANGUAGE_LIMIT,
    treeLimit: SERVER_TREE_LIMIT,
  };

  try {
    return await scanUser(login, token, undefined, options);
  } catch (error) {
    // Bad or exhausted token: the unauthenticated quota is separate
    if (
      token &&
      (error instanceof BadTokenError || error instanceof RateLimitError)
    ) {
      console.error(
        `[profile] ${login}: deep scan failed (${(error as Error).message}), retrying without token`,
      );
      return await scanUser(login, undefined, undefined, options);
    }
    throw error;
  }
}

/** A scan and how long this instance may keep serving it */
interface Loaded {
  result: ScanResult;
  ttl: number;
}

/**
 * Shared store first (survives deploys and is shared by all instances), then
 * GitHub. A stored scan, even a stale one, beats a partial or failed scan.
 */
async function loadProfile(login: string): Promise<Loaded> {
  const stored = await readStoredScan(login);
  const age = stored ? Date.now() - stored.at : Infinity;
  if (stored && age < MEMORY_TTL) {
    return { result: stored.result, ttl: MEMORY_TTL - age };
  }

  let scan: ScanResult;
  try {
    scan = await scanWithFallback(login);
  } catch (error) {
    if (stored) {
      console.error(
        `[profile] ${login}: scan failed (${(error as Error).message}), serving stored scan`,
      );
      return { result: stored.result, ttl: PARTIAL_MEMORY_TTL };
    }
    throw error;
  }

  if (scan.warnings.length) {
    // Partial: retry soon, and prefer a complete stored scan meanwhile
    return { result: stored?.result ?? scan, ttl: PARTIAL_MEMORY_TTL };
  }
  await writeStoredScan(login, { at: Date.now(), result: scan });
  return { result: scan, ttl: MEMORY_TTL };
}

export function getProfileScan(login: string): Promise<ScanResult> {
  const key = login.toLowerCase();
  const hit = memory.get(key);
  if (hit && Date.now() - hit.at < hit.ttl) return hit.result;

  const result = loadProfile(login).then(
    (loaded) => {
      entry.ttl = loaded.ttl;
      const scan = loaded.result;
      // A partial scan never replaces a complete one
      const previous = lastGood.get(key);
      if (scan.warnings.length && previous && !previous.warnings.length) {
        return previous;
      }
      lastGood.set(key, scan);
      return scan;
    },
    (error: unknown) => {
      memory.delete(key);
      console.error(
        `[profile] ${login}: scan failed: ${error instanceof Error ? error.message : String(error)}`,
      );
      const previous = lastGood.get(key);
      if (previous) return previous;
      throw error;
    },
  );
  const entry: Entry = { at: Date.now(), ttl: MEMORY_TTL, result };
  memory.set(key, entry);
  return result;
}

export { isGalleryLogin };
