import type { APIRoute, GetStaticPaths } from 'astro';
import { findGalleryProfile } from '../../lib/gallery';
import { scanGalleryForPrerender } from '../../lib/prerenderGallery';
import { profileFacts } from '../../lib/profileFacts';
import { profileMarkdown } from '../../lib/profileMarkdown';
import type { ScanResult } from '../../lib/types';

/** /torvalds.md — the profile as plain Markdown, for AI assistants */
export const prerender = true;

export const getStaticPaths = (async () => {
  const scans = await scanGalleryForPrerender();
  return scans.map((result) => ({
    params: { login: findGalleryProfile(result.user.login)?.login ?? result.user.login },
    props: { result },
  }));
}) satisfies GetStaticPaths;

export const GET: APIRoute = ({ props, site }) =>
  new Response(profileMarkdown(profileFacts((props as { result: ScanResult }).result), 'ru', site!), {
    headers: { 'Content-Type': 'text/markdown; charset=utf-8' },
  });
