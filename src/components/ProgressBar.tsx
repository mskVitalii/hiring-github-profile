import { formatNumber } from '../i18n';
import { useLocale, type Dictionary } from '../i18n/react';
import type { ScanProgress } from '../lib/github';

interface Props {
  progress: ScanProgress;
}

const PHASES: Record<ScanProgress['phase'], { weight: number }> = {
  user: { weight: 5 },
  repos: { weight: 10 },
  languages: { weight: 30 },
  trees: { weight: 25 },
  manifests: { weight: 25 },
  analyzing: { weight: 5 },
};
const ORDER = Object.keys(PHASES) as ScanProgress['phase'][];
const TOTAL = ORDER.reduce((sum, p) => sum + PHASES[p].weight, 0);

const STRINGS = {
  en: {
    user: 'Fetching user profile…',
    repos: 'Loading repositories…',
    languages: 'Reading language breakdowns',
    trees: 'Reading file trees',
    manifests: 'Reading dependency manifests',
    analyzing: 'Analyzing skills…',
  },
  ru: {
    user: 'Загружаем профиль пользователя…',
    repos: 'Загружаем репозитории…',
    languages: 'Читаем статистику языков',
    trees: 'Читаем структуру файлов',
    manifests: 'Читаем манифесты зависимостей',
    analyzing: 'Анализируем навыки…',
  },
} satisfies Dictionary<Record<ScanProgress['phase'], string>>;

export default function ProgressBar({ progress }: Props) {
  const locale = useLocale();
  const index = ORDER.indexOf(progress.phase);
  const before = ORDER.slice(0, index).reduce((s, p) => s + PHASES[p].weight, 0);
  const within =
    progress.current && progress.total ? progress.current / progress.total : 0;
  const percentage = Math.round(
    ((before + PHASES[progress.phase].weight * within) / TOTAL) * 100,
  );

  let label = STRINGS[locale][progress.phase];
  if (progress.current && progress.total) {
    label += ` (${formatNumber(locale, progress.current)}/${formatNumber(locale, progress.total)})`;
  }

  return (
    <div className='w-full max-w-xl mx-auto mt-6'>
      <div className='flex justify-between text-sm text-gh-text-secondary mb-1'>
        <span>{label}</span>
        <span>{percentage}%</span>
      </div>
      <div
        className='w-full bg-gh-bg-secondary rounded-full h-2 overflow-hidden border border-gh-border'
        role='progressbar'
        aria-valuenow={percentage}
        aria-valuemin={0}
        aria-valuemax={100}
      >
        <div
          className='h-full bg-gh-accent rounded-full transition-all duration-300'
          style={{ width: `${percentage}%` }}
        />
      </div>
    </div>
  );
}
