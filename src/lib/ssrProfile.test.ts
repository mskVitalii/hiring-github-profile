import { afterEach, describe, expect, it, vi } from 'vitest';

const getProfileScan = vi.fn();
vi.mock('./profileCache', async (importOriginal) => ({
  ...(await importOriginal<typeof import('./profileCache')>()),
  getProfileScan: (login: string) => getProfileScan(login),
}));

const { loadSsrProfile } = await import('./ssrProfile');

describe('loadSsrProfile for gallery profiles', () => {
  afterEach(() => getProfileScan.mockReset());

  it('answers 503 + Retry-After instead of an empty 200 shell when the scan fails', async () => {
    getProfileScan.mockRejectedValue(new Error('rate limited'));
    const profile = await loadSsrProfile('torvalds');
    expect(profile).toMatchObject({ kind: 'page', status: 503, initialResult: null, retryAfter: 600 });
  });

  it('redirects to the gallery casing', async () => {
    expect(await loadSsrProfile('Torvalds')).toEqual({ kind: 'redirect', login: 'torvalds' });
  });
});
