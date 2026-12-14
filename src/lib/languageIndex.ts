import type { DeveloperEntry, DeveloperGroup } from './developerIndex';
import { languageSlug } from './languageSlug';
import type { RepoFact } from './profileFacts';

/**
 * "Which famous programmers write Rust?": one entry per language that enough
 * gallery developers have among their main languages. Pure, built from
 * developerGroups(): powers /languages, /languages/<slug>, their Markdown,
 * llms.txt and the by-language section of /developers.
 */

/** A language gets a page when at least this many developers write it */
export const MIN_DEVELOPERS_PER_LANGUAGE = 2;
/** "Writes X" = X is among the developer's top N languages by GitHub data */
export const TOP_LANGUAGES_PER_DEVELOPER = 3;
const MAX_RELATED = 8;

export interface LanguageDeveloper {
  entry: DeveloperEntry;
  /** Position of the language among the developer's languages, 0-based */
  rank: number;
  /** Share of the developer's code, 0–100 (deep scans only) */
  share?: number;
  /** Repos where the language was detected */
  repos: number;
  /** Most-starred repos written in this language */
  topRepos: RepoFact[];
}

export interface LanguagePage {
  name: string;
  slug: string;
  developers: LanguageDeveloper[];
  /** Other languages these developers write, most common first (only ones with a page) */
  related: { name: string; slug: string; developers: number }[];
  /** Latest scan among the listed developers */
  scannedAt?: string;
}

/**
 * Ranked by the language's share of the developer's code; basic scans (no
 * share) by its position among their languages, then by repo count.
 */
function compareDevelopers(a: LanguageDeveloper, b: LanguageDeveloper): number {
  return (
    (b.share ?? -1) - (a.share ?? -1) ||
    a.rank - b.rank ||
    b.repos - a.repos ||
    a.entry.profile.name.localeCompare(b.entry.profile.name)
  );
}

export function languagePages(groups: DeveloperGroup[]): LanguagePage[] {
  const index = new Map<string, LanguageDeveloper[]>();
  const all = groups.flatMap((g) => g.developers);
  for (const entry of all) {
    entry.facts?.languages.slice(0, TOP_LANGUAGES_PER_DEVELOPER).forEach((lang, rank) => {
      const list = index.get(lang.name) ?? [];
      list.push({
        entry,
        rank,
        share: lang.share,
        repos: lang.repos,
        topRepos: entry.facts!.languageRepos?.[lang.name] ?? [],
      });
      index.set(lang.name, list);
    });
  }

  const kept = [...index.entries()].filter(([, list]) => list.length >= MIN_DEVELOPERS_PER_LANGUAGE);
  const names = new Set(kept.map(([name]) => name));

  return kept
    .sort((a, b) => b[1].length - a[1].length || a[0].localeCompare(b[0]))
    .map(([name, list]) => {
      const developers = [...list].sort(compareDevelopers);
      const related = new Map<string, number>();
      for (const d of developers) {
        for (const other of d.entry.facts!.languages.slice(0, TOP_LANGUAGES_PER_DEVELOPER)) {
          if (other.name !== name && names.has(other.name)) {
            related.set(other.name, (related.get(other.name) ?? 0) + 1);
          }
        }
      }
      return {
        name,
        slug: languageSlug(name),
        developers,
        related: [...related.entries()]
          .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
          .slice(0, MAX_RELATED)
          .map(([other, count]) => ({ name: other, slug: languageSlug(other), developers: count })),
        scannedAt: developers
          .map((d) => d.entry.facts?.scannedAt)
          .filter((d): d is string => Boolean(d))
          .sort()
          .at(-1),
      };
    });
}

/** Language name → slug, for languages that have a page */
export function languagePageSlugs(pages: LanguagePage[]): Record<string, string> {
  return Object.fromEntries(pages.map((p) => [p.name, p.slug]));
}
