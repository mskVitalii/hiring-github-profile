import { describe, expect, it } from 'vitest';
import { localePath, pluralRu, splitLocale } from './index';

describe('i18n paths', () => {
  it('prefixes non-default locales only', () => {
    expect(localePath('en', '/torvalds')).toBe('/torvalds');
    expect(localePath('ru', '/torvalds')).toBe('/ru/torvalds');
    expect(localePath('ru', '/')).toBe('/ru/');
  });
  it('splits a pathname', () => {
    expect(splitLocale('/ru/torvalds')).toEqual({ locale: 'ru', path: '/torvalds' });
    expect(splitLocale('/ru/')).toEqual({ locale: 'ru', path: '/' });
    expect(splitLocale('/torvalds')).toEqual({ locale: 'en', path: '/torvalds' });
  });
  it('plurals Russian nouns', () => {
    const f: [string, string, string] = ['репозиторий', 'репозитория', 'репозиториев'];
    expect([1, 2, 5, 11, 21, 22, 112].map((n) => pluralRu(n, f))).toEqual([
      'репозиторий', 'репозитория', 'репозиториев', 'репозиториев',
      'репозиторий', 'репозитория', 'репозиториев',
    ]);
  });
});
