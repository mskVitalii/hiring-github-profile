// @vitest-environment happy-dom
import { describe, expect, it } from 'vitest';
import {
  cardDataFromScan,
  cardHtml,
  escapeXml,
  fitText,
  parseCardOptions,
  renderNotFoundCard,
  renderStackCard,
  renderUnavailableCard,
  stackCardHeight,
  textWidth,
  type CardData,
} from './stackCard';
import { aggregateSkills } from './detect';
import type { RepoInfo, ScanResult } from './types';

const data = (patch: Partial<CardData> = {}): CardData => ({
  login: 'octo',
  name: 'Octo Cat',
  avatar: 'data:image/png;base64,iVBORw0KGgo=',
  languages: [
    { name: 'TypeScript', repos: 10, share: 60 },
    { name: 'Go', repos: 4, share: 30 },
    { name: 'Shell', repos: 2, share: 10 },
  ],
  techs: [
    { name: 'React', repos: 6 },
    { name: 'Docker', repos: 5 },
    { name: 'PostgreSQL', repos: 3 },
  ],
  totalRepos: 42,
  totalStars: 1234,
  mode: 'deep',
  ...patch,
});

/** Well-formed XML (an SVG that isn't fails to render at all) */
function parse(svg: string): Document {
  const doc = new DOMParser().parseFromString(svg, 'image/svg+xml');
  expect(doc.getElementsByTagName('parsererror')).toHaveLength(0);
  return doc;
}

function texts(svg: string): string[] {
  return [...parse(svg).getElementsByTagName('text')].map((t) => t.textContent ?? '');
}

describe('renderStackCard', () => {
  it('draws name, login, stats, language bars and chips', () => {
    const svg = renderStackCard(data());
    expect(svg.startsWith('<svg xmlns="http://www.w3.org/2000/svg" width="495"')).toBe(true);
    const all = texts(svg);
    expect(all).toContain('Octo Cat');
    expect(all).toContain('@octo · 42 repos · ★ 1.2k');
    expect(all).toEqual(expect.arrayContaining(['TypeScript', '60%', 'Go', 'React', 'Docker', 'GitHub Skills Scanner']));
    expect(svg).toContain('<image href="data:image/png;base64,iVBORw0KGgo="');
  });

  it('escapes user-controlled text', () => {
    const svg = renderStackCard(
      data({
        name: '</text><script>alert(1)</script>&"\'',
        techs: [{ name: '<img onerror=x>', repos: 1 }],
        languages: [{ name: 'A&B<', repos: 1 }],
      }),
    );
    expect(svg).not.toContain('<script');
    expect(svg).not.toContain('<img');
    const all = texts(svg);
    expect(all.some((t) => t.startsWith('</text><script>'))).toBe(true);
    expect(all).toContain('<img onerror=x>');
    expect(all).toContain('A&B<');
  });

  it('drops characters XML forbids instead of breaking the image', () => {
    parse(renderStackCard(data({ name: 'Bad\u0000\u0007 \uD800name' })));
    expect(escapeXml('a\u0001b')).toBe('ab');
  });

  it('refuses avatars that are not image data URLs', () => {
    const svg = renderStackCard(data({ avatar: 'https://evil.example/x.png" onload="x' }));
    expect(svg).not.toContain('evil.example');
    expect(texts(svg)).toContain('OC'); // initials instead
  });

  it('truncates long names and logins to the card width', () => {
    const long = 'Wolfeschlegelsteinhausenbergerdorff Hubert Blaine The Third Of His Name';
    const all = texts(renderStackCard(data({ name: long, login: 'a'.repeat(39) })));
    const name = all.find((t) => t.startsWith('Wolfe'))!;
    expect(name.endsWith('…')).toBe(true);
    expect(textWidth(name, 18, true)).toBeLessThanOrEqual(495 - 82 - 20);
    expect(all.find((t) => t.startsWith('@aaa'))).toMatch(/… · 42 repos/);
  });

  it('measures CJK and emoji as wide and never splits them', () => {
    expect(textWidth('松本行弘', 10)).toBe(40);
    const cut = fitText('👩‍💻👩‍💻👩‍💻👩‍💻👩‍💻👩‍💻', 30, 10);
    expect(cut).toBe('👩‍💻👩‍💻…');
    const all = texts(renderStackCard(data({ name: 'まつもとゆきひろ' })));
    expect(all).toContain('まつもとゆきひろ');
  });

  it('handles a profile without languages or techs', () => {
    const svg = renderStackCard(data({ languages: [], techs: [], avatar: null }));
    const all = texts(svg);
    expect(all).toContain('No language data yet');
    expect(all).not.toContain('FRAMEWORKS & TOOLS');
    expect(all).toContain('OC');
  });

  it('compares repo counts when there are no byte shares (basic scan)', () => {
    const all = texts(
      renderStackCard(data({ languages: [{ name: 'Python', repos: 1 }, { name: 'C', repos: 3 }] })),
    );
    expect(all).toEqual(expect.arrayContaining(['1 repo', '3 repos']));
  });

  it('applies hide and langs', () => {
    const all = texts(renderStackCard(data(), { theme: 'dark', hide: ['go', 'docker'], langs: 1 }));
    expect(all).toContain('TypeScript');
    expect(all).not.toContain('Go');
    expect(all).not.toContain('Shell');
    expect(all).not.toContain('Docker');
  });

  it('renders both themes, and auto follows prefers-color-scheme', () => {
    const dark = renderStackCard(data());
    const light = renderStackCard(data(), { theme: 'light', hide: [], langs: 5 });
    const auto = renderStackCard(data(), { theme: 'auto', hide: [], langs: 5 });
    expect(dark).toContain('.bg{fill:#0d1117');
    expect(light).toContain('.bg{fill:#ffffff');
    expect(light).not.toContain('prefers-color-scheme');
    expect(auto).toMatch(/\.bg\{fill:#0d1117.*@media \(prefers-color-scheme: light\)\{\.bg\{fill:#ffffff/);
    for (const svg of [dark, light, auto]) parse(svg);
  });
});

describe('message cards', () => {
  it('are valid SVGs with escaped text', () => {
    expect(texts(renderNotFoundCard('<x>'))).toContain('@<x> is not a GitHub user.');
    expect(texts(renderUnavailableCard('light'))).toContain('Stack card temporarily unavailable');
  });
});

describe('parseCardOptions', () => {
  it('defaults to dark with 5 languages and validates input', () => {
    expect(parseCardOptions(new URLSearchParams())).toEqual({ theme: 'dark', hide: [], langs: 5 });
    expect(parseCardOptions(new URLSearchParams('theme=light&langs=99&hide=React,%20GO,,'))).toEqual({
      theme: 'light',
      hide: ['react', 'go'],
      langs: 8,
    });
    expect(parseCardOptions(new URLSearchParams('theme=neon&langs=-3')).theme).toBe('dark');
    expect(parseCardOptions(new URLSearchParams('langs=-3')).langs).toBe(0);
  });
});

describe('snippets and data', () => {
  it('HTML snippet follows the GitHub theme', () => {
    const html = cardHtml('octo');
    expect(html).toContain('<source media="(prefers-color-scheme: light)" srcset="https://hiring-github-profile.vercel.app/card/octo.svg?theme=light" />');
    expect(html).toContain('href="https://hiring-github-profile.vercel.app/octo"');
  });

  it('ranks frameworks by repo count across categories', () => {
    const scan = {
      user: { login: 'octo', name: null, bio: null, avatar_url: '', html_url: '', public_repos: 3 },
      repos: [{ name: 'a', stars: 5, updatedAt: '2026-01-01', techs: [] }, { name: 'b', stars: 2, updatedAt: '2026-01-01', techs: [] }],
      categories: [
        { id: 'languages', name: 'Languages', skills: [{ name: 'Go', repos: ['a', 'b'], bytes: 0 }] },
        { id: 'frontend', name: 'Frontend', skills: [{ name: 'React', repos: ['a'], bytes: 0 }] },
        { id: 'tools', name: 'Tools', skills: [{ name: 'Docker', repos: ['a', 'b'], bytes: 0 }] },
      ],
      totalRepos: 3,
      deepScannedRepos: 0,
      mode: 'basic',
      warnings: [],
    } as unknown as ScanResult;
    const card = cardDataFromScan(scan);
    expect(card.techs.map((t) => t.name)).toEqual(['Docker', 'React']);
    expect(card.languages).toEqual([{ name: 'Go', repos: 2 }]);
    expect(card).toMatchObject({ name: 'octo', totalStars: 7, totalRepos: 3 });
  });

  it('leaves archived repos out of languages, techs, stars and the repo count', () => {
    const repo = (name: string, archived: boolean, stars: number, techs: string[][]) => ({
      name, url: '', description: null, homepage: null, topics: [], stars, archived,
      updatedAt: '2026-01-01', primaryLanguage: null, deep: false,
      techs: techs.map(([n, category]) => ({ name: n, category, sources: ['manifest'] })),
    });
    const repos = [
      repo('live', false, 10, [['Go', 'languages'], ['Docker', 'tools']]),
      repo('old', true, 500, [['Perl', 'languages'], ['jQuery', 'frontend']]),
    ];
    const scan = {
      user: { login: 'octo', name: null, bio: null, avatar_url: '', html_url: '', public_repos: 2 },
      repos,
      categories: aggregateSkills(repos as unknown as RepoInfo[]),
      totalRepos: 2,
      deepScannedRepos: 0,
      mode: 'basic',
      warnings: [],
    } as unknown as ScanResult;
    const card = cardDataFromScan(scan);
    expect(card.languages.map((l) => l.name)).toEqual(['Go']);
    expect(card.techs.map((t) => t.name)).toEqual(['Docker']);
    expect(card).toMatchObject({ totalRepos: 1, totalStars: 10 });
  });

  it('reports the height the SVG will have, for any hidden skills', () => {
    const data = {
      login: 'octo', name: 'Octo', totalRepos: 3, totalStars: 7, mode: 'deep' as const,
      languages: [{ name: 'Go', share: 60, repos: 2 }, { name: 'Rust', share: 40, repos: 1 }],
      techs: Array.from({ length: 12 }, (_, i) => ({ name: `Tool ${i}`, repos: 1 })),
    };
    for (const hide of [[], ['go', 'rust'], Array.from({ length: 12 }, (_, i) => `tool ${i}`)]) {
      const svg = renderStackCard({ ...data, avatar: null }, { theme: 'dark', hide, langs: 5 });
      expect(Number(svg.match(/height="(\d+)"/)![1])).toBe(stackCardHeight(data, { hide, langs: 5 }));
    }
  });
});
