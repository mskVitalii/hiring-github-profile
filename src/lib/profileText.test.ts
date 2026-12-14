import { describe, expect, it } from 'vitest';
import { aggregateSkills, buildRepoInfo } from './detect';
import { profileFacts } from './profileFacts';
import { profileMarkdown } from './profileMarkdown';
import type { Locale } from '../i18n';
import { getAppMessages } from '../i18n/messages';
import { profileFaq, summaryParagraphs } from './profileText';
import type { GitHubRepo, ScanResult } from './types';

function repo(name: string, stars: number, language: string): GitHubRepo {
  return {
    name,
    html_url: `https://github.com/torvalds/${name}`,
    homepage: null,
    description: `${name} description`,
    language,
    topics: [],
    stargazers_count: stars,
    updated_at: '2026-11-20T00:00:00Z',
    pushed_at: '2026-11-20T00:00:00Z',
    fork: false,
    archived: false,
    size: 10,
  };
}

const repos = [
  buildRepoInfo(repo('linux', 200000, 'C'), { languages: { C: 9000, Assembly: 500 } }, true),
  buildRepoInfo(repo('subsurface', 2500, 'C++'), { languages: { 'C++': 4000 } }, true),
];
const result: ScanResult = {
  user: {
    login: 'torvalds',
    name: 'Linus Torvalds',
    bio: null,
    avatar_url: 'https://avatars.githubusercontent.com/u/1024025',
    public_repos: 2,
    html_url: 'https://github.com/torvalds',
  },
  repos,
  categories: aggregateSkills(repos),
  totalRepos: 2,
  deepScannedRepos: 2,
  mode: 'deep',
  warnings: [],
  scannedAt: '2026-12-14T03:00:00Z',
};
const facts = profileFacts(result);
const i18n = (locale: Locale) => ({ locale, m: getAppMessages(locale) });

describe('profile texts', () => {
  it('summarizes in English with names, numbers and languages', () => {
    const text = summaryParagraphs(facts, i18n('en')).join(' ');
    expect(text).toContain('Linus Torvalds (@torvalds on GitHub) — Creator of Linux and Git.');
    expect(text).toContain('2 public repositories');
    expect(text).toContain('202,500 stars');
    expect(text).toMatch(/main programming languages on GitHub are C \(\d+% of code\)/);
  });

  it('summarizes in Russian with correct plurals and gallery tagline', () => {
    const text = summaryParagraphs(facts, i18n('ru')).join(' ');
    expect(text).toContain('— создатель Linux и Git.');
    expect(text).toContain('2 публичных репозитория');
    expect(text).toMatch(/202\s500 звёзд/);
  });

  it('answers the questions people ask', () => {
    const questions = profileFaq(facts, i18n('en')).map((q) => q.question);
    expect(questions).toContain('Who is Linus Torvalds?');
    expect(questions).toContain('What programming languages does Linus Torvalds use?');
    expect(profileFaq(facts, i18n('ru')).map((q) => q.question)).toContain('Кто такой Linus Torvalds?');
  });

  it('keeps product names capitalized mid-sentence, lowercases translated words', () => {
    const karpathy = profileFacts({
      ...result,
      user: { ...result.user, login: 'soumith', name: 'Soumith Chintala' },
    });
    // "Соавтор PyTorch" → "соавтор PyTorch"; "nanoGPT, llm.c"-style taglines stay
    expect(summaryParagraphs(karpathy, i18n('ru'))[0]).toContain('— соавтор PyTorch.');
  });

  it('writes the FAQ in every language without unfilled placeholders', () => {
    for (const locale of ['en', 'ru', 'de', 'ja', 'ar'] as Locale[]) {
      const text = [...summaryParagraphs(facts, i18n(locale)), ...profileFaq(facts, i18n(locale)).flatMap((q) => [q.question, q.answer])].join(' ');
      expect(text, locale).not.toMatch(/[{}]|\.\./);
      expect(text, locale).toContain('@torvalds');
    }
  });

  it('renders a citable Markdown page', () => {
    const md = profileMarkdown(facts, 'en', new URL('https://example.test'));
    expect(md).toMatch(/^# Linus Torvalds\n/);
    expect(md).toContain('[linux](https://github.com/torvalds/linux)');
    expect(md).toContain('Compiled by');
    expect(md).toContain('https://example.test/torvalds');
  });
});
