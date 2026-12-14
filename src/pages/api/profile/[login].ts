import type { APIRoute } from 'astro';
import {
  getProfileScan,
  isGalleryLogin,
  profileCacheControl,
  scanErrorStatus,
} from '../../../lib/profileCache';

export const prerender = false;

/** Pre-scanned gallery profile, cached on the CDN (see PROFILE_CACHE_CONTROL) */
export const GET: APIRoute = async ({ params }) => {
  const login = params.login?.trim() ?? '';

  // Only curated profiles: an open endpoint would spend the server token on anyone
  if (!isGalleryLogin(login)) {
    return new Response(JSON.stringify({ error: 'Not a gallery profile.' }), {
      status: 404,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  try {
    const result = await getProfileScan(login);
    return new Response(JSON.stringify(result), {
      headers: {
        'Content-Type': 'application/json',
        'Cache-Control': profileCacheControl(result),
      },
    });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : 'GitHub scan failed unexpectedly';
    const status = scanErrorStatus(error);
    return new Response(JSON.stringify({ error: message }), {
      status,
      headers: {
        'Content-Type': 'application/json',
        'Cache-Control': 'no-store',
        ...(status === 503 ? { 'Retry-After': '300' } : {}),
      },
    });
  }
};
