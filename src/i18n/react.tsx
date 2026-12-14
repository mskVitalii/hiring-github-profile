import { createContext, Fragment, useContext, type ReactNode } from 'react';
import { DEFAULT_LOCALE, type Locale } from './index';
import type { AppMessages } from './messages/types';

export interface I18n {
  locale: Locale;
  m: AppMessages;
}

const I18nContext = createContext<I18n | null>(null);

/**
 * The page's locale and its messages. The Astro page loads them on the
 * server and passes them to the island as props, so the browser only ever
 * receives one locale.
 */
export function LocaleProvider({
  locale,
  messages,
  children,
}: {
  locale: Locale;
  messages: AppMessages;
  children: ReactNode;
}) {
  return <I18nContext.Provider value={{ locale, m: messages }}>{children}</I18nContext.Provider>;
}

export function useI18n(): I18n {
  const value = useContext(I18nContext);
  if (!value) throw new Error('useI18n() outside <LocaleProvider>');
  return value;
}

export function useLocale(): Locale {
  return useContext(I18nContext)?.locale ?? DEFAULT_LOCALE;
}

/** Messages of one section: const s = useMessages('search') */
export function useMessages<K extends keyof AppMessages>(section: K): AppMessages[K] {
  return useI18n().m[section];
}

/** A message with <b>…</b> markup → nodes with <strong> */
export function rich(text: string): ReactNode {
  return text.split(/<b>(.*?)<\/b>/g).map((part, i) =>
    i % 2 ? <strong key={i}>{part}</strong> : <Fragment key={i}>{part}</Fragment>,
  );
}
