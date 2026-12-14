import { formatNumber, LOCALE_TAGS, pluralRu, type Locale } from '../i18n';
import { localizeProfile } from './gallery.i18n';
import type { LanguageDeveloper, LanguagePage } from './languageIndex';
import { formatDay } from './profileText';

/**
 * Every text of the language pages (/languages, /languages/<slug>, their
 * Markdown and llms.txt lines), per locale, in one place. Sentences name the
 * language and the source so they can be quoted alone. To add a locale, add
 * an entry to LANGUAGE_STRINGS (TypeScript lists what is missing).
 */
export interface LanguageStrings {
  /** <title> of a language page */
  pageTitle: (lang: string) => string;
  /** H1 / JSON-LD name: "Famous Rust programmers" */
  heading: (lang: string) => string;
  description: (lang: string, names: string[], count: number) => string;
  /** The quotable one-paragraph summary at the top */
  summary: (lang: string, names: string[]) => string;
  intro: (lang: string, count: number) => string;
  /** "78% of code in Rust" / "Rust in 12 repositories" */
  share: (lang: string, d: Pick<LanguageDeveloper, 'share' | 'repos'>) => string;
  reposIn: (lang: string) => string;
  knownFor: string;
  developer: string;
  related: string;
  relatedLead: (lang: string) => string;
  asOf: (date: string) => string;
  method: string;
  profileLink: string;
  allLanguages: string;
  // /languages index
  indexTitle: string;
  indexHeading: string;
  indexDescription: (count: number) => string;
  indexIntro: string;
  developerCount: (n: number) => string;
  /** /languages without build-time data */
  indexEmpty: string;
  // shared navigation
  home: string;
  developers: string;
  languages: string;
  /** "Rust programmers" link text on a profile page */
  profileLangsLead: string;
  sourceLine: (date: string | undefined, url: string) => string;
}

const list = (items: string[], locale: Locale) =>
  new Intl.ListFormat(LOCALE_TAGS[locale], { type: 'conjunction' }).format(items);

export const LANGUAGE_STRINGS: Record<Locale, LanguageStrings> = {
  en: {
    pageTitle: (lang) => `Famous ${lang} programmers and their projects, from GitHub`,
    heading: (lang) => `Famous ${lang} programmers`,
    description: (lang, names, count) =>
      `${count} well-known programmers who write ${lang}, including ${list(names.slice(0, 3), 'en')}: what each is known for, how much of their code is ${lang} and their most popular ${lang} projects, based on public GitHub data.`,
    summary: (lang, names) =>
      `According to public GitHub data, the best-known programmers who write ${lang} include ${list(names, 'en')}.`,
    intro: (lang, count) =>
      `${count} famous developers have ${lang} among their three main programming languages on GitHub. They are ranked by ${lang}'s share of the code in their public repositories.`,
    share: (lang, d) =>
      d.share !== undefined
        ? `${d.share}% of code in ${lang}`
        : `${lang} in ${formatNumber('en', d.repos)} ${d.repos === 1 ? 'repository' : 'repositories'}`,
    reposIn: (lang) => `Popular ${lang} projects`,
    knownFor: 'Known for',
    developer: 'Developer',
    related: 'Related languages',
    relatedLead: (lang) => `Famous programmers who write ${lang} also write:`,
    asOf: (date) => `GitHub data as of ${date}.`,
    method:
      'How it works: languages and their share of code come from GitHub’s language statistics of each developer’s public repositories; projects are ranked by stars.',
    profileLink: 'Full profile',
    allLanguages: 'All programming languages',
    indexTitle: 'Famous programmers by programming language, from GitHub',
    indexHeading: 'Famous programmers by programming language',
    indexDescription: (count) =>
      `Which famous programmers write Rust, Go, C, Python or TypeScript? ${count} programming languages with the well-known developers who use them, based on public GitHub data.`,
    indexIntro:
      'Each language lists the famous developers who have it among their three main languages on GitHub, ranked by its share of their code.',
    developerCount: (n) => `${formatNumber('en', n)} ${n === 1 ? 'developer' : 'developers'}`,
    indexEmpty:
      'Language pages are generated from GitHub scans at build time and are not available in this build. See the list of famous developers instead.',
    home: 'GitHub Skills Scanner',
    developers: 'Famous developers',
    languages: 'Programming languages',
    profileLangsLead: 'Famous programmers by language:',
    sourceLine: (date, url) =>
      `Source: public GitHub repositories${date ? `, as of ${date}` : ''}. Compiled by Hiring GitHub Profile: ${url}`,
  },
  ru: {
    pageTitle: (lang) => `Известные программисты на ${lang} и их проекты по GitHub`,
    heading: (lang) => `Известные программисты на ${lang}`,
    description: (lang, names, count) =>
      `${count} ${pluralRu(count, ['известный программист', 'известных программиста', 'известных программистов'])}, ${count === 1 ? 'который пишет' : 'которые пишут'} на ${lang}, среди них ${list(names.slice(0, 3), 'ru')}: чем известны, какая доля их кода на ${lang} и самые популярные проекты на ${lang} — по публичным данным GitHub.`,
    summary: (lang, names) =>
      `По публичным данным GitHub, среди самых известных программистов, которые пишут на ${lang}, — ${list(names, 'ru')}.`,
    intro: (lang, count) =>
      `У ${count} ${pluralRu(count, ['известного разработчика', 'известных разработчиков', 'известных разработчиков'])} ${lang} входит в три основных языка программирования на GitHub. Порядок — по доле ${lang} в коде их публичных репозиториев.`,
    share: (lang, d) =>
      d.share !== undefined
        ? `${d.share}% кода на ${lang}`
        : `${lang} в ${formatNumber('ru', d.repos)} ${pluralRu(d.repos, ['репозитории', 'репозиториях', 'репозиториях'])}`,
    reposIn: (lang) => `Популярные проекты на ${lang}`,
    knownFor: 'Чем известен',
    developer: 'Разработчик',
    related: 'Связанные языки',
    relatedLead: (lang) => `Известные программисты на ${lang} пишут также на:`,
    asOf: (date) => `Данные GitHub на ${date}.`,
    method:
      'Как это считается: языки и их доля в коде — по статистике языков GitHub для публичных репозиториев каждого разработчика; проекты — по количеству звёзд.',
    profileLink: 'Полный профиль',
    allLanguages: 'Все языки программирования',
    indexTitle: 'Известные программисты по языкам программирования — по данным GitHub',
    indexHeading: 'Известные программисты по языкам программирования',
    indexDescription: (count) =>
      `Какие известные программисты пишут на Rust, Go, C, Python или TypeScript? ${count} ${pluralRu(count, ['язык', 'языка', 'языков'])} программирования и известные разработчики, которые на них пишут, — по публичным данным GitHub.`,
    indexIntro:
      'Для каждого языка — известные разработчики, у которых он входит в три основных языка на GitHub, в порядке его доли в их коде.',
    developerCount: (n) =>
      `${formatNumber('ru', n)} ${pluralRu(n, ['разработчик', 'разработчика', 'разработчиков'])}`,
    indexEmpty:
      'Страницы языков строятся по сканам GitHub во время сборки и в этой сборке недоступны. Посмотрите список известных разработчиков.',
    home: 'GitHub Skills Scanner',
    developers: 'Известные разработчики',
    languages: 'Языки программирования',
    profileLangsLead: 'Известные программисты по языкам:',
    sourceLine: (date, url) =>
      `Источник: публичные репозитории GitHub${date ? `, данные на ${date}` : ''}. Подготовлено Hiring GitHub Profile: ${url}`,
  },
};

/** Up to this many names in the quotable summary */
const SUMMARY_NAMES = 5;

/** Localized name + "known for" of a listed developer */
export function developerLabel(d: LanguageDeveloper, locale: Locale): { name: string; tagline: string } {
  const { name, tagline } = localizeProfile(d.entry.profile, locale);
  return { name, tagline };
}

/** "A (creator of X), B (Y) and C (Z)" — the summary's names with what each is known for */
function summaryNames(page: LanguagePage, locale: Locale): string[] {
  return page.developers.slice(0, SUMMARY_NAMES).map((d) => {
    const { name, tagline } = developerLabel(d, locale);
    return tagline ? `${name} (${lowerFirst(tagline, locale)})` : name;
  });
}

function lowerFirst(text: string, locale: Locale): string {
  // "Creator of Linux" → "creator of Linux"; keep names and acronyms ("Ruff, uv", "PyTorch", "React team")
  const re = locale === 'ru' ? /^[А-ЯЁ][а-яё]/ : /^(Creator|Co-founder|Author|Maintainer|Core|Former|Lead) /;
  if (!re.test(text)) return text;
  return text[0].toLocaleLowerCase(LOCALE_TAGS[locale]) + text.slice(1);
}

export function languageSummary(page: LanguagePage, locale: Locale): string {
  return LANGUAGE_STRINGS[locale].summary(page.name, summaryNames(page, locale));
}

export function languageDescription(page: LanguagePage, locale: Locale): string {
  const names = page.developers.map((d) => developerLabel(d, locale).name);
  return LANGUAGE_STRINGS[locale].description(page.name, names, page.developers.length);
}

export function languageAsOf(page: LanguagePage, locale: Locale): string | undefined {
  const date = formatDay(page.scannedAt, locale);
  return date ? LANGUAGE_STRINGS[locale].asOf(date) : undefined;
}
