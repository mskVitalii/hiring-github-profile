import { GALLERY } from './gallery';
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
 * Complete scans of every gallery profile that could be scanned now. A failed
 * or partial scan is left out: that profile falls through to the SSR route,
 * which retries, instead of baking a broken page in until the next build.
 */
export async function scanGalleryForPrerender(): Promise<ScanResult[]> {
  if (!shouldPrerenderGallery()) return [];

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

  console.log(
    `[gallery] prerendering ${scans.length}/${logins.length} profiles` +
      (skipped.length ? `; served by SSR instead: ${skipped.join(', ')}` : ''),
  );
  return scans;
}
