/**
 * Locales. English is the default and has no URL prefix; every other locale
 * lives under /<lowercase code>/ (e.g. /ru/torvalds, /zh-cn/torvalds).
 *
 * To add a locale: an entry here, a messages file in ./messages/<code>.ts
 * (TypeScript checks it against English) and its registry line in
 * ./messages/index.ts. Routes, sitemap, hreflang and the language switcher
 * follow from this list.
 */
export const LOCALES = [
  'en', 'ru',
  // European Union
  'bg', 'hr', 'cs', 'da', 'nl', 'et', 'fi', 'fr', 'de', 'el', 'hu', 'ga', 'it',
  'lv', 'lt', 'mt', 'pl', 'pt', 'ro', 'sk', 'sl', 'es', 'sv',
  // Rest of Europe
  'uk', 'be', 'nb', 'is', 'sr', 'bs', 'mk', 'sq', 'ca',
  // Asia (100M+ speakers and major languages)
  'zh-CN', 'zh-TW', 'ja', 'ko', 'hi', 'bn', 'ur', 'ar', 'id', 'ms', 'vi', 'th',
  'fa', 'tr', 'mr', 'te', 'ta', 'pa', 'fil',
] as const;
export type Locale = (typeof LOCALES)[number];
export const DEFAULT_LOCALE: Locale = 'en';

interface LocaleInfo {
  /** Native name, for the language switcher */
  name: string;
  /**
   * BCP 47 tag for Intl (numbers, dates, plurals, lists). The numbering
   * system is pinned where browsers and Node could disagree, so server and
   * client render the same digits (no hydration mismatch).
   */
  tag: string;
  /** hreflang / sitemap / <html lang> / JSON-LD inLanguage */
  hreflang: string;
  /** Open Graph og:locale (language_TERRITORY) */
  og: string;
  dir?: 'rtl';
}

export const LOCALE_INFO: Record<Locale, LocaleInfo> = {
  en: { name: 'English', tag: 'en-US', hreflang: 'en', og: 'en_US' },
  ru: { name: 'Русский', tag: 'ru-RU', hreflang: 'ru', og: 'ru_RU' },
  bg: { name: 'Български', tag: 'bg-BG', hreflang: 'bg', og: 'bg_BG' },
  hr: { name: 'Hrvatski', tag: 'hr-HR', hreflang: 'hr', og: 'hr_HR' },
  cs: { name: 'Čeština', tag: 'cs-CZ', hreflang: 'cs', og: 'cs_CZ' },
  da: { name: 'Dansk', tag: 'da-DK', hreflang: 'da', og: 'da_DK' },
  nl: { name: 'Nederlands', tag: 'nl-NL', hreflang: 'nl', og: 'nl_NL' },
  et: { name: 'Eesti', tag: 'et-EE', hreflang: 'et', og: 'et_EE' },
  fi: { name: 'Suomi', tag: 'fi-FI', hreflang: 'fi', og: 'fi_FI' },
  fr: { name: 'Français', tag: 'fr-FR', hreflang: 'fr', og: 'fr_FR' },
  de: { name: 'Deutsch', tag: 'de-DE', hreflang: 'de', og: 'de_DE' },
  el: { name: 'Ελληνικά', tag: 'el-GR', hreflang: 'el', og: 'el_GR' },
  hu: { name: 'Magyar', tag: 'hu-HU', hreflang: 'hu', og: 'hu_HU' },
  ga: { name: 'Gaeilge', tag: 'ga-IE', hreflang: 'ga', og: 'ga_IE' },
  it: { name: 'Italiano', tag: 'it-IT', hreflang: 'it', og: 'it_IT' },
  lv: { name: 'Latviešu', tag: 'lv-LV', hreflang: 'lv', og: 'lv_LV' },
  lt: { name: 'Lietuvių', tag: 'lt-LT', hreflang: 'lt', og: 'lt_LT' },
  mt: { name: 'Malti', tag: 'mt-MT', hreflang: 'mt', og: 'mt_MT' },
  pl: { name: 'Polski', tag: 'pl-PL', hreflang: 'pl', og: 'pl_PL' },
  // Brazilian wording (most speakers); hreflang covers every Portuguese reader
  pt: { name: 'Português', tag: 'pt-BR', hreflang: 'pt', og: 'pt_BR' },
  ro: { name: 'Română', tag: 'ro-RO', hreflang: 'ro', og: 'ro_RO' },
  sk: { name: 'Slovenčina', tag: 'sk-SK', hreflang: 'sk', og: 'sk_SK' },
  sl: { name: 'Slovenščina', tag: 'sl-SI', hreflang: 'sl', og: 'sl_SI' },
  // Neutral international Spanish
  es: { name: 'Español', tag: 'es', hreflang: 'es', og: 'es_LA' },
  sv: { name: 'Svenska', tag: 'sv-SE', hreflang: 'sv', og: 'sv_SE' },
  uk: { name: 'Українська', tag: 'uk-UA', hreflang: 'uk', og: 'uk_UA' },
  be: { name: 'Беларуская', tag: 'be-BY', hreflang: 'be', og: 'be_BY' },
  nb: { name: 'Norsk bokmål', tag: 'nb-NO', hreflang: 'nb', og: 'nb_NO' },
  is: { name: 'Íslenska', tag: 'is-IS', hreflang: 'is', og: 'is_IS' },
  sr: { name: 'Српски', tag: 'sr-Cyrl-RS', hreflang: 'sr', og: 'sr_RS' },
  bs: { name: 'Bosanski', tag: 'bs-Latn-BA', hreflang: 'bs', og: 'bs_BA' },
  mk: { name: 'Македонски', tag: 'mk-MK', hreflang: 'mk', og: 'mk_MK' },
  sq: { name: 'Shqip', tag: 'sq-AL', hreflang: 'sq', og: 'sq_AL' },
  ca: { name: 'Català', tag: 'ca-ES', hreflang: 'ca', og: 'ca_ES' },
  'zh-CN': { name: '简体中文', tag: 'zh-CN', hreflang: 'zh-Hans', og: 'zh_CN' },
  'zh-TW': { name: '繁體中文', tag: 'zh-TW', hreflang: 'zh-Hant', og: 'zh_TW' },
  ja: { name: '日本語', tag: 'ja-JP', hreflang: 'ja', og: 'ja_JP' },
  ko: { name: '한국어', tag: 'ko-KR', hreflang: 'ko', og: 'ko_KR' },
  hi: { name: 'हिन्दी', tag: 'hi-IN-u-nu-latn', hreflang: 'hi', og: 'hi_IN' },
  bn: { name: 'বাংলা', tag: 'bn-BD-u-nu-beng', hreflang: 'bn', og: 'bn_BD' },
  ur: { name: 'اردو', tag: 'ur-PK-u-nu-latn', hreflang: 'ur', og: 'ur_PK', dir: 'rtl' },
  ar: { name: 'العربية', tag: 'ar-u-nu-latn', hreflang: 'ar', og: 'ar_AR', dir: 'rtl' },
  id: { name: 'Bahasa Indonesia', tag: 'id-ID', hreflang: 'id', og: 'id_ID' },
  ms: { name: 'Bahasa Melayu', tag: 'ms-MY', hreflang: 'ms', og: 'ms_MY' },
  vi: { name: 'Tiếng Việt', tag: 'vi-VN', hreflang: 'vi', og: 'vi_VN' },
  th: { name: 'ไทย', tag: 'th-TH-u-nu-latn', hreflang: 'th', og: 'th_TH' },
  fa: { name: 'فارسی', tag: 'fa-IR-u-nu-arabext', hreflang: 'fa', og: 'fa_IR', dir: 'rtl' },
  tr: { name: 'Türkçe', tag: 'tr-TR', hreflang: 'tr', og: 'tr_TR' },
  mr: { name: 'मराठी', tag: 'mr-IN-u-nu-deva', hreflang: 'mr', og: 'mr_IN' },
  te: { name: 'తెలుగు', tag: 'te-IN-u-nu-latn', hreflang: 'te', og: 'te_IN' },
  ta: { name: 'தமிழ்', tag: 'ta-IN-u-nu-latn', hreflang: 'ta', og: 'ta_IN' },
  pa: { name: 'ਪੰਜਾਬੀ', tag: 'pa-IN-u-nu-latn', hreflang: 'pa', og: 'pa_IN' },
  fil: { name: 'Filipino', tag: 'fil-PH', hreflang: 'fil', og: 'tl_PH' },
};

/** Intl tags, kept as a separate export for brevity at call sites */
export const LOCALE_TAGS = Object.fromEntries(
  LOCALES.map((l) => [l, LOCALE_INFO[l].tag]),
) as Record<Locale, string>;

/** <html lang>, JSON-LD inLanguage: the Intl tag without extensions ('pt-BR', 'zh-CN') */
export function htmlLang(locale: Locale): string {
  return LOCALE_INFO[locale].tag.split('-u-')[0];
}

export function localeDir(locale: Locale): 'ltr' | 'rtl' {
  return LOCALE_INFO[locale].dir ?? 'ltr';
}

/** URL segment: 'zh-CN' → 'zh-cn' */
export function localeSegment(locale: Locale): string {
  return locale.toLowerCase();
}

const BY_SEGMENT = new Map<string, Locale>(LOCALES.map((l) => [localeSegment(l), l]));

/** A URL segment ('zh-cn', also 'zh-CN') → its locale */
export function localeFromSegment(segment: string | undefined): Locale | undefined {
  return segment ? BY_SEGMENT.get(segment.toLowerCase()) : undefined;
}

export function isLocale(value: string | undefined): value is Locale {
  return (LOCALES as readonly string[]).includes(value ?? '');
}

/** '/torvalds' → '/ru/torvalds'; '/' → '/ru/' */
export function localePath(locale: Locale, path = '/'): string {
  const clean = path.startsWith('/') ? path : `/${path}`;
  if (locale === DEFAULT_LOCALE) return clean;
  return `/${localeSegment(locale)}${clean === '/' ? '/' : clean}`;
}

/** Split a pathname into its locale and the locale-free rest */
export function splitLocale(pathname: string): { locale: Locale; path: string } {
  const [, first, ...rest] = pathname.split('/');
  const locale = localeFromSegment(first);
  if (locale && locale !== DEFAULT_LOCALE && first === localeSegment(locale)) {
    return { locale, path: `/${rest.join('/')}` };
  }
  return { locale: DEFAULT_LOCALE, path: pathname || '/' };
}

/** Non-default locales as getStaticPaths params: [{ params: { locale: 'ru' } }, …] */
export function localeStaticPaths() {
  return LOCALES.filter((l) => l !== DEFAULT_LOCALE).map((l) => ({
    params: { locale: localeSegment(l) },
    props: { locale: l },
  }));
}

export function formatNumber(locale: Locale, n: number): string {
  return new Intl.NumberFormat(LOCALE_TAGS[locale]).format(n);
}

export function formatList(locale: Locale, items: string[]): string {
  return new Intl.ListFormat(LOCALE_TAGS[locale], { type: 'conjunction' }).format(items);
}

/** Plural forms keyed by Intl.PluralRules category; `other` is required */
export type Plural = { [K in Intl.LDMLPluralRule]?: string } & { other: string };

const pluralRules = new Map<Locale, Intl.PluralRules>();

/** The form of `forms` for n in this locale (falls back to `other`) */
export function pluralForm(locale: Locale, n: number, forms: Plural): string {
  let rules = pluralRules.get(locale);
  if (!rules) {
    rules = new Intl.PluralRules(LOCALE_TAGS[locale]);
    pluralRules.set(locale, rules);
  }
  return forms[rules.select(n)] ?? forms.other;
}

/**
 * Fill {placeholders}. A value that ends with a period swallows a period
 * right after its placeholder ("prosinac 2026." + "." → one dot).
 */
export function fmt(template: string, vars: Record<string, string | number> = {}): string {
  return template.replace(/\{(\w+)\}(\.?)/g, (match, key: string, dot: string) => {
    if (!(key in vars)) return match;
    const value = String(vars[key]);
    return value + (dot && !value.endsWith('.') ? dot : '');
  });
}

/** Plural + placeholders: plural(locale, 5, forms) with {n} as the formatted number */
export function plural(
  locale: Locale,
  n: number,
  forms: Plural,
  vars: Record<string, string | number> = {},
): string {
  return fmt(pluralForm(locale, n, forms), { n: formatNumber(locale, n), ...vars });
}

// "декабрь 2026 г." → "декабрь 2026": Russian style drops the year abbreviation
const YEAR_SUFFIX: Partial<Record<Locale, RegExp>> = { ru: /\s?г\.$/ };

function formatDate(
  iso: string | undefined,
  locale: Locale,
  options: Intl.DateTimeFormatOptions,
): string | undefined {
  if (!iso) return undefined;
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return undefined;
  // UTC: the same text on the server and in the browser (no hydration mismatch)
  const text = new Intl.DateTimeFormat(LOCALE_TAGS[locale], { ...options, timeZone: 'UTC' }).format(date);
  const suffix = YEAR_SUFFIX[locale];
  return suffix ? text.replace(suffix, '') : text;
}

/** "December 2026" */
export function formatMonth(iso: string | undefined, locale: Locale): string | undefined {
  return formatDate(iso, locale, { month: 'long', year: 'numeric' });
}

/** "December 14, 2026" */
export function formatDay(iso: string | undefined, locale: Locale): string | undefined {
  return formatDate(iso, locale, { day: 'numeric', month: 'long', year: 'numeric' });
}
