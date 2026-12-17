import { describe, expect, it } from 'vitest';
import { GALLERY } from '../lib/gallery';
import {
  fmt,
  formatMonth,
  LOCALE_INFO,
  LOCALES,
  localeDir,
  localeFromSegment,
  localePath,
  plural,
  splitLocale,
} from './index';
import { getMessages, hasMessages } from './messages';
import en from './messages/en';

describe('i18n paths', () => {
  it('prefixes non-default locales only, lowercased', () => {
    expect(localePath('en', '/torvalds')).toBe('/torvalds');
    expect(localePath('ru', '/torvalds')).toBe('/ru/torvalds');
    expect(localePath('ru', '/')).toBe('/ru/');
    expect(localePath('zh-CN', '/torvalds')).toBe('/zh-cn/torvalds');
  });
  it('splits a pathname', () => {
    expect(splitLocale('/ru/torvalds')).toEqual({ locale: 'ru', path: '/torvalds' });
    expect(splitLocale('/ru/')).toEqual({ locale: 'ru', path: '/' });
    expect(splitLocale('/zh-tw/torvalds')).toEqual({ locale: 'zh-TW', path: '/torvalds' });
    expect(splitLocale('/torvalds')).toEqual({ locale: 'en', path: '/torvalds' });
    // A login that looks like a locale code is still a login at the root
    expect(splitLocale('/en')).toEqual({ locale: 'en', path: '/en' });
  });
  it('maps URL segments back to locales', () => {
    expect(localeFromSegment('zh-cn')).toBe('zh-CN');
    expect(localeFromSegment('ZH-CN')).toBe('zh-CN');
    expect(localeFromSegment('xx')).toBeUndefined();
  });
  it('marks right-to-left languages', () => {
    expect(LOCALES.filter((l) => localeDir(l) === 'rtl').sort()).toEqual(['ar', 'fa', 'ur']);
  });
  it('has valid, unique tags', () => {
    for (const l of LOCALES) {
      expect(() => new Intl.PluralRules(LOCALE_INFO[l].tag)).not.toThrow();
      expect(LOCALE_INFO[l].og).toMatch(/^[a-z]{2,3}_[A-Z]{2}$/);
    }
    expect(new Set(LOCALES.map((l) => LOCALE_INFO[l].hreflang)).size).toBe(LOCALES.length);
  });
});

describe('formatting', () => {
  it('pluralizes with Intl.PluralRules', () => {
    const forms = getMessages('ru').app.profile.publicRepos;
    expect([1, 2, 5, 11, 21, 22, 112].map((n) => plural('ru', n, forms))).toEqual([
      '1 публичный репозиторий',
      '2 публичных репозитория',
      '5 публичных репозиториев',
      '11 публичных репозиториев',
      '21 публичный репозиторий',
      '22 публичных репозитория',
      '112 публичных репозиториев',
    ]);
    expect(plural('en', 1, en.app.profile.stars)).toBe('1 star');
    expect(plural('en', 1234, en.app.profile.stars)).toBe('1,234 stars');
  });
  it('fills placeholders and avoids a double period after a date', () => {
    expect(fmt('Hi {name}!', { name: 'Ada' })).toBe('Hi Ada!');
    expect(fmt('Updated {date}.', { date: 'prosinac 2026.' })).toBe('Updated prosinac 2026.');
    expect(fmt('Keep {missing}', {})).toBe('Keep {missing}');
  });
  it('formats Russian dates without a dangling "г."', () => {
    expect(formatMonth('2026-12-14T03:00:00Z', 'ru')).toBe('декабрь 2026');
  });
});

describe('messages', () => {
  it('exist for every locale', () => {
    expect(LOCALES.filter((l) => !hasMessages(l))).toEqual([]);
  });

  it('give every locale its own profile page title', () => {
    // Search Console folded /hr/matz into /sk/matz ("Duplicate, Google chose
    // different canonical"): the pages shared an untranslated <title>, and
    // close languages (hr/bs/sk/cs, id/ms, sr/mk) look alike otherwise
    const byTitle = new Map<string, string[]>();
    for (const l of LOCALES) {
      const title = getMessages(l).site.profilePage.title.replace(/[–—]/g, '-');
      byTitle.set(title, [...(byTitle.get(title) ?? []), l]);
    }
    expect([...byTitle.values()].filter((locales) => locales.length > 1)).toEqual([]);
  });

  const logins = GALLERY.flatMap((g) => g.profiles.map((p) => p.login));
  // {tagline} and {taglineLower} are interchangeable
  const placeholders = (s: string) =>
    new Set([...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1].replace('taglineLower', 'tagline')));
  const flatten = (value: unknown, path = ''): [string, string][] =>
    typeof value === 'string'
      ? [[path, value]]
      : Object.entries(value as object).flatMap(([k, v]) => flatten(v, path ? `${path}.${k}` : k));
  const english = new Map(flatten(en));

  for (const locale of LOCALES.filter((l) => l !== 'en' && hasMessages(l))) {
    it(`${locale}: complete gallery texts and the same placeholders as English`, () => {
      const m = getMessages(locale);
      expect(logins.filter((l) => !m.app.gallery.taglines[l])).toEqual([]);
      expect(GALLERY.map((g) => g.title).filter((t) => !m.app.gallery.groups[t])).toEqual([]);
      expect(Object.keys(m.app.categories).sort()).toEqual(
        Object.keys(getMessages('ru').app.categories).sort(),
      );

      for (const [path, text] of flatten(m)) {
        // Plural forms are checked against English `other`
        const reference = english.get(path.replace(/\.(zero|one|two|few|many|other)$/, '.other')) ?? english.get(path);
        if (reference === undefined) continue;
        const want = placeholders(reference);
        const got = placeholders(text);
        expect([...got].filter((p) => !want.has(p)), `${locale} ${path}: unknown placeholder`).toEqual([]);
        // "one"/"two"/"zero" may spell the number out instead of {n}
        const optional = /\.(zero|one|two)$/.test(path) ? ['n'] : [];
        // Follows the intro sentence that already names the person
        if (/^app\.profile\.repos(Count|Stars)$/.test(path)) optional.push('name');
        expect(
          [...want].filter((p) => !got.has(p) && !optional.includes(p)),
          `${locale} ${path}: missing placeholder`,
        ).toEqual([]);
      }
    });
  }
});
