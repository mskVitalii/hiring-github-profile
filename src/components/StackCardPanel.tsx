import { useState } from 'react';
import { fmt, localePath } from '../i18n';
import { useI18n } from '../i18n/react';
import { trackAnalyticsEvent } from '../lib/analytics';
import { cardHtml, cardMarkdown, type CardTheme } from '../lib/stackCard';

interface Props {
  login: string;
  /** ?hide= for the card: skills hidden in the editor */
  query?: Record<string, string>;
  /** Expected card height, reserved before the image loads */
  height?: number;
}

type Format = 'markdown' | 'html';

const THEMES: CardTheme[] = ['dark', 'light', 'auto'];

/** Preview of /card/<login>.svg and copy-ready snippets */
export default function StackCardPanel({ login, query, height }: Props) {
  const { locale, m } = useI18n();
  const s = m.stackCard;
  const [format, setFormat] = useState<Format>('markdown');
  const [theme, setTheme] = useState<CardTheme>('dark');
  const [copied, setCopied] = useState(false);

  const themeQuery = theme === 'dark' ? query : { ...query, theme };
  const snippet = format === 'markdown' ? cardMarkdown(login, themeQuery) : cardHtml(login, query);
  const previewQuery = new URLSearchParams(themeQuery).toString();
  // Same origin: the preview works on preview deployments and in dev too
  const previewSrc = `/card/${encodeURIComponent(login)}.svg${previewQuery ? `?${previewQuery}` : ''}`;

  const copy = async () => {
    await navigator.clipboard.writeText(snippet);
    trackAnalyticsEvent('stack_card_copied', { format, theme });
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const tabClass = (active: boolean) =>
    `px-2 py-1 rounded text-xs font-medium cursor-pointer ${
      active ? 'bg-gh-bg text-gh-text border border-gh-border' : 'text-gh-text-secondary hover:text-gh-text'
    }`;

  return (
    <section className='border border-gh-border rounded-lg bg-gh-bg-secondary px-4 py-4 space-y-3'>
      <div>
        <h3 className='text-sm font-semibold text-gh-text'>{s.heading}</h3>
        <p className='mt-1 text-xs text-gh-text-secondary'>{s.intro}</p>
      </div>

      <a href={localePath(locale, `/${login}`)} className='block w-full max-w-[495px]'>
        <img
          src={previewSrc}
          alt={fmt(s.previewAlt, { login })}
          width={495}
          height={height}
          loading='lazy'
          className='w-full h-auto'
        />
      </a>

      <div className='flex flex-wrap items-center justify-between gap-2'>
        <div className='flex gap-1' role='tablist'>
          <button
            type='button'
            role='tab'
            aria-selected={format === 'markdown'}
            onClick={() => setFormat('markdown')}
            className={tabClass(format === 'markdown')}
          >
            Markdown
          </button>
          <button
            type='button'
            role='tab'
            aria-selected={format === 'html'}
            onClick={() => setFormat('html')}
            className={tabClass(format === 'html')}
          >
            HTML
          </button>
        </div>
        {format === 'markdown' && (
          <label className='inline-flex items-center gap-2 text-xs text-gh-text-secondary'>
            {s.theme}
            <select
              value={theme}
              onChange={(e) => setTheme(e.target.value as CardTheme)}
              className='h-7 rounded border border-gh-border bg-gh-bg px-2 text-xs text-gh-text gh-select'
            >
              {THEMES.map((t) => (
                <option key={t} value={t}>
                  {s.themes[t]}
                </option>
              ))}
            </select>
          </label>
        )}
      </div>

      <div className='relative'>
        <pre dir='ltr' className='p-3 pe-24 rounded border border-gh-border bg-gh-bg text-xs text-gh-text font-mono whitespace-pre-wrap break-all'>
          {snippet}
        </pre>
        <button
          type='button'
          onClick={copy}
          className='absolute top-2 end-2 px-2 py-1 rounded text-xs font-medium bg-gh-green text-white hover:opacity-90 cursor-pointer'
        >
          {copied ? s.copied : s.copy}
        </button>
      </div>
      {format === 'html' && <p className='text-xs text-gh-text-secondary'>{s.htmlHint}</p>}
    </section>
  );
}
