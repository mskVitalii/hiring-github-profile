import { createContext, useContext, type ReactNode } from 'react';
import { DEFAULT_LOCALE, type Locale } from './index';

const LocaleContext = createContext<Locale>(DEFAULT_LOCALE);

export function LocaleProvider({ locale, children }: { locale: Locale; children: ReactNode }) {
  return <LocaleContext.Provider value={locale}>{children}</LocaleContext.Provider>;
}

export function useLocale(): Locale {
  return useContext(LocaleContext);
}

/**
 * Colocated translations: each component declares
 *   const STRINGS = { en: {...}, ru: {...} } satisfies Dictionary<...>
 * and reads `const s = useStrings(STRINGS)`. Values may be functions for
 * interpolation and plurals.
 */
export type Dictionary<T> = Record<Locale, T>;

export function useStrings<T>(dictionary: Dictionary<T>): T {
  return dictionary[useLocale()];
}
