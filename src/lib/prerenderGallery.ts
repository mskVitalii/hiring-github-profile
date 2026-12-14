import { DEFAULT_LOCALE, localeSegment, type Locale } from '../i18n';
import { findGalleryProfile, GALLERY } from './gallery';
import { getProfileScan } from './profileCache';
import type { ScanResult } from './types';

/** Build-time scans in flight: ~50 API requests each */
const CONCURRENCY = 6;

/**
 * Gallery pages are prerendered on production builds: static HTML on the CDN,
 * no scan on the click path. Preview builds skip it (they'd spend the token
 * quota on every push) and serve gallery profiles through the SSR route.
 * PRERENDER_GALLERY=true|false overrides.
 */
export function shouldPrerenderGallery(): boolean {
  const flag = process.env.PRERENDER_GALLERY;
  if (flag === 'true') return true;
  if (flag === 'false') return false;
  return process.env.VERCEL_ENV === 'production';
}

/**
 * Locales whose gallery profile pages (HTML + .md) are prerendered. Every
 * prerendered profile page inlines its scan for the React island (~100 KB),
 * so all locales × all profiles would be hundreds of MB of static output.
 * The other locales render the same page through the SSR route from the
 * cached scan (shared store / memory) and are cached on the CDN like the
 * prerendered ones (profileCacheControl): same URL, same HTML, first visit
 * per locale and day pays one function render, no GitHub request.
 * Chosen by speakers and search volume; see CLAUDE.md "i18n".
 */
export const PRERENDERED_PROFILE_LOCALES: readonly Locale[] = [
  DEFAULT_LOCALE, 'es', 'pt', 'fr', 'de', 'ru', 'ja', 'zh-CN', 'ko', 'ar',
];

export function prerendersProfiles(locale: Locale): boolean {
  return PRERENDERED_PROFILE_LOCALES.includes(locale);
}

/**
 * Complete scans of every gallery profile that could be scanned now. A failed
 * or partial scan is left out: that profile falls through to the SSR route,
 * which retries, instead of baking a broken page in until the next build.
 */
// One sweep per build, shared by every page that lists the gallery
let sweep: Promise<ScanResult[]> | undefined;

export function scanGalleryForPrerender(): Promise<ScanResult[]> {
  if (!shouldPrerenderGallery()) return Promise.resolve([]);
  return (sweep ??= sweepGallery());
}

/** The prerendered scan of one gallery profile, if it made it */
export async function prerenderedScan(login: string): Promise<ScanResult | undefined> {
  const key = login.toLowerCase();
  return (await scanGalleryForPrerender()).find((s) => s.user.login.toLowerCase() === key);
}

async function sweepGallery(): Promise<ScanResult[]> {

  const logins = GALLERY.flatMap((group) => group.profiles.map((p) => p.login));
  const scans: ScanResult[] = [];
  const skipped: string[] = [];
  let next = 0;

  const worker = async () => {
    while (next < logins.length) {
      const login = logins[next++];
      try {
        const scan = await getProfileScan(login);
        if (scan.warnings.length) skipped.push(`${login} (partial)`);
        else scans.push(scan);
      } catch (error) {
        skipped.push(`${login} (${(error as Error).message})`);
      }
    }
  };
  await Promise.all(Array.from({ length: CONCURRENCY }, worker));
  // Keep gallery order (workers finish out of order)
  const order = new Map(logins.map((l, i) => [l.toLowerCase(), i]));
  scans.sort((a, b) => order.get(a.user.login.toLowerCase())! - order.get(b.user.login.toLowerCase())!);

  console.log(
    `[gallery] prerendering ${scans.length}/${logins.length} profiles` +
      (skipped.length ? `; served by SSR instead: ${skipped.join(', ')}` : ''),
  );
  return scans;
}

/**
 * getStaticPaths entries for one locale's prerendered gallery profiles:
 * { params: { login, locale? }, props: { result, locale } }. Every locale reads
 * the same memoized sweep: one scan per profile per build.
 */
export async function galleryProfilePaths(locale: Locale) {
  if (!prerendersProfiles(locale)) return [];
  const scans = await scanGalleryForPrerender();
  // Lazy: these import the scan-derived indexes, which import this module
  const [{ loadLanguagePages }, { languagePageSlugs }, { ogImagePath }, { galleryOgImage }] = await Promise.all([
    import('./developerIndex'),
    import('./languageIndex'),
    import('./ogCard'),
    import('./ogImage'),
  ]);
  const languagePages = languagePageSlugs(await loadLanguagePages(locale));
  return Promise.all(
    scans.map(async (result) => {
      // The gallery's casing is the canonical URL
      const login = findGalleryProfile(result.user.login)?.login ?? result.user.login;
      // Generated preview image (rendered once per build), only if it rendered
      const image = await galleryOgImage(login);
      return {
        params: { login, ...(locale === DEFAULT_LOCALE ? {} : { locale: localeSegment(locale) }) },
        props: {
          result,
          locale,
          languagePages,
          ogImage: image ? { path: ogImagePath(login), alt: image.alt } : undefined,
        },
      };
    }),
  );
}
