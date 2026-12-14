import type { Locale } from '../i18n';
import { getAppMessages } from '../i18n/messages';
import { galleryAvatar, type GalleryProfile } from './gallery';
import { localizedGallery } from './gallery.i18n';
import { profileFacts, type ProfileFacts } from './profileFacts';
import { scanGalleryForPrerender } from './prerenderGallery';

export interface DeveloperEntry {
  profile: GalleryProfile;
  avatar: string;
  /** Present when the profile was scanned at build time */
  facts?: ProfileFacts;
}

export interface DeveloperGroup {
  title: string;
  developers: DeveloperEntry[];
}

/** The gallery with build-time facts, grouped as on the home page */
export async function developerGroups(locale: Locale): Promise<DeveloperGroup[]> {
  const scans = await scanGalleryForPrerender();
  const facts = new Map(scans.map((s) => [s.user.login.toLowerCase(), profileFacts(s)]));
  return localizedGallery(getAppMessages(locale).gallery).map((group) => ({
    title: group.title,
    developers: group.profiles.map((profile) => ({
      profile,
      avatar: galleryAvatar(profile.login, 64),
      facts: facts.get(profile.login.toLowerCase()),
    })),
  }));
}

/**
 * "Which famous developers write Rust?": languages among each developer's top
 * three, with the developers sorted by that language's share of their code.
 */
export function byLanguage(groups: DeveloperGroup[]): { language: string; developers: DeveloperEntry[] }[] {
  const index = new Map<string, { entry: DeveloperEntry; rank: number }[]>();
  for (const entry of groups.flatMap((g) => g.developers)) {
    entry.facts?.languages.slice(0, 3).forEach((lang, rank) => {
      const list = index.get(lang.name) ?? [];
      list.push({ entry, rank: rank * 1000 - (lang.share ?? 0) });
      index.set(lang.name, list);
    });
  }
  return [...index.entries()]
    .filter(([, list]) => list.length >= 2)
    .sort((a, b) => b[1].length - a[1].length || a[0].localeCompare(b[0]))
    .map(([language, list]) => ({
      language,
      developers: list.sort((a, b) => a.rank - b.rank).map((x) => x.entry),
    }));
}
