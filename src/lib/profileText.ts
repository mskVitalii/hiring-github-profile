import { fmt, formatList, formatMonth, formatNumber, LOCALE_TAGS, localeDir, plural } from '../i18n';
import type { I18n } from '../i18n/react';
import { findGalleryProfile } from './gallery';
import { localizeProfile } from './gallery.i18n';
import type { LanguageFact, ProfileFacts, RepoFact } from './profileFacts';

/**
 * Human-readable sentences about a developer, per locale. Written to be quoted
 * as-is (by people and by AI assistants): each sentence stands on its own,
 * names the person and the source, and avoids pronouns. The templates live in
 * each locale's messages (`profile`), so word order and case are the
 * translator's call; this file only decides which sentences to say.
 */

export { formatDay, formatMonth } from '../i18n';

export function categoryName(name: string, { m }: Pick<I18n, 'm'>): string {
  return m.categories[name] ?? name;
}

/** "Creator of Linux and Git", localized */
export function knownFor(f: ProfileFacts, { m }: Pick<I18n, 'm'>): string | undefined {
  const profile = findGalleryProfile(f.login);
  return profile ? localizeProfile(profile, m.gallery).tagline : f.knownFor;
}

export function displayName(f: ProfileFacts, { m }: Pick<I18n, 'm'>): string {
  const profile = findGalleryProfile(f.login);
  return profile ? localizeProfile(profile, m.gallery).name : f.name;
}

/**
 * "Creator of Linux" → "creator of Linux" for use mid-sentence, but only when
 * the tagline starts with a translated word: a first word that also appears
 * in the English tagline is a product name ("Redux, …", "Linux और …").
 */
function lowerFirst(text: string, f: ProfileFacts, { locale }: Pick<I18n, 'locale'>): string {
  const english = findGalleryProfile(f.login)?.tagline ?? f.knownFor ?? '';
  if (locale === 'en') return text.replace(/^(Creator|Co-founder|Author|Maintainer|Core|Former|Lead) /, (w) => w.toLowerCase());
  const word = text.split(/[\s,:]/)[0];
  // A product name ("Linux और Git के निर्माता", "Redux, équipe React") stays as written
  if (english.split(/[\s,]+/).includes(word)) return text;
  // Only a capitalized word: leave acronyms (AI, ML) and mixed case (iOS) alone
  if (word.length < 2 || word.slice(1) !== word.slice(1).toLocaleLowerCase(LOCALE_TAGS[locale])) {
    return text;
  }
  return text[0].toLocaleLowerCase(LOCALE_TAGS[locale]) + text.slice(1);
}

/**
 * In right-to-left text "@torvalds" would render as "torvalds@": isolate the
 * handle as a left-to-right run (U+2066 … U+2069)
 */
function isolateHandle(text: string, f: ProfileFacts, { locale }: Pick<I18n, 'locale'>): string {
  return localeDir(locale) === 'rtl' ? text.replaceAll(`@${f.login}`, `\u2066@${f.login}\u2069`) : text;
}

/** Two sentences: no space after full-width CJK punctuation ("…です。GitHub…") */
function joinSentences(a: string, b: string): string {
  return /[。！？]$/.test(a) ? a + b : `${a} ${b}`;
}

/**
 * A gallery tagline for use inside a sentence of this locale: lowercased the
 * way the locale's own profile templates do it ({taglineLower}), else as-is.
 */
export function taglineInSentence(f: Pick<ProfileFacts, 'login' | 'knownFor'>, i18n: I18n): string | undefined {
  const tagline = knownFor(f as ProfileFacts, i18n);
  if (!tagline) return undefined;
  const p = i18n.m.profile;
  // English keeps the capital after a dash ("— Creator of Linux") but not in parentheses
  const lowers =
    i18n.locale === 'en' || [p.introTagline, p.whoATagline].some((t) => t.includes('{taglineLower}'));
  return lowers ? lowerFirst(tagline, f as ProfileFacts, i18n) : tagline;
}

function taglineVars(f: ProfileFacts, i18n: I18n): Record<string, string> | undefined {
  const tagline = knownFor(f, i18n);
  return tagline ? { tagline, taglineLower: lowerFirst(tagline, f, i18n) } : undefined;
}

function languageLabel(l: LanguageFact, { locale, m }: I18n): string {
  return l.share !== undefined
    ? fmt(m.profile.languageShare, { language: l.name, share: formatNumber(locale, l.share) })
    : l.name;
}

function repoLine(r: RepoFact, i18n: I18n): string {
  const p = i18n.m.profile;
  let line = r.name;
  if (r.stars) line = fmt(p.repoStars, { repo: line, stars: plural(i18n.locale, r.stars, p.stars) });
  if (r.description) {
    line = fmt(p.repoDescription, { repo: line, description: r.description.trim().replace(/\s+/g, ' ') });
  }
  return line;
}

/** The summary paragraph(s) shown on the profile page */
export function summaryParagraphs(f: ProfileFacts, i18n: I18n): string[] {
  const { locale } = i18n;
  const p = i18n.m.profile;
  const name = displayName(f, i18n);
  const tagline = taglineVars(f, i18n);
  const list = (items: string[]) => formatList(locale, items);
  const paragraphs: string[] = [];

  const intro = tagline
    ? fmt(p.introTagline, { name, login: f.login, ...tagline })
    : fmt(p.intro, { name, login: f.login });
  const repos = plural(locale, f.totalRepos, p.publicRepos);
  const counts = f.totalStars
    ? fmt(p.reposStars, { name, repos, stars: plural(locale, f.totalStars, p.stars) })
    : fmt(p.reposCount, { name, repos });
  paragraphs.push(joinSentences(intro, counts));

  if (f.languages.length) {
    const langs = list(f.languages.slice(0, 5).map((l) => languageLabel(l, i18n)));
    paragraphs.push(fmt(p.languages, { name, list: langs }));
  }

  const stack = f.stack.slice(0, 4).map((c) =>
    fmt(p.stackItem, {
      category: categoryName(c.categoryName, i18n),
      skills: list(c.skills.slice(0, 5)),
    }),
  );
  if (stack.length) paragraphs.push(fmt(p.stack, { list: stack.join(p.stackSeparator) }));

  if (f.topRepos.length) {
    const top = f.topRepos.slice(0, 3).map((r) => r.name);
    paragraphs.push(fmt(p.topProjects, { name, list: list(top) }));
  }
  return paragraphs.map((text) => isolateHandle(text, f, i18n));
}

export interface FaqEntry {
  question: string;
  answer: string;
}

/** Questions people (and assistants) actually ask about a developer */
export function profileFaq(f: ProfileFacts, i18n: I18n): FaqEntry[] {
  const { locale } = i18n;
  const p = i18n.m.profile;
  const name = displayName(f, i18n);
  const tagline = taglineVars(f, i18n);
  const list = (items: string[]) => formatList(locale, items);
  const faq: FaqEntry[] = [];
  const asOf = formatMonth(f.scannedAt, locale);
  const source = asOf ? fmt(p.sourceAsOf, { date: asOf }) : p.source;

  if (tagline || f.topRepos.length) {
    const projects = f.topRepos.slice(0, 3).map((r) => r.name);
    const who = tagline ? fmt(p.whoATagline, { name, ...tagline }) : fmt(p.whoA, { name });
    const login = projects.length
      ? fmt(p.whoLoginProjects, { login: f.login, projects: list(projects) })
      : fmt(p.whoLogin, { login: f.login });
    faq.push({ question: fmt(p.whoQ, { name }), answer: isolateHandle(joinSentences(who, login), f, i18n) });
  }

  if (f.languages.length) {
    faq.push({
      question: fmt(p.languagesQ, { name }),
      answer: fmt(p.languagesA, {
        list: list(f.languages.slice(0, 6).map((l) => languageLabel(l, i18n))),
        source,
      }),
    });
  }

  const skills = f.stack.flatMap((c) => c.skills.slice(0, 3)).slice(0, 10);
  if (skills.length) {
    faq.push({
      question: fmt(p.toolsQ, { name }),
      answer: fmt(p.toolsA, { list: list(skills), source }),
    });
  }

  if (f.topRepos.length) {
    faq.push({
      question: fmt(p.projectsQ, { name }),
      answer: fmt(p.projectsA, {
        list: f.topRepos.slice(0, 5).map((r) => repoLine(r, i18n)).join(p.repoSeparator),
      }),
    });
  }

  const lastActive = formatMonth(f.lastActive, locale);
  if (lastActive) {
    faq.push({ question: fmt(p.activeQ, { name }), answer: fmt(p.activeA, { date: lastActive }) });
  }
  return faq;
}
