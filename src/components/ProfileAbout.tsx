import { fmt, localePath, plural } from '../i18n';
import { useI18n } from '../i18n/react';
import { profileFacts } from '../lib/profileFacts';
import {
  displayName,
  formatDay,
  profileFaq,
  summaryParagraphs,
} from '../lib/profileText';
import type { ScanResult } from '../lib/types';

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
  const i18n = useI18n();
  const s = i18n.m.about;
  const facts = profileFacts(result);
  const linked = facts.languages.filter((l) => languagePages[l.name]);
  const date = formatDay(facts.scannedAt, i18n.locale);

  return (
    <section aria-labelledby='profile-about' className={`${card} space-y-2`}>
      <h2 id='profile-about' className='text-base font-semibold text-gh-text'>
        {fmt(s.about, { name: displayName(facts, i18n) })}
      </h2>
      {summaryParagraphs(facts, i18n).map((text) => (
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
                href={localePath(i18n.locale, `/languages/${languagePages[l.name]}`)}
                className='text-gh-accent hover:underline'
              >
                {l.name}
              </a>
            </span>
          ))}
        </p>
      )}
      <p className='text-xs text-gh-text-secondary/80'>
        {date ? fmt(s.sourceDate, { date }) : s.source}
      </p>
    </section>
  );
}

/** Popular repositories and an FAQ (also emitted as FAQPage JSON-LD) */
export function ProfileDetails({ result }: { result: ScanResult }) {
  const i18n = useI18n();
  const s = i18n.m.about;
  const facts = profileFacts(result);
  const faq = profileFaq(facts, i18n);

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
                    · ★ {plural(i18n.locale, repo.stars, s.stars)}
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
