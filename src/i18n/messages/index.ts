import { DEFAULT_LOCALE, LOCALES, type Locale } from '../index';
import type { AppMessages, Messages } from './types';

/**
 * Server-side registry of every locale's messages. Import it only from
 * Astro pages / server code: the browser gets one locale's `app` messages as
 * island props (see ProfileView/HomeView), never this module.
 */
const modules = import.meta.glob<Messages>(['./*.ts', '!./index.ts', '!./types.ts'], {
  eager: true,
  import: 'default',
});

const MESSAGES = new Map<string, Messages>(
  Object.entries(modules).map(([path, messages]) => [path.slice(2, -3), messages]),
);

export function hasMessages(locale: Locale): boolean {
  return MESSAGES.has(locale);
}

export function getMessages(locale: Locale): Messages {
  return MESSAGES.get(locale) ?? MESSAGES.get(DEFAULT_LOCALE)!;
}

export function getAppMessages(locale: Locale): AppMessages {
  return getMessages(locale).app;
}

/** Locales whose messages file exists (all of them once translations land) */
export const TRANSLATED_LOCALES = LOCALES.filter(hasMessages);

export type { AppMessages, Messages, SiteMessages } from './types';
