import { CATEGORIES, type CategoryId } from './catalog';
import { findGalleryProfile } from './gallery';
import type { RepoInfo, ScanResult } from './types';

/**
 * Plain facts about a developer derived from a scan: the shared source for the
 * profile summary, FAQ, /developers, llms.txt and the Markdown profile pages.
 * Everything here is reproducible from public GitHub data.
 */
export interface LanguageFact {
  name: string;
  repos: number;
  /** Share of code bytes across scanned repos, 0–100 (deep scans only) */
  share?: number;
}

export interface RepoFact {
  name: string;
  url: string;
  description: string | null;
  stars: number;
  homepage: string | null;
  archived: boolean;
  updatedAt: string;
  techs: string[];
}

export interface ProfileFacts {
  login: string;
  name: string;
  bio: string | null;
  avatarUrl: string;
  githubUrl: string;
  /** Curated "known for" line from the gallery, English */
  knownFor?: string;
  totalRepos: number;
  totalStars: number;
  languages: LanguageFact[];
  /** Non-language skills per category, strongest first */
  stack: { category: CategoryId; categoryName: string; skills: string[] }[];
  topRepos: RepoFact[];
  /** Most-starred repos written in each of the main languages (see LANGUAGE_REPOS) */
  languageRepos: Record<string, RepoFact[]>;
  lastActive?: string;
  scannedAt?: string;
  mode: 'basic' | 'deep';
}

const TOP_REPOS = 6;
/** Repos listed per language, for the main languages only */
const LANGUAGE_REPOS = 3;
const LANGUAGE_REPOS_FOR = 5;
/** A secondary language "writes" a repo when it holds this much of its code */
const REPO_LANGUAGE_MIN_SHARE = 0.25;

/** Whether a repo is written in a language: GitHub's primary language, or a large share of its code */
export function repoWrittenIn(repo: RepoInfo, language: string): boolean {
  if (repo.primaryLanguage === language) return true;
  const langs = repo.techs.filter((t) => t.category === 'languages' && t.bytes);
  const total = langs.reduce((sum, t) => sum + (t.bytes ?? 0), 0);
  const bytes = langs.find((t) => t.name === language)?.bytes ?? 0;
  return total > 0 && bytes / total >= REPO_LANGUAGE_MIN_SHARE;
}

function repoFact(repo: RepoInfo): RepoFact {
  return {
    name: repo.name,
    url: repo.url,
    description: repo.description,
    stars: repo.stars,
    homepage: repo.homepage,
    archived: repo.archived,
    updatedAt: repo.updatedAt,
    techs: repo.techs.slice(0, 5).map((t) => t.name),
  };
}

export function profileFacts(result: ScanResult): ProfileFacts {
  const { user } = result;
  const languages = result.categories.find((c) => c.id === 'languages')?.skills ?? [];
  const totalBytes = languages.reduce((sum, s) => sum + s.bytes, 0);

  const byStars = [...result.repos].sort((a, b) => b.stars - a.stars);
  const lastActive = result.repos
    .map((r) => r.updatedAt)
    .filter(Boolean)
    .sort()
    .at(-1);

  return {
    login: user.login,
    name: user.name?.trim() || user.login,
    bio: user.bio?.trim() || null,
    avatarUrl: user.avatar_url,
    githubUrl: user.html_url,
    knownFor: findGalleryProfile(user.login)?.tagline,
    totalRepos: result.totalRepos,
    totalStars: result.repos.reduce((sum, r) => sum + r.stars, 0),
    languages: languages.slice(0, 8).map((s) => ({
      name: s.name,
      repos: s.repos.length,
      ...(totalBytes > 0 && s.bytes > 0
        ? { share: Math.max(1, Math.round((s.bytes / totalBytes) * 100)) }
        : {}),
    })),
    stack: result.categories
      .filter((c) => c.id !== 'languages' && c.skills.length)
      .map((c) => ({
        category: c.id,
        categoryName: CATEGORIES.find((d) => d.id === c.id)?.name ?? c.name,
        skills: c.skills.slice(0, 8).map((s) => s.name),
      })),
    topRepos: byStars.slice(0, TOP_REPOS).map(repoFact),
    languageRepos: Object.fromEntries(
      languages.slice(0, LANGUAGE_REPOS_FOR).map((s) => [
        s.name,
        byStars
          .filter((r) => repoWrittenIn(r, s.name))
          .slice(0, LANGUAGE_REPOS)
          .map(repoFact),
      ]),
    ),
    lastActive,
    scannedAt: result.scannedAt,
    mode: result.mode,
  };
}
