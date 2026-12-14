import type { APIRoute, GetStaticPaths } from 'astro';
import { DEFAULT_LOCALE, type Locale } from '../../i18n';
import { profileFacts } from '../../lib/profileFacts';
import { profileMarkdown } from '../../lib/profileMarkdown';
import { galleryProfilePaths, PRERENDERED_PROFILE_LOCALES } from '../../lib/prerenderGallery';
import type { ScanResult } from '../../lib/types';

/** /ru/torvalds.md — the profile as Markdown, in the locales with prerendered profiles */
export const prerender = true;
export const getStaticPaths = (async () =>
  (
    await Promise.all(
      PRERENDERED_PROFILE_LOCALES.filter((l) => l !== DEFAULT_LOCALE).map(galleryProfilePaths),
    )
  ).flat()) satisfies GetStaticPaths;

export const GET: APIRoute = ({ props, site }) => {
  const { result, locale } = props as { result: ScanResult; locale: Locale };
  return new Response(profileMarkdown(profileFacts(result), locale, site!), {
    headers: { 'Content-Type': 'text/markdown; charset=utf-8' },
  });
};
