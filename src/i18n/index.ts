/**
 * Locales. English is the default and has no URL prefix; others live under
 * /<locale>/ (e.g. /ru/torvalds). Add a locale here, to astro.config.mjs and
 * to every STRINGS dictionary (TypeScript points out the missing ones).
 */
export const LOCALES = ['en', 'ru'] as const;
export type Locale = (typeof LOCALES)[number];
export const DEFAULT_LOCALE: Locale = 'en';

/** BCP 47 tags for hreflang, og:locale, JSON-LD inLanguage */
export const LOCALE_TAGS: Record<Locale, string> = { en: 'en-US', ru: 'ru-RU' };
export const LOCALE_NAMES: Record<Locale, string> = { en: 'English', ru: 'Русский' };

export function isLocale(value: string | undefined): value is Locale {
  return (LOCALES as readonly string[]).includes(value ?? '');
}

/** '/torvalds' → '/ru/torvalds'; '/' → '/ru/' */
export function localePath(locale: Locale, path = '/'): string {
  const clean = path.startsWith('/') ? path : `/${path}`;
  if (locale === DEFAULT_LOCALE) return clean;
  return `/${locale}${clean === '/' ? '/' : clean}`;
}

/** Split a pathname into its locale and the locale-free rest */
export function splitLocale(pathname: string): { locale: Locale; path: string } {
  const [, first, ...rest] = pathname.split('/');
  if (isLocale(first) && first !== DEFAULT_LOCALE) {
    return { locale: first, path: `/${rest.join('/')}` };
  }
  return { locale: DEFAULT_LOCALE, path: pathname || '/' };
}

/** Russian-style plural: plural(5, ['репозиторий', 'репозитория', 'репозиториев']) */
export function pluralRu(n: number, forms: [string, string, string]): string {
  const mod10 = n % 10;
  const mod100 = n % 100;
  if (mod10 === 1 && mod100 !== 11) return forms[0];
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return forms[1];
  return forms[2];
}

export function formatNumber(locale: Locale, n: number): string {
  return new Intl.NumberFormat(LOCALE_TAGS[locale]).format(n);
}
