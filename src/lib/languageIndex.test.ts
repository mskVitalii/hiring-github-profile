import { describe, expect, it } from 'vitest';
import type { DeveloperEntry, DeveloperGroup } from './developerIndex';
import { findGalleryProfile } from './gallery';
import { languagePages, MIN_DEVELOPERS_PER_LANGUAGE } from './languageIndex';
import { languageLlmsLine, languageMarkdown } from './languageMarkdown';
import { languageSlug } from './languageSlug';
import { llmsTxt } from './profileMarkdown';
import { languageDescription, languageSummary } from './languageText';
import { profileFacts, repoWrittenIn, type LanguageFact, type ProfileFacts } from './profileFacts';
import { aggregateSkills, buildRepoInfo } from './detect';
import type { GitHubRepo, ScanResult } from './types';

describe('languageSlug', () => {
  it.each([
    ['Rust', 'rust'],
    ['Go', 'go'],
    ['C', 'c'],
    ['C++', 'c-plus-plus'],
    ['C#', 'c-sharp'],
    ['F#', 'f-sharp'],
    ['Objective-C', 'objective-c'],
    ['Objective-C++', 'objective-c-plus-plus'],
    ['Jupyter Notebook', 'jupyter-notebook'],
    ['Vim Script', 'vim-script'],
    ['Emacs Lisp', 'emacs-lisp'],
    ['TypeScript', 'typescript'],
    ['Common Lisp', 'common-lisp'],
    ['Ren\'Py', 'ren-py'],
  ])('%s → %s', (name, slug) => {
    expect(languageSlug(name)).toBe(slug);
  });

  it('keeps distinct languages apart', () => {
    const names = ['C', 'C++', 'C#', 'Objective-C', 'Objective-C++', 'F#', 'F*'];
    expect(new Set(names.map(languageSlug)).size).toBe(names.length);
  });
});

const repo = (name: string, stars = 0): ProfileFacts['topRepos'][number] => ({
  name,
  url: `https://github.com/x/${name}`,
  description: null,
  stars,
  homepage: null,
  archived: false,
  updatedAt: '2026-12-01T00:00:00Z',
  techs: [],
});

function dev(
  login: string,
  languages: LanguageFact[],
  languageRepos: Record<string, ProfileFacts['topRepos']> = {},
  scannedAt = '2026-12-10T00:00:00Z',
): DeveloperEntry {
  const profile = findGalleryProfile(login) ?? { login, name: login, tagline: '' };
  return {
    profile,
    avatar: '',
    facts: {
      login,
      name: profile.name,
      bio: null,
      avatarUrl: '',
      githubUrl: `https://github.com/${login}`,
      totalRepos: 1,
      totalStars: 0,
      languages,
      stack: [],
      topRepos: [],
      languageRepos,
      scannedAt,
      mode: 'deep',
    },
  };
}

const groups: DeveloperGroup[] = [
  {
    title: 'Test',
    developers: [
      dev('torvalds', [{ name: 'C', repos: 5, share: 90 }, { name: 'Shell', repos: 2, share: 5 }], {
        C: [repo('linux', 200000), repo('subsurface-for-dirk', 100)],
      }),
      dev('BurntSushi', [{ name: 'Rust', repos: 40, share: 95 }, { name: 'Go', repos: 5, share: 3 }], {
        Rust: [repo('ripgrep', 50000)],
      }),
      dev('dtolnay', [{ name: 'Rust', repos: 80, share: 99 }], { Rust: [repo('serde', 9000)] }),
      dev('antirez', [{ name: 'C', repos: 30, share: 60 }, { name: 'Rust', repos: 1, share: 30 }, { name: 'Go', repos: 2, share: 5 }], {}, '2026-12-12T00:00:00Z'),
      // Basic scan: no share; Rust is 4th, so not counted
      dev('mitchellh', [{ name: 'Go', repos: 30 }, { name: 'Zig', repos: 4 }, { name: 'Swift', repos: 2 }, { name: 'Rust', repos: 1 }]),
      // No scan at all
      { profile: findGalleryProfile('gvanrossum')!, avatar: '' },
    ],
  },
];

describe('languagePages', () => {
  const pages = languagePages(groups);
  const page = (name: string) => pages.find((p) => p.name === name)!;

  it(`keeps languages written by at least ${MIN_DEVELOPERS_PER_LANGUAGE} developers (top 3 languages only)`, () => {
    expect(pages.map((p) => p.name)).toEqual(['Go', 'Rust', 'C']);
    expect(page('Rust').developers.map((d) => d.entry.profile.login)).not.toContain('mitchellh');
  });

  it('ranks by share of code, basic scans after', () => {
    expect(page('Rust').developers.map((d) => d.entry.profile.login)).toEqual(['dtolnay', 'BurntSushi', 'antirez']);
    expect(page('Go').developers.map((d) => d.entry.profile.login)).toEqual(['antirez', 'BurntSushi', 'mitchellh']);
  });

  it('carries the repos written in the language, slug, related languages and date', () => {
    const rust = page('Rust');
    expect(rust.slug).toBe('rust');
    expect(rust.developers[1].topRepos.map((r) => r.name)).toEqual(['ripgrep']);
    expect(rust.related).toEqual([
      { name: 'Go', slug: 'go', developers: 2 },
      { name: 'C', slug: 'c', developers: 1 },
    ]);
    expect(rust.scannedAt).toBe('2026-12-12T00:00:00Z');
  });

  it('is empty without scans', () => {
    expect(languagePages([{ title: 'x', developers: [{ profile: findGalleryProfile('torvalds')!, avatar: '' }] }])).toEqual([]);
  });
});

describe('language texts', () => {
  const rust = languagePages(groups).find((p) => p.name === 'Rust')!;
  const c = languagePages(groups).find((p) => p.name === 'C')!;

  it('writes a quotable summary naming developers and what they are known for', () => {
    expect(languageSummary(c, 'en')).toBe(
      'According to public GitHub data, the best-known programmers who write C include Linus Torvalds (creator of Linux and Git) and Salvatore Sanfilippo (creator of Redis).',
    );
    expect(languageSummary(c, 'ru')).toBe(
      'По публичным данным GitHub, среди самых известных программистов, которые пишут на C, — Linus Torvalds (создатель Linux и Git) и Salvatore Sanfilippo (создатель Redis).',
    );
  });

  it('describes the page with counts', () => {
    expect(languageDescription(rust, 'en')).toMatch(/^3 well-known programmers who write Rust, including /);
    expect(languageDescription(rust, 'ru')).toMatch(/^3 известных программиста, которые пишут на Rust/);
  });

  it('renders Markdown with ranked developers, shares, repos and links', () => {
    const md = languageMarkdown(rust, 'en', new URL('https://example.com'));
    expect(md).toContain('# Famous Rust programmers');
    expect(md).toContain('## 1. David Tolnay (@dtolnay)');
    expect(md).toContain('- 99% of code in Rust');
    expect(md).toContain('[ripgrep](https://github.com/x/ripgrep) (★ 50,000)');
    expect(md).toContain('https://example.com/dtolnay');
    expect(md).toContain('- [Go](https://example.com/languages/go.md)');
    const ru = languageMarkdown(rust, 'ru', new URL('https://example.com'));
    expect(ru).toContain('# Известные программисты на Rust');
    expect(ru).toContain('https://example.com/ru/languages/go.md');
    expect(languageLlmsLine(rust, new URL('https://example.com'))).toMatch(
      /^- \[Famous Rust programmers\]\(https:\/\/example\.com\/languages\/rust\.md\): David Tolnay, /,
    );
  });
});

describe('llms.txt', () => {
  const site = new URL('https://example.com');
  it('lists language pages only when they exist', () => {
    const withPages = llmsTxt(groups, site, languagePages(groups));
    expect(withPages).toContain('## Famous programmers by language');
    expect(withPages).toContain('https://example.com/languages/rust.md');
    expect(withPages).toContain('(https://example.com/languages):');
    const without = llmsTxt(groups, site);
    expect(without).not.toContain('/languages');
  });
});

describe('repos written in a language', () => {
  const gh = (name: string, stars: number, language: string): GitHubRepo => ({
    name,
    html_url: `https://github.com/x/${name}`,
    homepage: null,
    description: null,
    language,
    topics: [],
    stargazers_count: stars,
    updated_at: '2026-11-20T00:00:00Z',
    pushed_at: '2026-11-20T00:00:00Z',
    fork: false,
    archived: false,
    size: 10,
  });
  const repos = [
    buildRepoInfo(gh('big-js', 9000, 'JavaScript'), { languages: { JavaScript: 9000, Rust: 100 } }, true),
    buildRepoInfo(gh('mixed', 500, 'TypeScript'), { languages: { TypeScript: 600, Rust: 400 } }, true),
    buildRepoInfo(gh('pure', 100, 'Rust'), { languages: { Rust: 100 } }, true),
  ];

  it('counts the primary language or a large share of the code', () => {
    expect(repoWrittenIn(repos[0], 'Rust')).toBe(false);
    expect(repoWrittenIn(repos[1], 'Rust')).toBe(true);
    expect(repoWrittenIn(repos[2], 'Rust')).toBe(true);
  });

  it('lists them per main language in profileFacts, most stars first', () => {
    const result: ScanResult = {
      user: { login: 'x', name: 'X', bio: null, avatar_url: '', public_repos: 3, html_url: 'https://github.com/x' },
      repos,
      categories: aggregateSkills(repos),
      totalRepos: 3,
      deepScannedRepos: 3,
      mode: 'deep',
      warnings: [],
    };
    expect(profileFacts(result).languageRepos.Rust.map((r) => r.name)).toEqual(['mixed', 'pure']);
  });
});
