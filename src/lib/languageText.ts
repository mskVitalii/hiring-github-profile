import { fmt, formatDay, formatList, formatNumber, plural, type Locale } from '../i18n';
import { getMessages } from '../i18n/messages';
import { localizeProfile } from './gallery.i18n';
import type { LanguageDeveloper, LanguagePage } from './languageIndex';
import { taglineInSentence } from './profileText';

/**
 * Texts of the language pages (/languages, /languages/<slug>, their Markdown
 * and llms.txt lines). The templates live in each locale's messages
 * (`site.languages`); sentences name the language and the source so they can
 * be quoted alone. Server-only (reads the messages registry).
 */

/** Up to this many names in the quotable summary */
const SUMMARY_NAMES = 5;

export function languageStrings(locale: Locale) {
  return getMessages(locale).site.languages;
}

/** Localized name + "known for" of a listed developer */
export function developerLabel(d: LanguageDeveloper, locale: Locale): { name: string; tagline: string } {
  const { name, tagline } = localizeProfile(d.entry.profile, getMessages(locale).app.gallery);
  return { name, tagline };
}

/** "A (creator of X), B (Y) and C (Z)" — the summary's names with what each is known for */
function summaryNames(page: LanguagePage, locale: Locale): string[] {
  const i18n = { locale, m: getMessages(locale).app };
  return page.developers.slice(0, SUMMARY_NAMES).map((d) => {
    const { name } = developerLabel(d, locale);
    const tagline = taglineInSentence({ login: d.entry.profile.login }, i18n);
    return tagline ? `${name} (${tagline})` : name;
  });
}

export function languageSummary(page: LanguagePage, locale: Locale): string {
  return fmt(languageStrings(locale).summary, {
    language: page.name,
    names: formatList(locale, summaryNames(page, locale)),
  });
}

export function languageDescription(page: LanguagePage, locale: Locale): string {
  const names = page.developers.slice(0, 3).map((d) => developerLabel(d, locale).name);
  return plural(locale, page.developers.length, languageStrings(locale).description, {
    language: page.name,
    names: formatList(locale, names),
  });
}

export function languageIntro(page: LanguagePage, locale: Locale): string {
  return plural(locale, page.developers.length, languageStrings(locale).intro, { language: page.name });
}

/** "78% of code in Rust" / "Rust in 12 repositories" */
export function languageShare(page: LanguagePage, d: Pick<LanguageDeveloper, 'share' | 'repos'>, locale: Locale): string {
  const t = languageStrings(locale);
  return d.share !== undefined
    ? fmt(t.share, { share: formatNumber(locale, d.share), language: page.name })
    : plural(locale, d.repos, t.shareRepos, { language: page.name });
}

export function languageAsOf(page: LanguagePage, locale: Locale): string | undefined {
  const date = formatDay(page.scannedAt, locale);
  return date ? fmt(languageStrings(locale).asOf, { date }) : undefined;
}
