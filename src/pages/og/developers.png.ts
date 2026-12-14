import type { APIRoute } from 'astro';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { GALLERY } from '../../lib/gallery';
import { renderDevelopersOg } from '../../lib/ogImage';

/** /og/developers.png — preview image of /developers (every locale) */
export const prerender = true;

export const GET: APIRoute = async () => {
  const count = GALLERY.reduce((n, g) => n + g.profiles.length, 0);
  // A failed render must not fail the build: ship the site's default image
  const png =
    (await renderDevelopersOg(count)) ?? (await readFile(path.resolve(process.cwd(), 'public/og-image.png')));
  return new Response(Buffer.from(png), { headers: { 'Content-Type': 'image/png' } });
};
