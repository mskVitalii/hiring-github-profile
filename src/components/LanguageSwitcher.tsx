import { LOCALE_INFO, LOCALES, localePath } from '../i18n';
import { useI18n } from '../i18n/react';

// By language code: deterministic on the server and in every browser
const OPTIONS = [...LOCALES].sort((a, b) => (a < b ? -1 : 1));

/** Footer select: the same page in another language (native names) */
export default function LanguageSwitcher({ path }: { path: string }) {
  const { locale, m } = useI18n();

  return (
    <p className='flex items-center justify-center gap-2'>
      <label htmlFor='language-switcher' className='text-gh-text-secondary'>
        <span aria-hidden='true'>🌐 </span>
        {m.app.language}
      </label>
      <select
        id='language-switcher'
        value={locale}
        onChange={(e) => {
          const next = e.target.value as typeof locale;
          window.location.assign(`${localePath(next, path)}${window.location.search}`);
        }}
        className='gh-select rounded-md border border-gh-border bg-gh-bg-secondary px-2 py-1 text-sm text-gh-text focus:outline-none focus:ring-2 focus:ring-gh-accent/70'
      >
        {OPTIONS.map((l) => (
          <option key={l} value={l} lang={LOCALE_INFO[l].hreflang}>
            {LOCALE_INFO[l].name}
          </option>
        ))}
      </select>
    </p>
  );
}
