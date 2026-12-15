// @vitest-environment happy-dom
import { act } from 'react';
import { hydrateRoot } from 'react-dom/client';
import { renderToReadableStream, renderToString } from 'react-dom/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { aggregateSkills, buildRepoInfo } from '../lib/detect';
import type { GitHubRepo, ScanResult } from '../lib/types';
import type { Locale } from '../i18n';
import { getAppMessages } from '../i18n/messages';
import App, { preloadResultViews } from './App';

const en = { locale: 'en' as const, messages: getAppMessages('en') };

function repo(name: string, language: string, topics: string[]): GitHubRepo {
  return {
    name,
    html_url: `https://github.com/octo/${name}`,
    homepage: null,
    description: `${name} description`,
    language,
    topics,
    stargazers_count: 3,
    updated_at: '2026-01-01T00:00:00Z',
    pushed_at: '2026-01-01T00:00:00Z',
    fork: false,
    archived: false,
    size: 10,
  };
}

function fixture(): ScanResult {
  const repos = [
    buildRepoInfo(repo('web-app', 'TypeScript', ['react']), { languages: { TypeScript: 900 } }, true),
    buildRepoInfo(repo('api-server', 'Go', ['docker']), { languages: { Go: 500 } }, true),
  ];
  return {
    user: {
      login: 'octo',
      name: 'Octo Cat',
      bio: null,
      avatar_url: 'https://avatars.githubusercontent.com/u/1',
      public_repos: 2,
      html_url: 'https://github.com/octo',
    },
    repos,
    categories: aggregateSkills(repos),
    totalRepos: 2,
    deepScannedRepos: 2,
    mode: 'deep',
    warnings: [],
  };
}

describe('server-rendered profile page', () => {
  beforeEach(() => {
    // No network in tests: the OAuth session check fails quietly
    vi.stubGlobal('fetch', vi.fn(() => Promise.reject(new Error('offline'))));
    window.history.replaceState({}, '', '/octo');
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    localStorage.clear();
    document.body.innerHTML = '';
  });

  it('renders the result inline, not a Suspense fallback', async () => {
    await preloadResultViews();
    const html = renderToString(<App {...en} initialResult={fixture()} />);

    expect(html).not.toContain('Loading results');
    expect(html).toContain('Octo Cat');
    expect(html).toContain('web-app');
    expect(html).toContain('TypeScript');
  });

  it('streams a large result in the shell, not as an outlined Suspense boundary', async () => {
    // Astro streams islands; React 19 outlines big boundaries (fallback first,
    // content swapped in by script) even when nothing suspends
    await preloadResultViews();
    const base = fixture();
    const repos = Array.from({ length: 60 }, (_, i) =>
      buildRepoInfo(repo(`project-${i}`, i % 2 ? 'Go' : 'TypeScript', ['react', 'docker']), { languages: { Go: 500 } }, true),
    );
    const result = { ...base, repos, categories: aggregateSkills(repos), totalRepos: 60 };
    const stream = await renderToReadableStream(<App {...en} initialResult={result} />);
    const html = await new Response(stream).text();

    expect(html.length).toBeGreaterThan(50_000);
    expect(html).not.toContain('Loading results');
    expect(html).not.toContain('<!--$?-->');
  });

  it('hydrates without a mismatch when the visitor has saved settings', async () => {
    await preloadResultViews();
    const result = fixture();
    const html = renderToString(<App {...en} initialResult={result} />);

    // A returning visitor: settings differ from the server defaults
    localStorage.setItem(
      'hgp_settings_v2',
      JSON.stringify({ showBadges: false, groupBy: 'skill', layout: 'table' }),
    );
    localStorage.setItem(
      'hgp_profile_v2_octo',
      JSON.stringify({ hiddenSkills: ['Go'], customSkills: [], excludedRepos: [] }),
    );

    const container = document.createElement('div');
    container.innerHTML = html;
    document.body.appendChild(container);
    const serverHeading = container.querySelector('h1');

    const errors: unknown[] = [];
    await act(async () => {
      hydrateRoot(container, <App {...en} initialResult={result} />, {
        onRecoverableError: (error) => errors.push(error),
      });
    });

    expect(errors).toEqual([]);
    // The SSR DOM was adopted, not thrown away and re-created
    expect(container.querySelector('h1')).toBe(serverHeading);
    // Saved settings still applied after hydration
    expect(JSON.parse(localStorage.getItem('hgp_settings_v2')!).layout).toBe('table');
  });

  // Strings depend only on the locale, dates are UTC, numbers use pinned
  // numbering systems: the server HTML must hydrate as-is in every language
  it.each<Locale>(['ru', 'de', 'ja', 'zh-CN', 'ar', 'fa', 'hi', 'bn'])(
    'renders and hydrates the %s page without a mismatch',
    async (locale) => {
      await preloadResultViews();
      const messages = getAppMessages(locale);
      const result = { ...fixture(), scannedAt: '2026-12-14T03:00:00Z' };
      window.history.replaceState({}, '', `/${locale.toLowerCase()}/octo`);
      const html = renderToString(<App locale={locale} messages={messages} initialResult={result} />);
      expect(html).toContain(messages.about.projects);
      expect(html).toContain(messages.app.language);

      const container = document.createElement('div');
      container.innerHTML = html;
      document.body.appendChild(container);
      const errors: unknown[] = [];
      await act(async () => {
        hydrateRoot(container, <App locale={locale} messages={messages} initialResult={result} />, {
          onRecoverableError: (error) => errors.push(error),
        });
      });
      expect(errors).toEqual([]);
    },
  );
});
