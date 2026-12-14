import { formatNumber, LOCALE_TAGS, pluralRu, type Locale } from '../i18n';
import { localizeProfile } from './gallery.i18n';
import { findGalleryProfile } from './gallery';
import type { LanguageFact, ProfileFacts, RepoFact } from './profileFacts';

/**
 * Human-readable sentences about a developer, per locale. Written to be quoted
 * as-is (by people and by AI assistants): each sentence stands on its own,
 * names the person and the source, and avoids pronouns.
 */

const CATEGORY_RU: Record<string, string> = {
  Languages: 'Языки',
  Frontend: 'Фронтенд',
  Backend: 'Бэкенд',
  'Mobile & Desktop': 'Мобильные и десктоп',
  Databases: 'Базы данных',
  'DevOps & Cloud': 'DevOps и облака',
  'ML & AI': 'ML и ИИ',
  Testing: 'Тестирование',
  'Tools & Infrastructure': 'Инструменты и инфраструктура',
  Other: 'Другое',
};

export function categoryName(name: string, locale: Locale): string {
  return locale === 'ru' ? (CATEGORY_RU[name] ?? name) : name;
}

// "декабрь 2026 г." → "декабрь 2026": the abbreviation's dot doubles up at a sentence end
const YEAR_SUFFIX = /\s?г\.$/;

export function formatMonth(iso: string | undefined, locale: Locale): string | undefined {
  if (!iso) return undefined;
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return undefined;
  // UTC: the same text on the server and in the browser (no hydration mismatch)
  return new Intl.DateTimeFormat(LOCALE_TAGS[locale], {
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(date).replace(YEAR_SUFFIX, '');
}

export function formatDay(iso: string | undefined, locale: Locale): string | undefined {
  if (!iso) return undefined;
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return undefined;
  return new Intl.DateTimeFormat(LOCALE_TAGS[locale], {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(date).replace(YEAR_SUFFIX, '');
}

function list(items: string[], locale: Locale): string {
  return new Intl.ListFormat(LOCALE_TAGS[locale], { type: 'conjunction' }).format(items);
}

function languageLabel(l: LanguageFact, locale: Locale): string {
  if (l.share !== undefined) {
    return locale === 'ru' ? `${l.name} (${l.share}% кода)` : `${l.name} (${l.share}% of code)`;
  }
  return l.name;
}

function repoCount(n: number, locale: Locale): string {
  return locale === 'ru'
    ? `${formatNumber(locale, n)} ${pluralRu(n, ['публичный репозиторий', 'публичных репозитория', 'публичных репозиториев'])}`
    : `${formatNumber(locale, n)} public ${n === 1 ? 'repository' : 'repositories'}`;
}

function starCount(n: number, locale: Locale): string {
  return locale === 'ru'
    ? `${formatNumber(locale, n)} ${pluralRu(n, ['звезда', 'звезды', 'звёзд'])}`
    : `${formatNumber(locale, n)} ${n === 1 ? 'star' : 'stars'}`;
}

/** "Creator of Linux and Git", localized */
export function knownFor(f: ProfileFacts, locale: Locale): string | undefined {
  const profile = findGalleryProfile(f.login);
  return profile ? localizeProfile(profile, locale).tagline : f.knownFor;
}

export function displayName(f: ProfileFacts, locale: Locale): string {
  const profile = findGalleryProfile(f.login);
  return profile ? localizeProfile(profile, locale).name : f.name;
}

function repoLine(r: RepoFact, locale: Locale): string {
  const stars = r.stars ? ` — ${starCount(r.stars, locale)}` : '';
  const desc = r.description ? `: ${r.description.trim().replace(/\s+/g, ' ')}` : '';
  return `${r.name}${stars}${desc}`;
}

/** The summary paragraph(s) shown on the profile page */
export function summaryParagraphs(f: ProfileFacts, locale: Locale): string[] {
  const name = displayName(f, locale);
  const tagline = knownFor(f, locale);
  const paragraphs: string[] = [];
  const ru = locale === 'ru';

  const intro = ru
    ? `${name} (@${f.login} на GitHub)${tagline ? ` — ${lowerFirst(tagline, locale)}` : ''}. На GitHub — ${repoCount(f.totalRepos, locale)}${f.totalStars ? ` и ${starCount(f.totalStars, locale)} у проектов` : ''}.`
    : `${name} (@${f.login} on GitHub)${tagline ? ` — ${tagline}` : ''}. ${name} has ${repoCount(f.totalRepos, locale)} on GitHub${f.totalStars ? ` with ${starCount(f.totalStars, locale)} in total` : ''}.`;
  paragraphs.push(intro);

  if (f.languages.length) {
    const langs = list(f.languages.slice(0, 5).map((l) => languageLabel(l, locale)), locale);
    paragraphs.push(
      ru
        ? `Основные языки программирования ${name} по данным GitHub: ${langs}.`
        : `${name}'s main programming languages on GitHub are ${langs}.`,
    );
  }

  const stack = f.stack.slice(0, 4).map(
    (c) => `${categoryName(c.categoryName, locale)}: ${list(c.skills.slice(0, 5), locale)}`,
  );
  if (stack.length) {
    paragraphs.push(
      ru
        ? `Технологии в публичных проектах — ${stack.join('; ')}.`
        : `Technologies used in public projects — ${stack.join('; ')}.`,
    );
  }

  if (f.topRepos.length) {
    const top = f.topRepos.slice(0, 3).map((r) => r.name);
    paragraphs.push(
      ru
        ? `Самые популярные проекты ${name} на GitHub: ${list(top, locale)}.`
        : `${name}'s most popular GitHub projects are ${list(top, locale)}.`,
    );
  }
  return paragraphs;
}

function lowerFirst(text: string, locale: Locale): string {
  // "Создатель Linux" → "создатель Linux"; keep names and acronyms ("Ruff, uv", "PyTorch")
  if (locale !== 'ru' || !/^[А-ЯЁ][а-яё]/.test(text)) return text;
  return text[0].toLocaleLowerCase('ru') + text.slice(1);
}

export interface FaqEntry {
  question: string;
  answer: string;
}

/** Questions people (and assistants) actually ask about a developer */
export function profileFaq(f: ProfileFacts, locale: Locale): FaqEntry[] {
  const name = displayName(f, locale);
  const tagline = knownFor(f, locale);
  const ru = locale === 'ru';
  const faq: FaqEntry[] = [];
  const asOf = formatMonth(f.scannedAt, locale);
  const source = ru
    ? `по публичным репозиториям GitHub${asOf ? ` (данные на ${asOf})` : ''}`
    : `based on public GitHub repositories${asOf ? ` (as of ${asOf})` : ''}`;

  if (tagline || f.topRepos.length) {
    const projects = f.topRepos.slice(0, 3).map((r) => r.name);
    faq.push({
      question: ru ? `Кто такой ${name}?` : `Who is ${name}?`,
      answer: ru
        ? `${name} — разработчик${tagline ? `, ${lowerFirst(tagline, locale)}` : ''}. Логин на GitHub — @${f.login}${projects.length ? `, самые популярные проекты: ${list(projects, locale)}` : ''}.`
        : `${name} is a software developer${tagline ? ` known for: ${tagline}` : ''}. GitHub username: @${f.login}${projects.length ? `; most popular projects: ${list(projects, locale)}` : ''}.`,
    });
  }

  if (f.languages.length) {
    faq.push({
      question: ru
        ? `На каких языках программирования пишет ${name}?`
        : `What programming languages does ${name} use?`,
      answer: ru
        ? `${list(f.languages.slice(0, 6).map((l) => languageLabel(l, locale)), locale)} — ${source}.`
        : `${list(f.languages.slice(0, 6).map((l) => languageLabel(l, locale)), locale)}, ${source}.`,
    });
  }

  const skills = f.stack.flatMap((c) => c.skills.slice(0, 3)).slice(0, 10);
  if (skills.length) {
    faq.push({
      question: ru
        ? `С какими фреймворками и инструментами работает ${name}?`
        : `What frameworks and tools does ${name} use?`,
      answer: ru
        ? `${list(skills, locale)} — ${source}.`
        : `${list(skills, locale)}, ${source}.`,
    });
  }

  if (f.topRepos.length) {
    faq.push({
      question: ru
        ? `Над какими проектами работает ${name}?`
        : `What are ${name}'s most popular projects on GitHub?`,
      answer: f.topRepos
        .slice(0, 5)
        .map((r) => repoLine(r, locale))
        .join('; ') + '.',
    });
  }

  const lastActive = formatMonth(f.lastActive, locale);
  if (lastActive) {
    faq.push({
      question: ru ? `Активен ли ${name} на GitHub?` : `Is ${name} active on GitHub?`,
      answer: ru
        ? `Последнее обновление в публичных репозиториях — ${lastActive}.`
        : `The most recent update to a public repository was in ${lastActive}.`,
    });
  }
  return faq;
}
