import type { APIRoute, GetStaticPaths } from 'astro';
import { loadLanguagePages } from '../../../lib/developerIndex';
import type { LanguagePage } from '../../../lib/languageIndex';
import { languageMarkdown } from '../../../lib/languageMarkdown';

/** /languages/rust.md — the language page as Markdown, for AI assistants */
export const prerender = true;

export const getStaticPaths = (async () =>
  (await loadLanguagePages('ru')).map((page) => ({ params: { slug: page.slug }, props: { page } }))) satisfies GetStaticPaths;

export const GET: APIRoute = ({ props, site }) =>
  new Response(languageMarkdown((props as { page: LanguagePage }).page, 'ru', site!), {
    headers: { 'Content-Type': 'text/markdown; charset=utf-8' },
  });
