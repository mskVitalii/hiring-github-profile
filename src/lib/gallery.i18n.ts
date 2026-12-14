import type { AppMessages } from '../i18n/messages/types';
import { GALLERY, type GalleryGroup, type GalleryProfile } from './gallery';

/**
 * The gallery in the page's language. Texts live in the locale's messages
 * (gallery.groups / names / taglines); anything missing falls back to the
 * English in gallery.ts.
 */
type GalleryMessages = AppMessages['gallery'];

export function localizeProfile(profile: GalleryProfile, m: GalleryMessages): GalleryProfile {
  return {
    ...profile,
    name: m.names[profile.login] ?? profile.name,
    tagline: m.taglines[profile.login] ?? profile.tagline,
  };
}

export function localizedGallery(m: GalleryMessages): GalleryGroup[] {
  return GALLERY.map((group) => ({
    ...group,
    title: m.groups[group.title] ?? group.title,
    profiles: group.profiles.map((p) => localizeProfile(p, m)),
  }));
}

/** The gallery group a profile belongs to (English title), for grouping on list pages */
export function galleryGroupOf(login: string): string | undefined {
  const key = login.toLowerCase();
  return GALLERY.find((g) => g.profiles.some((p) => p.login.toLowerCase() === key))?.title;
}
