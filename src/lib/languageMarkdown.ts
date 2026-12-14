import { formatNumber, localePath, type Locale } from '../i18n';
import type { LanguagePage } from './languageIndex';
import {
  developerLabel,
  languageSummary,
  LANGUAGE_STRINGS,
} from './languageText';
import { formatDay } from './profileText';

export const languagePath = (slug: string) => `/languages/${slug}`;

/** /languages/rust.md — the language page as Markdown, for AI assistants */
export function languageMarkdown(page: LanguagePage, locale: Locale, site: URL): string {
  const t = LANGUAGE_STRINGS[locale];
  const abs = (path: string) => new URL(localePath(locale, path), site).toString();
  const pageUrl = abs(languagePath(page.slug));
  const lines: string[] = [`# ${t.heading(page.name)}`, '', languageSummary(page, locale), ''];
  lines.push(t.intro(page.name, page.developers.length), '');

  page.developers.forEach((d, i) => {
    const { name, tagline } = developerLabel(d, locale);
    const login = d.entry.profile.login;
    lines.push(`## ${i + 1}. ${name} (@${login})`, '');
    if (tagline) lines.push(`- ${t.knownFor}: ${tagline}`);
    lines.push(`- ${t.share(page.name, d)}`);
    if (d.topRepos.length) {
      const repos = d.topRepos.map(
        (r) => `[${r.name}](${r.url})${r.stars ? ` (★ ${formatNumber(locale, r.stars)})` : ''}`,
      );
      lines.push(`- ${t.reposIn(page.name)}: ${repos.join(', ')}`);
    }
    lines.push(`- ${t.profileLink}: ${abs(`/${login}`)} · GitHub: https://github.com/${login}`, '');
  });

  if (page.related.length) {
    lines.push(`## ${t.related}`, '', t.relatedLead(page.name), '');
    for (const r of page.related) lines.push(`- [${r.name}](${abs(`${languagePath(r.slug)}.md`)})`);
    lines.push('');
  }

  lines.push('---', '', t.sourceLine(formatDay(page.scannedAt, locale), pageUrl), '');
  return lines.join('\n');
}

/** One line per language, for llms.txt */
export function languageLlmsLine(page: LanguagePage, site: URL): string {
  const url = new URL(`${languagePath(page.slug)}.md`, site).toString();
  const names = page.developers.slice(0, 4).map((d) => d.entry.profile.name);
  return `- [Famous ${page.name} programmers](${url}): ${names.join(', ')}${page.developers.length > 4 ? ' and more' : ''}`;
}
