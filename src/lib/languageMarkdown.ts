import { fmt, formatDay, formatNumber, localePath, type Locale } from '../i18n';
import { getMessages } from '../i18n/messages';
import type { LanguagePage } from './languageIndex';
import {
  developerLabel,
  languageIntro,
  languageShare,
  languageStrings,
  languageSummary,
} from './languageText';

export const languagePath = (slug: string) => `/languages/${slug}`;

/** /languages/rust.md — the language page as Markdown, for AI assistants */
export function languageMarkdown(page: LanguagePage, locale: Locale, site: URL): string {
  const t = languageStrings(locale);
  const md = getMessages(locale).site.markdown;
  const abs = (path: string) => new URL(localePath(locale, path), site).toString();
  const pageUrl = abs(languagePath(page.slug));
  const lines: string[] = [`# ${fmt(t.heading, { language: page.name })}`, '', languageSummary(page, locale), ''];
  lines.push(languageIntro(page, locale), '');

  page.developers.forEach((d, i) => {
    const { name, tagline } = developerLabel(d, locale);
    const login = d.entry.profile.login;
    lines.push(`## ${i + 1}. ${name} (@${login})`, '');
    if (tagline) lines.push(`- ${t.knownFor}: ${tagline}`);
    lines.push(`- ${languageShare(page, d, locale)}`);
    if (d.topRepos.length) {
      const repos = d.topRepos.map(
        (r) => `[${r.name}](${r.url})${r.stars ? ` (★ ${formatNumber(locale, r.stars)})` : ''}`,
      );
      lines.push(`- ${fmt(t.reposIn, { language: page.name })}: ${repos.join(', ')}`);
    }
    lines.push(`- ${t.profileLink}: ${abs(`/${login}`)} · GitHub: https://github.com/${login}`, '');
  });

  if (page.related.length) {
    lines.push(`## ${t.related}`, '', fmt(t.relatedLead, { language: page.name }), '');
    for (const r of page.related) lines.push(`- [${r.name}](${abs(`${languagePath(r.slug)}.md`)})`);
    lines.push('');
  }

  const date = formatDay(page.scannedAt, locale);
  const site_ = 'Hiring GitHub Profile';
  lines.push(
    '---',
    '',
    date ? fmt(md.sourceDate, { date, site: site_, url: pageUrl }) : fmt(md.source, { site: site_, url: pageUrl }),
    '',
  );
  return lines.join('\n');
}

/** One line per language, for llms.txt */
export function languageLlmsLine(page: LanguagePage, site: URL): string {
  const url = new URL(`${languagePath(page.slug)}.md`, site).toString();
  const names = page.developers.slice(0, 4).map((d) => d.entry.profile.name);
  return `- [Famous ${page.name} programmers](${url}): ${names.join(', ')}${page.developers.length > 4 ? ' and more' : ''}`;
}
