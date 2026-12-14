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
  beforeEach(() => vi.stubEnv('GITHUB_TOKEN', ''));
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
