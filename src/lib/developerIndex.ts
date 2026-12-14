import type { Locale } from '../i18n';
import { getAppMessages } from '../i18n/messages';
import { galleryAvatar, type GalleryProfile } from './gallery';
import { localizedGallery } from './gallery.i18n';
import { languagePages, type LanguagePage } from './languageIndex';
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
export function byLanguage(
  groups: DeveloperGroup[],
): { language: string; slug: string; developers: DeveloperEntry[] }[] {
  return languagePages(groups).map((page) => ({
    language: page.name,
    slug: page.slug,
    developers: page.developers.map((d) => d.entry),
  }));
}

/** Language pages from the build-time sweep (empty without it: no pages are emitted) */
export async function loadLanguagePages(locale: Locale): Promise<LanguagePage[]> {
  return languagePages(await developerGroups(locale));
}
