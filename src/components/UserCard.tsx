import { fmt, formatNumber, plural } from '../i18n';
import { useI18n } from '../i18n/react';
import type { GitHubUser } from '../lib/types';

interface Props {
  user: GitHubUser;
  totalRepos: number;
  deepScannedRepos: number;
  mode: 'basic' | 'deep';
}

export default function UserCard({
  user,
  totalRepos,
  deepScannedRepos,
  mode,
}: Props) {
  const { locale, m } = useI18n();
  const s = m.userCard;
  const repos = plural(locale, totalRepos, s.repos);
  return (
    <div className='flex items-center gap-4 p-4 rounded-lg border border-gh-border bg-gh-bg-secondary max-w-xl mx-auto'>
      <img
        src={user.avatar_url}
        alt={fmt(s.avatarAlt, { login: user.login })}
        width={64}
        height={64}
        // Above the fold on profile pages: load it first, reserve its space
        fetchPriority='high'
        className='w-16 h-16 rounded-full border-2 border-gh-border'
      />
      <div className='flex-1 min-w-0'>
        <h1 className='text-lg font-semibold leading-tight'>
          <a
            href={user.html_url}
            target='_blank'
            rel='noopener noreferrer'
            className='text-gh-accent font-semibold text-lg hover:underline'
          >
            {user.name ?? user.login}
          </a>
        </h1>
        {user.name && (
          <p className='text-sm text-gh-text-secondary'>
            <bdi>@{user.login}</bdi>
          </p>
        )}
        {user.bio && (
          <p className='text-sm text-gh-text-secondary mt-1 truncate'>
            {user.bio}
          </p>
        )}
        <p className='text-xs text-gh-text-secondary mt-1'>
          {mode === 'deep'
            ? fmt(s.deep, { repos, deep: formatNumber(locale, deepScannedRepos) })
            : fmt(s.basic, { repos })}
        </p>
      </div>
    </div>
  );
}
