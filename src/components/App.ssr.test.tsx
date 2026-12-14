// @vitest-environment happy-dom
import { act } from 'react';
import { hydrateRoot } from 'react-dom/client';
import { renderToString } from 'react-dom/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { aggregateSkills, buildRepoInfo } from '../lib/detect';
import type { GitHubRepo, ScanResult } from '../lib/types';
import App, { preloadResultViews } from './App';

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
    const html = renderToString(<App initialResult={fixture()} />);

    expect(html).not.toContain('Loading results');
    expect(html).toContain('Octo Cat');
    expect(html).toContain('web-app');
    expect(html).toContain('TypeScript');
  });

  it('hydrates without a mismatch when the visitor has saved settings', async () => {
    await preloadResultViews();
    const result = fixture();
    const html = renderToString(<App initialResult={result} />);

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
      hydrateRoot(container, <App initialResult={result} />, {
        onRecoverableError: (error) => errors.push(error),
      });
    });

    expect(errors).toEqual([]);
    // The SSR DOM was adopted, not thrown away and re-created
    expect(container.querySelector('h1')).toBe(serverHeading);
    // Saved settings still applied after hydration
    expect(JSON.parse(localStorage.getItem('hgp_settings_v2')!).layout).toBe('table');
  });
});
