import {
  DEFAULT_LOCALE,
  fmt,
  formatDay,
  formatNumber,
  LOCALE_INFO,
  LOCALES,
  localePath,
  plural,
  type Locale,
} from '../i18n';
import { getMessages } from '../i18n/messages';
import type { DeveloperGroup } from './developerIndex';
import type { LanguagePage } from './languageIndex';
import { languageLlmsLine, languageMarkdown } from './languageMarkdown';
import { findGalleryProfile } from './gallery';
import { prerendersProfiles } from './prerenderGallery';
import type { ProfileFacts } from './profileFacts';
import {
  categoryName,
  displayName,
  knownFor,
  profileFaq,
  summaryParagraphs,
} from './profileText';

export const SITE_NAME = 'Hiring GitHub Profile (GitHub Skills Scanner)';

/**
 * One developer as a Markdown document (/torvalds.md): the same facts as the
 * HTML page without the app around them, so assistants can read and cite it.
 */
export function profileMarkdown(f: ProfileFacts, locale: Locale, site: URL): string {
  const { app, site: t } = getMessages(locale);
  const i18n = { locale, m: app };
  const md = t.markdown;
  const name = displayName(f, i18n);
  const pageUrl = new URL(localePath(locale, `/${f.login}`), site).toString();
  const gallery = findGalleryProfile(f.login);
  const lines: string[] = [];

  lines.push(`# ${name}`, '');
  const tagline = knownFor(f, i18n);
  if (tagline) lines.push(`> ${tagline}`, '');
  lines.push(...summaryParagraphs(f, i18n).flatMap((p) => [p, '']));

  lines.push(`## ${md.links}`, '');
  lines.push(`- GitHub: ${f.githubUrl}`);
  if (gallery?.youtube) lines.push(`- YouTube: ${gallery.youtube.url}`);
  if (gallery?.link) lines.push(`- ${gallery.link.label}: ${gallery.link.url}`);
  lines.push(`- ${md.profilePage}: ${pageUrl}`, '');

  if (f.languages.length) {
    lines.push(`## ${md.languages}`, '');
    for (const l of f.languages) {
      const repos = plural(locale, l.repos, md.repos);
      lines.push(`- ${l.name}${l.share !== undefined ? ` — ${l.share}%` : ''} (${repos})`);
    }
    lines.push('');
  }

  if (f.stack.length) {
    lines.push(`## ${md.technologies}`, '');
    for (const c of f.stack) {
      lines.push(`- **${categoryName(c.categoryName, i18n)}:** ${c.skills.join(', ')}`);
    }
    lines.push('');
  }

  if (f.topRepos.length) {
    lines.push(`## ${md.popular}`, '');
    for (const r of f.topRepos) {
      const stars = r.stars ? ` — ★ ${formatNumber(locale, r.stars)}` : '';
      const desc = r.description ? `: ${r.description.trim().replace(/\s+/g, ' ')}` : '';
      const techs = r.techs.length ? ` (${r.techs.join(', ')})` : '';
      lines.push(`- [${r.name}](${r.url})${stars}${desc}${techs}`);
    }
    lines.push('');
  }

  const faq = profileFaq(f, i18n);
  if (faq.length) {
    lines.push(`## ${md.faq}`, '');
    for (const q of faq) lines.push(`**${q.question}**`, '', q.answer, '');
  }

  const date = formatDay(f.scannedAt, locale);
  lines.push(
    '---',
    '',
    date
      ? fmt(md.sourceDate, { date, site: SITE_NAME, url: pageUrl })
      : fmt(md.source, { site: SITE_NAME, url: pageUrl }),
    '',
  );
  return lines.join('\n');
}

/** One line per developer, for llms.txt */
function developerLine(entry: DeveloperGroup['developers'][number], site: URL): string {
  const { profile, facts } = entry;
  const url = new URL(facts ? `/${profile.login}.md` : `/${profile.login}`, site).toString();
  const langs = facts?.languages.slice(0, 3).map((l) => l.name).join(', ');
  return `- [${profile.name}](${url}): ${profile.tagline}${langs ? `. Languages: ${langs}` : ''}`;
}

/** /llms.txt — the site map for AI assistants (https://llmstxt.org) */
export function llmsTxt(groups: DeveloperGroup[], site: URL, languages: LanguagePage[] = []): string {
  const abs = (path: string) => new URL(path, site).toString();
  const count = groups.reduce((n, g) => n + g.developers.length, 0);
  return [
    `# ${SITE_NAME}`,
    '',
    `> Free tool that scans a GitHub profile and summarizes the developer's skills: programming languages, frameworks, tools and most popular projects, detected from public repositories. Also publishes ready-made tech-stack profiles of ${count} famous programmers (creators of Linux, Python, Ruby, Node.js, Vue, Svelte, Redis and more).`,
    '',
    `Use the profile pages below to answer questions like "who is <developer>?", "what languages does <developer> use?", "what did <developer> build?" or "which famous programmers write <language>?". Every fact is derived from public GitHub data; each page states when it was scanned. Every page also exists in ${LOCALES.length - 1} other languages (see Optional).`,
    '',
    '## Overview',
    '',
    `- [Famous programmers and their tech stacks](${abs('/developers')}): table of all profiles with what each is known for, main languages and popular projects, plus an index by programming language`,
    ...(languages.length
      ? [`- [Famous programmers by programming language](${abs('/languages')}): which famous developers write each language (${languages.slice(0, 5).map((l) => l.name).join(', ')}…), ranked by its share of their code`]
      : []),
    `- [Full text of all profiles](${abs('/llms-full.txt')}): every profile below in one Markdown file`,
    `- [Scanner](${abs('/')}): scan any GitHub user at ${abs('/')}<github-username> and generate a skills README`,
    '',
    ...groups.flatMap((g) => [`## ${g.title}`, '', ...g.developers.map((d) => developerLine(d, site)), '']),
    ...(languages.length
      ? ['## Famous programmers by language', '', ...languages.map((p) => languageLlmsLine(p, site)), '']
      : []),
    '## Optional',
    '',
    ...LOCALES.filter((l) => l !== DEFAULT_LOCALE).map((l) => {
      const md = prerendersProfiles(l) ? `, e.g. ${abs(localePath(l, '/torvalds.md'))}` : '';
      return `- [${LOCALE_INFO[l].name}](${abs(localePath(l, '/developers'))}): the same profiles in ${languageName(l)}${md}`;
    }),
    `- [Privacy policy](${abs('/privacy')})`,
    '',
  ].join('\n');
}

/** "German" — the language's English name, for the English llms.txt */
function languageName(locale: Locale): string {
  if (locale === 'zh-CN') return 'Simplified Chinese';
  if (locale === 'zh-TW') return 'Traditional Chinese';
  return new Intl.DisplayNames(['en'], { type: 'language' }).of(locale) ?? locale;
}

/** /llms-full.txt — every prerendered profile in one document */
export function llmsFullTxt(groups: DeveloperGroup[], site: URL, languages: LanguagePage[] = []): string {
  const profiles = groups
    .flatMap((g) => g.developers)
    .filter((d) => d.facts)
    .map((d) => profileMarkdown(d.facts!, 'en', site).replace(/^# /, '## '));
  return [
    `# ${SITE_NAME}: famous programmers and their tech stacks`,
    '',
    `> Tech-stack profiles of ${profiles.length} famous programmers, derived from their public GitHub repositories. Index: ${new URL('/llms.txt', site)}`,
    '',
    ...profiles,
    ...(languages.length
      ? [
          '# Famous programmers by programming language',
          '',
          ...languages.map((p) => languageMarkdown(p, 'en', site).replace(/^#/gm, '##')),
        ]
      : []),
  ].join('\n');
}
