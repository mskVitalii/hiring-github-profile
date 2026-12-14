import type { ScanResult } from './types';

/**
 * Shared, persistent store for gallery scans (Upstash Redis REST API).
 *
 * The CDN cache and the in-memory cache both start empty after a deploy, so
 * without this every gallery profile is re-scanned against GitHub at once.
 * Optional: without credentials the store is a no-op and scans stay per
 * instance. Vercel's Upstash integration sets KV_REST_API_URL/_TOKEN.
 */

export interface StoredScan {
  /** When the scan finished (ms since epoch) */
  at: number;
  result: ScanResult;
}

/** Bump when ScanResult changes shape: old entries are ignored */
const KEY_PREFIX = 'hgp:scan:v1:';
/** Entries outlive their freshness: a stale scan beats a failed one */
const STORE_TTL_SECONDS = 30 * 24 * 60 * 60;
const TIMEOUT_MS = 2000;

function env(name: string): string | undefined {
  return (
    (import.meta.env[name] as string | undefined) ||
    (typeof process !== 'undefined' ? process.env[name] : undefined) ||
    undefined
  );
}

function credentials(): { url: string; token: string } | null {
  const url = env('KV_REST_API_URL') ?? env('UPSTASH_REDIS_REST_URL');
  const token = env('KV_REST_API_TOKEN') ?? env('UPSTASH_REDIS_REST_TOKEN');
  return url && token ? { url: url.replace(/\/+$/, ''), token } : null;
}

export function isScanStoreEnabled(): boolean {
  return credentials() !== null;
}

async function command(args: (string | number)[]): Promise<unknown> {
  const creds = credentials();
  if (!creds) return null;
  const res = await fetch(creds.url, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${creds.token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(args),
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  if (!res.ok) throw new Error(`Scan store: HTTP ${res.status}`);
  const data = (await res.json()) as { result?: unknown; error?: string };
  if (data.error) throw new Error(`Scan store: ${data.error}`);
  return data.result ?? null;
}

/**
 * Generic JSON entry. Never throws: the store is an optimisation, not a
 * dependency. Each caller owns its key prefix (scans, stack cards).
 */
export async function readStoredJson<T>(key: string): Promise<T | null> {
  try {
    const raw = await command(['GET', key]);
    return typeof raw === 'string' ? (JSON.parse(raw) as T) : null;
  } catch (error) {
    console.error(`[store] ${key}: read failed: ${(error as Error).message}`);
    return null;
  }
}

export async function writeStoredJson(
  key: string,
  value: unknown,
  ttlSeconds = STORE_TTL_SECONDS,
): Promise<void> {
  try {
    await command(['SET', key, JSON.stringify(value), 'EX', ttlSeconds]);
  } catch (error) {
    console.error(`[store] ${key}: write failed: ${(error as Error).message}`);
  }
}

export async function readStoredScan(login: string): Promise<StoredScan | null> {
  const entry = await readStoredJson<StoredScan>(KEY_PREFIX + login.toLowerCase());
  if (!entry || typeof entry.at !== 'number' || !entry.result) return null;
  entry.result.scannedAt ??= new Date(entry.at).toISOString();
  return entry;
}

export function writeStoredScan(login: string, entry: StoredScan): Promise<void> {
  return writeStoredJson(KEY_PREFIX + login.toLowerCase(), entry);
}
