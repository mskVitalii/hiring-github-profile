/**
 * Print a locale's profile sentences for a sample developer, to proofread
 * translations in context:  bun scripts/i18n-preview.ts de
 */
import { fmt, formatDay, formatList, formatMonth, isLocale, plural, LOCALE_TAGS } from '../src/i18n';
import type { Messages } from '../src/i18n/messages/types';
import { GALLERY } from '../src/lib/gallery';

const locale = process.argv[2];
if (!isLocale(locale)) throw new Error(`Unknown locale: ${locale}`);
const { app, site } = (await import(`../src/i18n/messages/${locale}.ts`)).default as Messages;
const p = app.profile;
const month = formatMonth('2026-12-14T00:00:00Z', locale)!;
const day = formatDay('2026-12-14T00:00:00Z', locale)!;

const name = app.gallery.names.torvalds ?? 'Linus Torvalds';
const tagline = app.gallery.taglines.torvalds ?? 'Creator of Linux and Git';
const taglineLower = tagline[0].toLocaleLowerCase(LOCALE_TAGS[locale]) + tagline.slice(1);
const list = (xs: string[]) => formatList(locale, xs);
const lang = (l: string, share: number) => fmt(p.languageShare, { language: l, share });
const source = fmt(p.sourceAsOf, { date: month });

const lines = [
  fmt(p.introTagline, { name, login: 'torvalds', tagline, taglineLower }),
  fmt(p.intro, { name, login: 'torvalds' }),
  ...[1, 2, 5, 21, 1234].map((n) =>
    fmt(p.reposStars, { name, repos: plural(locale, n, p.publicRepos), stars: plural(locale, n * 3 + 1, p.stars) })),
  fmt(p.reposCount, { name, repos: plural(locale, 3, p.publicRepos) }),
  fmt(p.languages, { name, list: list([lang('C', 93), lang('Rust', 4), 'Shell']) }),
  fmt(p.stack, {
    list: [
      fmt(p.stackItem, { category: app.categories.Frontend ?? 'Frontend', skills: list(['React', 'Vite']) }),
      fmt(p.stackItem, { category: app.categories['DevOps & Cloud'] ?? 'DevOps & Cloud', skills: list(['Docker']) }),
    ].join(p.stackSeparator),
  }),
  fmt(p.topProjects, { name, list: list(['linux', 'subsurface', 'uemacs']) }),
  '',
  fmt(p.whoQ, { name }),
  `${fmt(p.whoATagline, { name, tagline, taglineLower })} ${fmt(p.whoLoginProjects, { login: 'torvalds', projects: list(['linux', 'subsurface']) })}`,
  `${fmt(p.whoA, { name })} ${fmt(p.whoLogin, { login: 'torvalds' })}`,
  fmt(p.languagesQ, { name }),
  fmt(p.languagesA, { list: list([lang('C', 93), 'Shell']), source }),
  fmt(p.toolsQ, { name }),
  fmt(p.toolsA, { list: list(['React', 'Docker']), source: p.source }),
  fmt(p.projectsQ, { name }),
  fmt(p.projectsA, {
    list: [
      fmt(p.repoDescription, { repo: fmt(p.repoStars, { repo: 'linux', stars: plural(locale, 200000, p.stars) }), description: 'Linux kernel source tree' }),
      fmt(p.repoStars, { repo: 'uemacs', stars: plural(locale, 1, p.stars) }),
    ].join(p.repoSeparator),
  }),
  fmt(p.activeQ, { name }),
  fmt(p.activeA, { date: month }),
  '',
  fmt(app.about.sourceDate, { date: day }),
  fmt(site.markdown.sourceDate, { date: day, site: 'Hiring GitHub Profile', url: 'https://…/torvalds' }),
  fmt(site.developers.updated, { date: day }),
  plural(locale, 77, site.developers.intro),
  plural(locale, 77, site.developers.description),
  ...[1, 3, 100].map((n) => fmt(app.userCard.deep, { repos: plural(locale, n, app.userCard.repos), deep: n })),
  ...[1, 4, 11].map((n) => fmt(app.skills.tooltip, { repos: plural(locale, n, app.skills.repos), via: app.skills.sources.manifest })),
  ...[1, 2, 5].map((n) => plural(locale, n, app.projects.stats, { stars: 42 })),
  fmt(site.profilePage.title, { name, skills: 'C, Rust, Shell' }),
  '',
  '— language pages —',
  fmt(site.languages.pageTitle, { language: 'Rust' }),
  fmt(site.languages.heading, { language: 'Rust' }),
  ...[1, 2, 5, 12].map((n) => plural(locale, n, site.languages.description, { language: 'Rust', names: list(['David Tolnay', 'Andrew Gallant', 'Jon Gjengset']) })),
  fmt(site.languages.summary, { language: 'C', names: list([`${name} (${tagline})`, 'Salvatore Sanfilippo (…)']) }),
  ...[1, 3, 11].map((n) => plural(locale, n, site.languages.intro, { language: 'Go' })),
  fmt(site.languages.share, { share: 78, language: 'Rust' }),
  ...[1, 2, 5].map((n) => plural(locale, n, site.languages.shareRepos, { language: 'Rust' })),
  fmt(site.languages.reposIn, { language: 'Python' }),
  fmt(site.languages.relatedLead, { language: 'Python' }),
  fmt(site.languages.asOf, { date: day }),
  ...[1, 3, 24].map((n) => plural(locale, n, site.languages.indexDescription)),
  ...[1, 2, 7].map((n) => plural(locale, n, site.languages.developerCount)),
  fmt(site.developers.langHeading, { language: 'TypeScript' }),
  `${app.about.languagePages} C, Rust`,
  fmt(app.stackCard.previewAlt, { login: 'torvalds' }),
];
console.log(lines.join('\n'));

const missing = GALLERY.flatMap((g) => g.profiles)
  .filter((pr) => !app.gallery.taglines[pr.login]).map((pr) => pr.login);
const groups = GALLERY.map((g) => g.title).filter((t) => !app.gallery.groups[t]);
if (locale !== 'en' && (missing.length || groups.length)) {
  console.error(`\nMissing taglines: ${missing.join(', ') || '—'}; missing group titles: ${groups.join(', ') || '—'}`);
  process.exit(1);
}
