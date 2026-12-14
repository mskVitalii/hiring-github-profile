import type { APIRoute, GetStaticPaths } from 'astro';
import { profileFacts } from '../lib/profileFacts';
import { profileMarkdown } from '../lib/profileMarkdown';
import { galleryProfilePaths } from '../lib/prerenderGallery';
import type { ScanResult } from '../lib/types';

/** /torvalds.md — the profile as plain Markdown, for AI assistants */
export const prerender = true;
export const getStaticPaths = (() => galleryProfilePaths('en')) satisfies GetStaticPaths;

export const GET: APIRoute = ({ props, site }) =>
  new Response(profileMarkdown(profileFacts((props as { result: ScanResult }).result), 'en', site!), {
    headers: { 'Content-Type': 'text/markdown; charset=utf-8' },
  });
