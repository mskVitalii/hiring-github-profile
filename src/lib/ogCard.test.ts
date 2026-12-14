import { describe, expect, it } from 'vitest';
import {
  compactCount,
  initials,
  isRenderable,
  languageColor,
  ogAlt,
  ogCardData,
  smallAvatarUrl,
  truncate,
} from './ogCard';
import type { ProfileFacts } from './profileFacts';

const facts = (over: Partial<ProfileFacts> = {}): ProfileFacts => ({
  login: 'josevalim',
  name: 'José Valim',
  bio: null,
  avatarUrl: 'https://avatars.githubusercontent.com/u/9582?v=4',
  githubUrl: 'https://github.com/josevalim',
  totalRepos: 42,
  totalStars: 25_400,
  languages: [
    { name: 'Elixir', repos: 20, share: 70 },
    { name: 'Erlang', repos: 5, share: 20 },
    { name: 'Ruby', repos: 8, share: 6 },
    { name: 'JavaScript', repos: 3, share: 3 },
    { name: 'Shell', repos: 2, share: 1 },
  ],
  stack: [],
  topRepos: [
    { name: 'phoenix', url: '', description: null, stars: 21_000, homepage: null, archived: false, updatedAt: '', techs: [] },
  ],
  languageRepos: {},
  mode: 'deep',
  ...over,
});

describe('og card data', () => {
  it('takes the top 4 languages, bars relative to the leader', () => {
    const card = ogCardData(facts(), { login: 'josevalim', name: 'José Valim', tagline: 'Creator of Elixir' });
    expect(card.name).toBe('José Valim');
    expect(card.tagline).toBe('Creator of Elixir');
    expect(card.languages.map((l) => l.name)).toEqual(['Elixir', 'Erlang', 'Ruby', 'JavaScript']);
    expect(card.languages[0]).toMatchObject({ ratio: 1, label: '70%' });
    expect(card.languages[1].ratio).toBeCloseTo(20 / 70);
    expect(card.topRepo).toEqual({ name: 'phoenix', stars: '21k' });
    expect(card.totalStars).toBe('25k');
    expect(card.initials).toBe('JV');
  });

  it('compares by repo count when a basic scan has no code share', () => {
    const card = ogCardData(
      facts({ languages: [{ name: 'C', repos: 4 }, { name: 'Python', repos: 1 }] }),
    );
    expect(card.languages.map((l) => l.label)).toEqual(['4 repos', '1 repo']);
    expect(card.languages[1].ratio).toBe(0.25);
  });

  it('falls back to the login for names the font cannot draw, and drops such taglines', () => {
    const card = ogCardData(facts({ name: '松本行弘', login: 'matz', bio: 'Rubyの父' }));
    expect(card.name).toBe('matz');
    expect(card.tagline).toBeNull();
  });

  it('prefers the English gallery name over the GitHub name', () => {
    const card = ogCardData(facts({ name: '松本行弘', login: 'matz' }), {
      login: 'matz',
      name: 'Yukihiro Matsumoto',
      tagline: 'Creator of Ruby',
    });
    expect(card.name).toBe('Yukihiro Matsumoto');
  });

  it('has no top repo without stars, and no avatar without a URL', () => {
    const card = ogCardData(facts({ topRepos: [{ ...facts().topRepos[0], stars: 0 }], avatarUrl: '' }));
    expect(card.topRepo).toBeNull();
    expect(card.avatarUrl).toBeNull();
  });

  it('describes the image in the alt text', () => {
    expect(ogAlt(ogCardData(facts()))).toBe(
      'José Valim (@josevalim) on GitHub Skills Scanner: Elixir, Erlang, Ruby, JavaScript',
    );
  });
});

describe('og helpers', () => {
  it('formats counts compactly, without rounding up', () => {
    expect([950, 1000, 1299, 18_750, 215_000, 1_150_000].map(compactCount)).toEqual([
      '950', '1k', '1.2k', '18k', '215k', '1.1M',
    ]);
  });

  it('truncates long text at a word boundary', () => {
    expect(truncate('David Heinemeier Hansson', 32)).toBe('David Heinemeier Hansson');
    expect(truncate('Creator of a very long list of things nobody can fit', 30)).toBe('Creator of a very long list…');
    expect(truncate('Supercalifragilisticexpialidocious', 10)).toBe('Supercali…');
  });

  it('makes initials from accented and single-word names', () => {
    expect(initials('François Chollet')).toBe('FC');
    expect(initials('shadcn')).toBe('SH');
    expect(initials('Isaac Z. Schlueter')).toBe('IS');
  });

  it('accepts Latin, accented and Cyrillic text, not CJK or emoji', () => {
    expect(isRenderable('Sebastian Markbåge')).toBe(true);
    expect(isRenderable('Сергей')).toBe(true);
    expect(isRenderable('Ruby 🚀')).toBe(false);
    expect(isRenderable('松本')).toBe(false);
  });

  it('keeps language bars visible on the dark background', () => {
    expect(languageColor('TypeScript')).toBe('#3178c6');
    for (const dark of ['C', 'Ruby', 'Lua']) {
      const color = languageColor(dark);
      const [r, g, b] = [1, 3, 5].map((i) => parseInt(color.slice(i, i + 2), 16));
      expect((0.2126 * r + 0.7152 * g + 0.0722 * b) / 255).toBeGreaterThanOrEqual(0.35);
    }
    expect(languageColor('Brainfuck')).toBe('#58a6ff');
  });

  it('requests a small avatar', () => {
    expect(smallAvatarUrl('https://avatars.githubusercontent.com/u/1?v=4', 240)).toBe(
      'https://avatars.githubusercontent.com/u/1?v=4&s=240',
    );
  });
});
