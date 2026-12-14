import { formatNumber, pluralRu } from '../i18n';
import { useLocale, useStrings, type Dictionary } from '../i18n/react';
import type { GitHubUser } from '../lib/types';

type Format = (n: number) => string;

interface Strings {
  avatarAlt: (login: string) => string;
  deep: (total: number, deep: number, f: Format) => string;
  basic: (total: number, f: Format) => string;
}

const reposRu = (n: number, f: Format) =>
  `${f(n)} ${pluralRu(n, ['репозиторий', 'репозитория', 'репозиториев'])}`;

const STRINGS = {
  en: {
    avatarAlt: (login) => `${login}'s avatar`,
    deep: (total, deep, f) =>
      `${f(total)} repositories · ${f(deep)} analysed in depth`,
    basic: (total, f) =>
      `${f(total)} repositories · quick scan (add a token for file-level detection)`,
  },
  ru: {
    avatarAlt: (login) => `Аватар ${login}`,
    deep: (total, deep, f) =>
      `${reposRu(total, f)} · подробно проанализировано: ${f(deep)}`,
    basic: (total, f) =>
      `${reposRu(total, f)} · быстрое сканирование (добавьте токен, чтобы анализировать файлы)`,
  },
} satisfies Dictionary<Strings>;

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
  const locale = useLocale();
  const s = useStrings(STRINGS);
  const f = (n: number) => formatNumber(locale, n);
  return (
    <div className='flex items-center gap-4 p-4 rounded-lg border border-gh-border bg-gh-bg-secondary max-w-xl mx-auto'>
      <img
        src={user.avatar_url}
        alt={s.avatarAlt(user.login)}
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
          <p className='text-sm text-gh-text-secondary'>@{user.login}</p>
        )}
        {user.bio && (
          <p className='text-sm text-gh-text-secondary mt-1 truncate'>
            {user.bio}
          </p>
        )}
        <p className='text-xs text-gh-text-secondary mt-1'>
          {mode === 'deep'
            ? s.deep(totalRepos, deepScannedRepos, f)
            : s.basic(totalRepos, f)}
        </p>
      </div>
    </div>
  );
}
