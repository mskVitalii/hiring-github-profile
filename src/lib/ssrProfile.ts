import { findGalleryProfile } from './gallery';
import { getProfileScan, isGalleryLogin, profileCacheControl } from './profileCache';
import type { GitHubUser, ScanResult } from './types';
import { VALID_LOGIN } from './username';

export type ProfileUser = Pick<GitHubUser, 'login' | 'name' | 'bio' | 'avatar_url' | 'html_url'>;

export type SsrProfile =
  /** Same person, canonical casing: 301 to it */
  | { kind: 'redirect'; login: string }
  | {
      kind: 'page';
      status: 200 | 404 | 503;
      user: ProfileUser | null;
      initialResult: ScanResult | null;
      cacheControl?: string;
      /** Seconds, with status 503 */
      retryAfter?: number;
    };


/**
 * Data for the SSR profile route (any locale). Gallery profiles are normally
 * prerendered; this serves everyone else, and gallery profiles whose
 * build-time scan failed.
 */
export async function loadSsrProfile(rawUsername: string): Promise<SsrProfile> {
  if (!VALID_LOGIN.test(rawUsername)) {
    return { kind: 'page', status: 404, user: null, initialResult: null };
  }

  if (isGalleryLogin(rawUsername)) {
    // One URL per person: /Torvalds → /torvalds (canonical casing from gallery.ts)
    const canonicalLogin = findGalleryProfile(rawUsername)!.login;
    if (canonicalLogin !== rawUsername) return { kind: 'redirect', login: canonicalLogin };
    try {
      const initialResult = await getProfileScan(rawUsername);
      return {
        kind: 'page',
        status: 200,
        user: initialResult.user,
        initialResult,
        cacheControl: profileCacheControl(initialResult),
      };
    } catch {
      // The page still works for people (the app falls back to a browser
      // scan), but without the scan it is an empty shell with generic
      // metadata, the same for every profile and locale. Served as 200,
      // crawlers indexed such shells or dropped them as duplicates
      // ("Crawled - currently not indexed"); 503 + Retry-After tells them to
      // come back instead. Short CDN cache: retry soon, but spare GitHub a
      // stampede.
      return {
        kind: 'page',
        status: 503,
        user: null,
        initialResult: null,
        cacheControl: 'public, max-age=0, s-maxage=60',
        retryAfter: 600,
      };
    }
  }

  try {
    const token = import.meta.env.GITHUB_TOKEN;
    const response = await fetch(`https://api.github.com/users/${rawUsername}`, {
      headers: {
        Accept: 'application/vnd.github+json',
        'User-Agent': 'hiring-github-profile',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      // SEO metadata only: never hold the page hostage to a slow API
      signal: AbortSignal.timeout(3000),
    });
    if (response.ok) {
      const user = (await response.json()) as GitHubUser;
      if (user.login !== rawUsername) return { kind: 'redirect', login: user.login };
      return {
        kind: 'page',
        status: 200,
        user,
        initialResult: null,
        // Only metadata comes from the server here; an hour is plenty
        cacheControl: 'public, max-age=0, s-maxage=3600, stale-while-revalidate=86400',
      };
    }
    if (response.status === 404) {
      return { kind: 'page', status: 404, user: null, initialResult: null };
    }
  } catch {
    // Keep default SEO metadata if GitHub API is unavailable
  }
  return { kind: 'page', status: 200, user: null, initialResult: null };
}
