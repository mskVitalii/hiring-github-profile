import type { APIRoute, GetStaticPaths } from 'astro';
import { localeStaticPaths, type Locale } from '../../../i18n';
import { loadLanguagePages } from '../../../lib/developerIndex';
import type { LanguagePage } from '../../../lib/languageIndex';
import { languageMarkdown } from '../../../lib/languageMarkdown';

/** /ru/languages/rust.md — the language page as Markdown, for AI assistants */
export const prerender = true;

export const getStaticPaths = (async () =>
  (
    await Promise.all(
      localeStaticPaths().map(async ({ params, props: { locale } }) =>
        (await loadLanguagePages(locale)).map((page) => ({
          params: { ...params, slug: page.slug },
          props: { locale, page },
        })),
      ),
    )
  ).flat()) satisfies GetStaticPaths;

export const GET: APIRoute = ({ props, site }) => {
  const { locale, page } = props as { locale: Locale; page: LanguagePage };
  return new Response(languageMarkdown(page, locale, site!), {
    headers: { 'Content-Type': 'text/markdown; charset=utf-8' },
  });
};
