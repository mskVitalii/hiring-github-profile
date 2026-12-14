import { formatNumber, localePath } from '../i18n';
import { useLocale, useStrings, type Dictionary } from '../i18n/react';
import { profileFacts } from '../lib/profileFacts';
import {
  displayName,
  formatDay,
  profileFaq,
  summaryParagraphs,
} from '../lib/profileText';
import type { ScanResult } from '../lib/types';

interface Strings {
  about: (name: string) => string;
  projects: string;
  faq: string;
  source: (date: string | undefined) => string;
  stars: string;
  languagePages: string;
}

const STRINGS = {
  en: {
    about: (name) => `About ${name}`,
    projects: 'Popular projects',
    faq: 'Questions and answers',
    source: (date) =>
      `Source: public GitHub repositories${date ? `, scanned on ${date}` : ''}.`,
    stars: 'stars',
    languagePages: 'Famous programmers who write',
  },
  ru: {
    about: (name) => `Кратко: ${name}`,
    projects: 'Популярные проекты',
    faq: 'Вопросы и ответы',
    source: (date) =>
      `Источник: публичные репозитории GitHub${date ? `, данные на ${date}` : ''}.`,
    stars: 'звёзд',
    languagePages: 'Известные программисты, которые пишут на',
  },
} satisfies Dictionary<Strings>;

const card = 'w-full max-w-3xl mx-auto rounded-lg border border-gh-border bg-gh-bg-secondary p-4 sm:p-5';

/** Plain-language summary of a profile: readable, quotable, crawlable */
export function ProfileSummary({
  result,
  languagePages = {},
}: {
  result: ScanResult;
  /** Language name → slug of the language pages that exist */
  languagePages?: Record<string, string>;
}) {
  const locale = useLocale();
  const s = useStrings(STRINGS);
  const facts = profileFacts(result);
  const linked = facts.languages.filter((l) => languagePages[l.name]);

  return (
    <section aria-labelledby='profile-about' className={`${card} space-y-2`}>
      <h2 id='profile-about' className='text-base font-semibold text-gh-text'>
        {s.about(displayName(facts, locale))}
      </h2>
      {summaryParagraphs(facts, locale).map((text) => (
        <p key={text} className='text-sm text-gh-text-secondary leading-relaxed'>
          {text}
        </p>
      ))}
      {linked.length > 0 && (
        <p className='text-sm text-gh-text-secondary'>
          {s.languagePages}{' '}
          {linked.map((l, i) => (
            <span key={l.name}>
              {i > 0 && ', '}
              <a
                href={localePath(locale, `/languages/${languagePages[l.name]}`)}
                className='text-gh-accent hover:underline'
              >
                {l.name}
              </a>
            </span>
          ))}
        </p>
      )}
      <p className='text-xs text-gh-text-secondary/80'>
        {s.source(formatDay(facts.scannedAt, locale))}
      </p>
    </section>
  );
}

/** Popular repositories and an FAQ (also emitted as FAQPage JSON-LD) */
export function ProfileDetails({ result }: { result: ScanResult }) {
  const locale = useLocale();
  const s = useStrings(STRINGS);
  const facts = profileFacts(result);
  const faq = profileFaq(facts, locale);

  return (
    <div className='space-y-6'>
      {facts.topRepos.length > 0 && (
        <section aria-labelledby='profile-projects' className={card}>
          <h2 id='profile-projects' className='text-base font-semibold text-gh-text mb-3'>
            {s.projects}
          </h2>
          <ul className='space-y-2'>
            {facts.topRepos.map((repo) => (
              <li key={repo.name} className='text-sm'>
                <a
                  href={repo.url}
                  target='_blank'
                  rel='noopener noreferrer'
                  className='font-medium text-gh-accent hover:underline'
                >
                  {repo.name}
                </a>
                {repo.stars > 0 && (
                  <span className='text-gh-text-secondary'>
                    {' '}
                    · ★ {formatNumber(locale, repo.stars)} {s.stars}
                  </span>
                )}
                {repo.description && (
                  <span className='block text-gh-text-secondary'>{repo.description}</span>
                )}
                {repo.techs.length > 0 && (
                  <span className='block text-xs text-gh-text-secondary/80'>
                    {repo.techs.join(' · ')}
                  </span>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}

      {faq.length > 0 && (
        <section aria-labelledby='profile-faq' className={card}>
          <h2 id='profile-faq' className='text-base font-semibold text-gh-text mb-3'>
            {s.faq}
          </h2>
          <dl className='space-y-3'>
            {faq.map((entry) => (
              <div key={entry.question}>
                <dt className='text-sm font-medium text-gh-text'>{entry.question}</dt>
                <dd className='text-sm text-gh-text-secondary mt-0.5'>{entry.answer}</dd>
              </div>
            ))}
          </dl>
        </section>
      )}
    </div>
  );
}
