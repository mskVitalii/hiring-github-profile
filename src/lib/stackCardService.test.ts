import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const scanUser = vi.fn();
const getProfileScan = vi.fn();
vi.mock('./github', async (importOriginal) => ({
  ...(await importOriginal<typeof import('./github')>()),
  scanUser: (...args: unknown[]) => scanUser(...args),
}));
vi.mock('./profileCache', () => ({
  getProfileScan: (...args: unknown[]) => getProfileScan(...args),
}));

const { BadTokenError, NotFoundError, RateLimitError } = await import('./github');
const {
  CARD_CACHE_CONTROL,
  CARD_KEY_PREFIX,
  CARD_NOT_FOUND_CACHE_CONTROL,
  CARD_RETRY_CACHE_CONTROL,
  CARD_UNAVAILABLE_CACHE_CONTROL,
  cardCacheControl,
  clearCardMemory,
  getCardData,
} = await import('./stackCardService');

const scan = (login: string, warnings: string[] = []) => ({
  user: { login, name: null, bio: null, avatar_url: '', html_url: '', public_repos: 1 },
  repos: [],
  categories: [],
  totalRepos: 1,
  deepScannedRepos: 0,
  mode: 'basic',
  warnings,
});
const card = (login: string) => ({
  login,
  name: login,
  avatar: null,
  languages: [],
  techs: [],
  totalRepos: 1,
  totalStars: 0,
  mode: 'basic',
});

/** Fake Upstash REST endpoint backed by a Map; avatars are not reachable */
function fakeRedis(initial: Record<string, unknown> = {}) {
  const data = new Map(Object.entries(initial).map(([k, v]) => [k, JSON.stringify(v)]));
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string | URL, init?: RequestInit) => {
      if (String(url) !== 'https://redis.example') return new Response('', { status: 404 });
      const [cmd, key, value] = JSON.parse(String(init!.body));
      if (cmd === 'SET') data.set(key, value);
      return new Response(JSON.stringify({ result: cmd === 'GET' ? (data.get(key) ?? null) : 'OK' }));
    }),
  );
  return data;
}

vi.spyOn(console, 'error').mockImplementation(() => {});

describe('getCardData', () => {
  beforeEach(() => {
    vi.stubEnv('GITHUB_TOKEN', 'server-token');
    vi.stubEnv('KV_REST_API_URL', 'https://redis.example');
    vi.stubEnv('KV_REST_API_TOKEN', 'secret');
    clearCardMemory();
  });
  afterEach(() => {
    scanUser.mockReset();
    getProfileScan.mockReset();
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it('runs a cheap basic scan on the server token and stores the card under its own prefix', async () => {
    const store = fakeRedis();
    scanUser.mockResolvedValueOnce(scan('Octo'));

    const lookup = await getCardData('octo');
    expect(lookup).toMatchObject({ kind: 'ok', fresh: true, data: { login: 'Octo', avatar: null } });
    const [login, token, , options] = scanUser.mock.calls[0];
    expect([login, token]).toEqual(['octo', 'server-token']);
    expect(options).toMatchObject({ deep: false, repoPages: 1 });
    expect(JSON.parse(store.get(`${CARD_KEY_PREFIX}octo`)!).data.login).toBe('Octo');
    expect([...store.keys()].some((k) => k.startsWith('hgp:scan:'))).toBe(false);
    expect(cardCacheControl(lookup)).toBe(CARD_CACHE_CONTROL);
  });

  it('serves a fresh stored card without touching GitHub, and caches in memory', async () => {
    fakeRedis({ [`${CARD_KEY_PREFIX}octo`]: { at: Date.now() - 1000, data: card('octo') } });
    await expect(getCardData('Octo')).resolves.toMatchObject({ kind: 'ok', fresh: true });
    await getCardData('octo');
    expect(scanUser).not.toHaveBeenCalled();
    expect(fetch).toHaveBeenCalledTimes(1);
  });

  it('uses the gallery scan for gallery logins, never a separate scan', async () => {
    fakeRedis();
    getProfileScan.mockResolvedValueOnce({ ...scan('torvalds'), mode: 'deep' });
    await expect(getCardData('torvalds')).resolves.toMatchObject({
      kind: 'ok',
      data: { name: 'Linus Torvalds', mode: 'deep' },
    });
    expect(scanUser).not.toHaveBeenCalled();
  });

  it('serves a stale stored card when GitHub refuses, with a short cache', async () => {
    fakeRedis({ [`${CARD_KEY_PREFIX}octo`]: { at: Date.now() - 3 * 86_400_000, data: card('octo') } });
    scanUser.mockRejectedValue(new RateLimitError('limit'));
    const lookup = await getCardData('octo');
    expect(lookup).toMatchObject({ kind: 'ok', fresh: false, data: { login: 'octo' } });
    expect(cardCacheControl(lookup)).toBe(CARD_RETRY_CACHE_CONTROL);
  });

  it('retries without the token when it is rejected', async () => {
    fakeRedis();
    scanUser.mockRejectedValueOnce(new BadTokenError('expired')).mockResolvedValueOnce(scan('octo'));
    await expect(getCardData('octo')).resolves.toMatchObject({ kind: 'ok' });
    expect(scanUser.mock.calls[1][1]).toBeUndefined();
  });

  it('is unavailable (not an error) when rate limited with nothing stored', async () => {
    fakeRedis();
    scanUser.mockRejectedValue(new RateLimitError('limit'));
    const lookup = await getCardData('octo');
    expect(lookup).toEqual({ kind: 'unavailable' });
    expect(cardCacheControl(lookup)).toBe(CARD_UNAVAILABLE_CACHE_CONTROL);
    // Remembered briefly: a burst of camo fetches doesn't hammer GitHub
    await getCardData('octo');
    expect(scanUser).toHaveBeenCalledTimes(2); // token + tokenless retry, once
  });

  it('reports unknown users as not found', async () => {
    fakeRedis();
    scanUser.mockRejectedValueOnce(new NotFoundError('gone'));
    const lookup = await getCardData('ghost');
    expect(lookup).toEqual({ kind: 'not_found' });
    expect(cardCacheControl(lookup)).toBe(CARD_NOT_FOUND_CACHE_CONTROL);
  });

  it('does not store partial scans', async () => {
    const store = fakeRedis();
    scanUser.mockResolvedValueOnce(scan('octo', ['rate limited mid-scan']));
    const lookup = await getCardData('octo');
    expect(lookup).toMatchObject({ kind: 'ok', fresh: false });
    expect(store.size).toBe(0);
  });

  it('works without a store', async () => {
    vi.stubEnv('KV_REST_API_URL', '');
    vi.stubGlobal('fetch', vi.fn(async () => new Response('', { status: 404 })));
    scanUser.mockResolvedValueOnce(scan('octo'));
    await expect(getCardData('octo')).resolves.toMatchObject({ kind: 'ok', fresh: true });
  });
});
