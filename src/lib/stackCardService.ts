import { isGalleryLogin } from './gallery';
import { BadTokenError, NotFoundError, RateLimitError, scanUser } from './github';
import { smallAvatarUrl } from './ogCard';
import { getProfileScan } from './profileCache';
import { readStoredJson, writeStoredJson } from './scanStore';
import { cardDataFromScan, type CardData } from './stackCard';
import type { ScanResult } from './types';

/**
 * Data for /card/<login>.svg. Anyone can embed a card for any login and
 * GitHub's camo proxy re-fetches images, so every layer is cached and a card
 * never costs more than a cheap scan per login per day:
 *
 * 1. CDN: CARD_CACHE_CONTROL (a day fresh, a week stale-while-revalidate).
 *    Query variants (?theme, ?hide) are separate CDN entries but share 2–4.
 * 2. Per-instance memory (bounded).
 * 3. Shared store (Redis, `hgp:card:v1:<login>`): compact card data with the
 *    avatar embedded, fresh for a day, kept for a month as a fallback.
 * 4. GitHub. Gallery logins reuse the gallery scan (getProfileScan: its own
 *    store entry, written by the build's prerender sweep). Everyone else gets
 *    a basic scan on the server token: user + first 100 repos (2 API
 *    requests) + root manifests from raw.githubusercontent.com. Never deep.
 */
export const CARD_CACHE_CONTROL =
  'public, max-age=3600, s-maxage=86400, stale-while-revalidate=604800';
/** Partial scan or stale stored data: fine to show, retry soon */
export const CARD_RETRY_CACHE_CONTROL =
  'public, max-age=600, s-maxage=600, stale-while-revalidate=3600';
/** "Temporarily unavailable" placeholder: never stick on the CDN */
export const CARD_UNAVAILABLE_CACHE_CONTROL = 'public, max-age=60, s-maxage=120';
export const CARD_NOT_FOUND_CACHE_CONTROL = 'public, max-age=3600, s-maxage=3600';

export type CardLookup =
  | { kind: 'ok'; data: CardData; fresh: boolean }
  | { kind: 'not_found' }
  | { kind: 'unavailable' };

export function cardCacheControl(lookup: CardLookup): string {
  switch (lookup.kind) {
    case 'ok':
      return lookup.fresh ? CARD_CACHE_CONTROL : CARD_RETRY_CACHE_CONTROL;
    case 'not_found':
      return CARD_NOT_FOUND_CACHE_CONTROL;
    default:
      return CARD_UNAVAILABLE_CACHE_CONTROL;
  }
}

/** Separate from gallery scans (hgp:scan:v1:): different data, different freshness */
export const CARD_KEY_PREFIX = 'hgp:card:v1:';
const DAY = 24 * 60 * 60 * 1000;
const RETRY_TTL = 5 * 60 * 1000;
const UNAVAILABLE_TTL = 2 * 60 * 1000;
const NOT_FOUND_TTL = 60 * 60 * 1000;
const MAX_MEMORY_ENTRIES = 1000;

/** Basic scan: repos whose root manifest is probed (raw, no API quota) */
const CARD_MANIFEST_LIMIT = 15;
const AVATAR_SIZE = 96;
const AVATAR_MAX_BYTES = 64 * 1024;
const AVATAR_TIMEOUT_MS = 3000;

interface StoredCard {
  at: number;
  data: CardData;
}

function serverToken(): string | undefined {
  return (
    (import.meta.env.GITHUB_TOKEN as string | undefined) ||
    (typeof process !== 'undefined' ? process.env.GITHUB_TOKEN : undefined) ||
    undefined
  );
}

/** The cheap scan for any login: ~2 API requests, never deep */
async function basicScan(login: string): Promise<ScanResult> {
  const token = serverToken();
  const options = { deep: false, repoPages: 1, maxRepos: 100, manifestLimit: CARD_MANIFEST_LIMIT };
  try {
    return await scanUser(login, token, undefined, options);
  } catch (error) {
    // Rejected or exhausted token: the unauthenticated quota is separate
    if (token && (error instanceof BadTokenError || error instanceof RateLimitError)) {
      console.error(`[card] ${login}: ${(error as Error).message}; retrying without token`);
      return await scanUser(login, undefined, undefined, options);
    }
    throw error;
  }
}

function scanForCard(login: string): Promise<ScanResult> {
  return isGalleryLogin(login) ? getProfileScan(login) : basicScan(login);
}

/** Small avatar as a data URL: camo doesn't load external images inside an SVG */
export async function fetchAvatarDataUrl(url: string): Promise<string | null> {
  try {
    const parsed = new URL(smallAvatarUrl(url, AVATAR_SIZE));
    if (parsed.protocol !== 'https:' || !parsed.hostname.endsWith('.githubusercontent.com')) {
      return null;
    }
    const res = await fetch(parsed, { signal: AbortSignal.timeout(AVATAR_TIMEOUT_MS) });
    const type = res.headers.get('content-type')?.split(';')[0].trim() ?? '';
    if (!res.ok || !/^image\/(png|jpeg|gif|webp)$/.test(type)) return null;
    const bytes = Buffer.from(await res.arrayBuffer());
    if (bytes.length > AVATAR_MAX_BYTES) return null;
    return `data:${type};base64,${bytes.toString('base64')}`;
  } catch {
    return null;
  }
}

function isStoredCard(entry: StoredCard | null): entry is StoredCard {
  return Boolean(entry && typeof entry.at === 'number' && entry.data?.login);
}

async function loadCard(login: string): Promise<{ lookup: CardLookup; ttl: number }> {
  const key = CARD_KEY_PREFIX + login.toLowerCase();
  const raw = await readStoredJson<StoredCard>(key);
  const stored = isStoredCard(raw) ? raw : null;
  const age = stored ? Date.now() - stored.at : Infinity;
  if (stored && age < DAY) {
    return { lookup: { kind: 'ok', data: stored.data, fresh: true }, ttl: DAY - age };
  }

  let scan: ScanResult;
  try {
    scan = await scanForCard(login);
  } catch (error) {
    if (stored) {
      console.error(`[card] ${login}: scan failed (${(error as Error).message}), serving stored card`);
      return { lookup: { kind: 'ok', data: stored.data, fresh: false }, ttl: RETRY_TTL };
    }
    if (error instanceof NotFoundError) return { lookup: { kind: 'not_found' }, ttl: NOT_FOUND_TTL };
    console.error(`[card] ${login}: scan failed: ${(error as Error).message}`);
    return { lookup: { kind: 'unavailable' }, ttl: UNAVAILABLE_TTL };
  }

  const partial = scan.warnings.length > 0;
  if (partial && stored) {
    return { lookup: { kind: 'ok', data: stored.data, fresh: false }, ttl: RETRY_TTL };
  }
  const data: CardData = {
    ...cardDataFromScan(scan),
    avatar: await fetchAvatarDataUrl(scan.user.avatar_url),
  };
  if (partial) return { lookup: { kind: 'ok', data, fresh: false }, ttl: RETRY_TTL };
  await writeStoredJson(key, { at: Date.now(), data } satisfies StoredCard);
  return { lookup: { kind: 'ok', data, fresh: true }, ttl: DAY };
}

interface MemoryEntry {
  at: number;
  ttl: number;
  lookup: Promise<CardLookup>;
}
const memory = new Map<string, MemoryEntry>();

/** Never throws: every failure becomes a lookup the route can draw */
export function getCardData(login: string): Promise<CardLookup> {
  const key = login.toLowerCase();
  const hit = memory.get(key);
  if (hit && Date.now() - hit.at < hit.ttl) return hit.lookup;
  memory.delete(key);

  const entry: MemoryEntry = { at: Date.now(), ttl: UNAVAILABLE_TTL, lookup: Promise.resolve({ kind: 'unavailable' }) };
  entry.lookup = loadCard(login).then(
    ({ lookup, ttl }) => {
      entry.ttl = ttl;
      return lookup;
    },
    (error: unknown) => {
      console.error(`[card] ${login}: ${error instanceof Error ? error.message : String(error)}`);
      return { kind: 'unavailable' } as const;
    },
  );
  // Arbitrary logins: keep the map bounded (Map iterates oldest first)
  while (memory.size >= MAX_MEMORY_ENTRIES) memory.delete(memory.keys().next().value!);
  memory.set(key, entry);
  return entry.lookup;
}

/** Tests only */
export function clearCardMemory(): void {
  memory.clear();
}
