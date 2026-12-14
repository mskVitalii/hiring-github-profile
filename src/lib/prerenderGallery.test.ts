import { afterEach, describe, expect, it, vi } from 'vitest';

const getProfileScan = vi.fn();
vi.mock('./profileCache', () => ({ getProfileScan: (login: string) => getProfileScan(login) }));
vi.mock('./gallery', () => ({
  GALLERY: [{ title: 't', profiles: [{ login: 'ok' }, { login: 'partial' }, { login: 'broken' }] }],
}));

const load = async () => {
  vi.resetModules();
  return import('./prerenderGallery');
};
const { shouldPrerenderGallery } = await load();

vi.spyOn(console, 'log').mockImplementation(() => {});

describe('prerendered gallery', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    getProfileScan.mockReset();
  });

  it('runs on production builds only, unless overridden', () => {
    vi.stubEnv('PRERENDER_GALLERY', '');
    vi.stubEnv('VERCEL_ENV', 'preview');
    expect(shouldPrerenderGallery()).toBe(false);
    vi.stubEnv('VERCEL_ENV', 'production');
    expect(shouldPrerenderGallery()).toBe(true);
    vi.stubEnv('PRERENDER_GALLERY', 'false');
    expect(shouldPrerenderGallery()).toBe(false);
  });

  it('keeps complete scans; partial and failed ones fall back to SSR', async () => {
    vi.stubEnv('PRERENDER_GALLERY', 'true');
    getProfileScan.mockImplementation(async (login: string) => {
      if (login === 'broken') throw new Error('403');
      return { user: { login }, warnings: login === 'partial' ? ['limit'] : [] };
    });
    const { scanGalleryForPrerender } = await load();
    const scans = await scanGalleryForPrerender();
    expect(scans.map((s) => s.user.login)).toEqual(['ok']);
  });

  it('scans nothing when disabled', async () => {
    vi.stubEnv('PRERENDER_GALLERY', 'false');
    const { scanGalleryForPrerender } = await load();
    await expect(scanGalleryForPrerender()).resolves.toEqual([]);
    expect(getProfileScan).not.toHaveBeenCalled();
  });
});
