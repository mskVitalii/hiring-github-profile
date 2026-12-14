import { formatNumber, pluralRu } from '../i18n';
import { categoryName } from '../lib/profileText';
import { useLocale, useStrings, type Dictionary } from '../i18n/react';
import { getCategory } from '../lib/catalog';
import { skillLabel } from '../lib/markdown';
import type { FrameworkLanguageMode } from '../lib/settings';
import type { SkillCategory, TechSource } from '../lib/types';

interface Props {
  categories: SkillCategory[];
  hiddenSkills: string[];
  /** Skills that pass hidden/min-repos/excluded-repos filters */
  visibleSkills: Set<string>;
  frameworkLanguage: FrameworkLanguageMode;
  onToggle: (skillName: string) => void;
}

interface Strings {
  hint: string;
  sources: Record<TechSource, string>;
  tooltip: (repos: number, formatted: string, via: string) => string;
}

const STRINGS = {
  en: {
    hint: 'Click a skill to remove it from the README. Dimmed skills are filtered out by your settings.',
    sources: {
      manifest: 'dependencies',
      language: 'code languages',
      files: 'config files',
      compose: 'docker compose',
      topic: 'repo topics',
      description: 'repo description',
      implied: 'related tech',
    },
    tooltip: (_n, formatted, via) => `${formatted} repo(s) · detected via ${via}`,
  },
  ru: {
    hint: 'Нажмите на навык, чтобы убрать его из README. Приглушённые навыки скрыты вашими настройками.',
    sources: {
      manifest: 'зависимости',
      language: 'языки кода',
      files: 'конфигурационные файлы',
      compose: 'docker compose',
      topic: 'темы репозитория',
      description: 'описание репозитория',
      implied: 'связанные технологии',
    },
    tooltip: (n, formatted, via) =>
      `${formatted} ${pluralRu(n, ['репозиторий', 'репозитория', 'репозиториев'])} · найдено по: ${via}`,
  },
} satisfies Dictionary<Strings>;

export default function SkillsList({
  categories,
  hiddenSkills,
  visibleSkills,
  frameworkLanguage,
  onToggle,
}: Props) {
  const locale = useLocale();
  const s = useStrings(STRINGS);
  const hidden = new Set(hiddenSkills.map((s) => s.toLowerCase()));

  return (
    <div className='w-full max-w-3xl mx-auto space-y-4'>
      <p className='text-xs text-gh-text-secondary'>
        {s.hint}
      </p>
      {categories.map((category) => (
        <div key={category.id}>
          <h3 className='text-xs font-semibold text-gh-text-secondary uppercase tracking-wide mb-2'>
            {`${getCategory(category.id).emoji} ${categoryName(category.name, locale)}`}
          </h3>
          <div className='flex flex-wrap gap-1.5'>
            {category.skills.map((skill) => {
              const isHidden = hidden.has(skill.name.toLowerCase());
              const isFiltered = !isHidden && !visibleSkills.has(skill.name);
              const via = skill.sources.map((src) => s.sources[src]).join(', ');
              return (
                <button
                  key={skill.name}
                  type='button'
                  onClick={() => onToggle(skill.name)}
                  aria-pressed={!isHidden}
                  title={`${s.tooltip(skill.repos.length, formatNumber(locale, skill.repos.length), via)}\n${skill.repos.slice(0, 8).join(', ')}`}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-sm border transition-colors cursor-pointer ${
                    isHidden
                      ? 'border-dashed border-gh-border text-gh-text-secondary line-through opacity-60'
                      : isFiltered
                        ? 'border-gh-border bg-gh-bg-secondary text-gh-text-secondary opacity-60'
                        : 'border-gh-border bg-gh-bg-secondary text-gh-text hover:border-gh-accent hover:text-gh-accent'
                  }`}
                >
                  {skillLabel(skill, frameworkLanguage)}
                  <span className='text-xs text-gh-text-secondary'>
                    {formatNumber(locale, skill.repos.length)}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      ))}
    </div>
  );
}
