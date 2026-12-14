import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const scanUser = vi.fn();
vi.mock('./github', async (importOriginal) => ({
  ...(await importOriginal<typeof import('./github')>()),
  scanUser: (...args: unknown[]) => scanUser(...args),
}));

const { BadTokenError, NotFoundError, RateLimitError } = await import('./github');
const { getProfileScan, profileCacheControl, scanErrorStatus, PARTIAL_CACHE_CONTROL } =
  await import('./profileCache');

const scan = (login: string, warnings: string[] = []) => ({
  user: { login },
  repos: [],
  categories: [],
  totalRepos: 0,
  deepScannedRepos: 0,
  mode: 'deep',
  warnings,
});

vi.spyOn(console, 'error').mockImplementation(() => {});

describe('getProfileScan', () => {
  // Deterministic regardless of the machine's own GITHUB_TOKEN
  beforeEach(() => {
    vi.stubEnv('GITHUB_TOKEN', '');
    vi.stubEnv('KV_REST_API_URL', '');
    vi.stubEnv('KV_REST_API_TOKEN', '');
    vi.stubEnv('UPSTASH_REDIS_REST_URL', '');
    vi.stubEnv('UPSTASH_REDIS_REST_TOKEN', '');
  });
  afterEach(() => {
    scanUser.mockReset();
    vi.unstubAllEnvs();
  });

  it('retries without the token when it is rejected', async () => {
    vi.stubEnv('GITHUB_TOKEN', 'bad');
    scanUser
      .mockRejectedValueOnce(new BadTokenError('rejected'))
      .mockResolvedValueOnce(scan('torvalds'));

    await expect(getProfileScan('torvalds')).resolves.toMatchObject({ user: { login: 'torvalds' } });
    expect(scanUser.mock.calls[0][1]).toBe('bad');
    expect(scanUser.mock.calls[1][1]).toBeUndefined();
  });

  it('serves the last good scan when GitHub refuses a fresh one', async () => {
    vi.useFakeTimers();
    try {
      scanUser.mockResolvedValueOnce(scan('antirez', ['partial']));
      await getProfileScan('antirez'); // partial: short memory TTL

      vi.advanceTimersByTime(10 * 60 * 1000);
      scanUser.mockRejectedValueOnce(new RateLimitError('limit'));
      await expect(getProfileScan('antirez')).resolves.toMatchObject({ warnings: ['partial'] });
      expect(scanUser).toHaveBeenCalledTimes(2);
    } finally {
      vi.useRealTimers();
    }
  });

  it('fails when there is nothing to fall back to', async () => {
    scanUser.mockRejectedValueOnce(new NotFoundError('gone'));
    await expect(getProfileScan('ghost')).rejects.toThrow('gone');
  });
});

describe('shared scan store', () => {
  /** Fake Upstash REST endpoint backed by a Map */
  function fakeRedis(initial: Record<string, unknown> = {}) {
    const data = new Map(Object.entries(initial).map(([k, v]) => [k, JSON.stringify(v)]));
    const fetchMock = vi.fn(async (_url: string, init: RequestInit) => {
      const [cmd, key, value] = JSON.parse(String(init.body));
      if (cmd === 'SET') data.set(key, value);
      const result = cmd === 'GET' ? (data.get(key) ?? null) : 'OK';
      return new Response(JSON.stringify({ result }));
    });
    vi.stubGlobal('fetch', fetchMock);
    return { data, fetchMock };
  }

  beforeEach(() => {
    vi.stubEnv('GITHUB_TOKEN', '');
    vi.stubEnv('KV_REST_API_URL', 'https://redis.example');
    vi.stubEnv('KV_REST_API_TOKEN', 'secret');
  });
  afterEach(() => {
    scanUser.mockReset();
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it('serves a fresh stored scan without touching GitHub', async () => {
    fakeRedis({ 'hgp:scan:v1:gaearon': { at: Date.now() - 1000, result: scan('gaearon') } });
    await expect(getProfileScan('gaearon')).resolves.toMatchObject({ user: { login: 'gaearon' } });
    expect(scanUser).not.toHaveBeenCalled();
  });

  it('stores complete scans, not partial ones', async () => {
    const { data } = fakeRedis();
    scanUser.mockResolvedValueOnce(scan('evanw'));
    await getProfileScan('evanw');
    expect(JSON.parse(data.get('hgp:scan:v1:evanw')!).result.user.login).toBe('evanw');

    scanUser.mockResolvedValueOnce(scan('pi0', ['partial']));
    await getProfileScan('pi0');
    expect(data.has('hgp:scan:v1:pi0')).toBe(false);
  });

  it('serves a stale stored scan when the fresh one fails', async () => {
    const old = Date.now() - 3 * 24 * 60 * 60 * 1000;
    fakeRedis({ 'hgp:scan:v1:matz': { at: old, result: scan('matz') } });
    scanUser.mockRejectedValueOnce(new RateLimitError('limit'));
    await expect(getProfileScan('matz')).resolves.toMatchObject({ user: { login: 'matz' } });
  });

  it('keeps working when the store is down', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response('', { status: 500 })));
    scanUser.mockResolvedValueOnce(scan('ry'));
    await expect(getProfileScan('ry')).resolves.toMatchObject({ user: { login: 'ry' } });
  });
});

describe('cache headers and statuses', () => {
  it('keeps partial scans on the CDN briefly', () => {
    expect(profileCacheControl(scan('a', ['x']) as never)).toBe(PARTIAL_CACHE_CONTROL);
    expect(profileCacheControl(scan('a') as never)).toContain('s-maxage=86400');
  });

  it('maps errors to honest statuses', () => {
    expect(scanErrorStatus(new NotFoundError())).toBe(404);
    expect(scanErrorStatus(new RateLimitError())).toBe(503);
    expect(scanErrorStatus(new Error())).toBe(502);
  });
});
