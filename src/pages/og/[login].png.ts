import type { APIRoute, GetStaticPaths } from 'astro';
import { findGalleryProfile } from '../../lib/gallery';
import { renderGalleryOgImages, type RenderedOg } from '../../lib/ogImage';

/**
 * /og/torvalds.png — social preview image of a prerendered gallery profile.
 * Only images that rendered are emitted; ProfileView references one only when
 * it exists (see galleryOgImage), otherwise the page keeps the default image.
 */
export const prerender = true;

export const getStaticPaths = (async () => {
  const images = await renderGalleryOgImages();
  return [...images].map(([key, image]) => ({
    // The gallery's casing, like the profile page URL
    params: { login: findGalleryProfile(key)?.login ?? key },
    props: { image },
  }));
}) satisfies GetStaticPaths;

export const GET: APIRoute = ({ props }) =>
  new Response(Buffer.from((props as { image: RenderedOg }).image.png), {
    headers: { 'Content-Type': 'image/png' },
  });
