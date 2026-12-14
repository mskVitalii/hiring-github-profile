import { useState, type FormEvent, type ReactNode } from 'react';
import { categoryName } from '../lib/profileText';
import { useLocale, useStrings, type Dictionary } from '../i18n/react';
import { CATALOG, CATEGORIES, findTech, type CategoryId } from '../lib/catalog';
import {
  DEFAULT_SETTINGS,
  type CustomSkill,
  type MarkdownSettings,
} from '../lib/settings';

interface Props {
  settings: MarkdownSettings;
  onChange: (next: MarkdownSettings) => void;
  customSkills: CustomSkill[];
  onCustomSkillsChange: (next: CustomSkill[]) => void;
}

const STRINGS = {
  en: {
    heading: 'Customize README',
    reset: 'Reset',
    header: 'Header',
    title: 'Title',
    noTitle: 'No title',
    showIntro: 'Name & bio',
    showCard: 'Stack card image',
    showFooter: 'Footer credit',
    badges: 'Skill badges',
    show: 'Show',
    style: 'Style',
    badgeStyles: {
      'flat-square': 'Flat square',
      flat: 'Flat',
      'for-the-badge': 'For the badge',
      plastic: 'Plastic',
    },
    languageSuffix: 'Language suffix',
    frameworkLanguages: {
      auto: 'Auto — React (TS)',
      always: 'Always — Django (Python)',
      never: 'Never',
    },
    minRepos: 'Min repos',
    projects: 'Projects',
    group: 'Group',
    groupBy: {
      project: 'Each project once',
      skill: 'Under each skill',
      none: 'Hide projects',
    },
    layout: 'Layout',
    layouts: { list: 'List', table: 'Table' },
    sort: 'Sort',
    sorts: {
      composite: 'Demo → Stars → Date',
      stars: 'Stars',
      updated: 'Last push',
    },
    limit: 'Limit',
    all: 'All',
    projectDetails: 'Project details',
    showStack: 'Stack',
    showDescription: 'Description',
    showStars: 'Stars',
    showDemo: 'Demo link',
    showTopics: 'Topics',
    showArchivedBadge: 'Archived badge',
    skipArchived: 'Skip archived repos',
    addSkill: 'Add a skill',
    skillPlaceholder: 'e.g. Kafka, Figma',
    skillName: 'Skill name',
    skillCategory: 'Skill category',
    autoCategory: 'Auto category',
    add: 'Add',
    remove: (name: string) => `Remove ${name}`,
  },
  ru: {
    heading: 'Настройка README',
    reset: 'Сбросить',
    header: 'Шапка',
    title: 'Заголовок',
    noTitle: 'Без заголовка',
    showIntro: 'Имя и био',
    showCard: 'Картинка-карточка стека',
    showFooter: 'Ссылка на сервис в подвале',
    badges: 'Бейджи навыков',
    show: 'Показывать',
    style: 'Стиль',
    badgeStyles: {
      'flat-square': 'Flat square',
      flat: 'Flat',
      'for-the-badge': 'For the badge',
      plastic: 'Plastic',
    },
    languageSuffix: 'Язык в скобках',
    frameworkLanguages: {
      auto: 'Авто — React (TS)',
      always: 'Всегда — Django (Python)',
      never: 'Никогда',
    },
    minRepos: 'Мин. репозиториев',
    projects: 'Проекты',
    group: 'Группировка',
    groupBy: {
      project: 'Каждый проект один раз',
      skill: 'Под каждым навыком',
      none: 'Скрыть проекты',
    },
    layout: 'Вид',
    layouts: { list: 'Список', table: 'Таблица' },
    sort: 'Сортировка',
    sorts: {
      composite: 'Демо → Звёзды → Дата',
      stars: 'Звёзды',
      updated: 'Последний push',
    },
    limit: 'Лимит',
    all: 'Все',
    projectDetails: 'Детали проектов',
    showStack: 'Стек',
    showDescription: 'Описание',
    showStars: 'Звёзды',
    showDemo: 'Ссылка на демо',
    showTopics: 'Темы',
    showArchivedBadge: 'Бейдж «архив»',
    skipArchived: 'Пропускать архивные репозитории',
    addSkill: 'Добавить навык',
    skillPlaceholder: 'например, Kafka, Figma',
    skillName: 'Название навыка',
    skillCategory: 'Категория навыка',
    autoCategory: 'Категория автоматически',
    add: 'Добавить',
    remove: (name: string) => `Удалить ${name}`,
  },
} satisfies Dictionary<{
  heading: string;
  reset: string;
  header: string;
  title: string;
  noTitle: string;
  showIntro: string;
  showCard: string;
  showFooter: string;
  badges: string;
  show: string;
  style: string;
  badgeStyles: Record<MarkdownSettings['badgeStyle'], string>;
  languageSuffix: string;
  frameworkLanguages: Record<MarkdownSettings['frameworkLanguage'], string>;
  minRepos: string;
  projects: string;
  group: string;
  groupBy: Record<MarkdownSettings['groupBy'], string>;
  layout: string;
  layouts: Record<MarkdownSettings['layout'], string>;
  sort: string;
  sorts: Record<MarkdownSettings['sort'], string>;
  limit: string;
  all: string;
  projectDetails: string;
  showStack: string;
  showDescription: string;
  showStars: string;
  showDemo: string;
  showTopics: string;
  showArchivedBadge: string;
  skipArchived: string;
  addSkill: string;
  skillPlaceholder: string;
  skillName: string;
  skillCategory: string;
  autoCategory: string;
  add: string;
  remove: (name: string) => string;
}>;

const inputClass =
  'h-7 rounded border border-gh-border bg-gh-bg px-2 text-xs text-gh-text focus:outline-none focus:ring-1 focus:ring-gh-accent';
const selectClass = `${inputClass} gh-select`;
const checkboxClass =
  'h-4 w-4 rounded border-gh-border bg-gh-bg text-gh-accent focus:ring-gh-accent';

function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <fieldset className='space-y-2'>
      <legend className='text-xs font-semibold text-gh-text uppercase tracking-wide mb-1'>
        {title}
      </legend>
      <div className='flex flex-wrap items-center gap-x-4 gap-y-2'>
        {children}
      </div>
    </fieldset>
  );
}

export default function CustomizePanel({
  settings,
  onChange,
  customSkills,
  onCustomSkillsChange,
}: Props) {
  const s = useStrings(STRINGS);
  const locale = useLocale();
  const [newSkill, setNewSkill] = useState('');
  const [newCategory, setNewCategory] = useState<CategoryId | ''>('');

  const set = <K extends keyof MarkdownSettings>(
    key: K,
    value: MarkdownSettings[K],
  ) => onChange({ ...settings, [key]: value });

  const toggle = (key: keyof MarkdownSettings, label: string) => (
    <label className='inline-flex items-center gap-2 text-xs text-gh-text-secondary select-none'>
      <input
        type='checkbox'
        checked={Boolean(settings[key])}
        onChange={(e) => set(key, e.target.checked as never)}
        className={checkboxClass}
      />
      {label}
    </label>
  );

  const select = <K extends keyof MarkdownSettings>(
    key: K,
    label: string,
    options: [MarkdownSettings[K], string][],
  ) => (
    <label className='inline-flex items-center gap-2 text-xs text-gh-text-secondary select-none'>
      {label}
      <select
        value={String(settings[key])}
        onChange={(e) => {
          const picked = options.find(([v]) => String(v) === e.target.value);
          if (picked) set(key, picked[0]);
        }}
        className={selectClass}
      >
        {options.map(([value, text]) => (
          <option key={String(value)} value={String(value)}>
            {text}
          </option>
        ))}
      </select>
    </label>
  );

  const addCustomSkill = (e: FormEvent) => {
    e.preventDefault();
    const name = newSkill.trim();
    if (!name) return;
    const known = findTech(name);
    const category = newCategory || known?.category || 'other';
    const next = customSkills.filter(
      (s) => s.name.toLowerCase() !== name.toLowerCase(),
    );
    onCustomSkillsChange([...next, { name: known?.name ?? name, category }]);
    setNewSkill('');
    setNewCategory('');
  };

  const projectsEnabled = settings.groupBy !== 'none';

  return (
    <div className='border border-gh-border rounded-lg bg-gh-bg-secondary px-4 py-4 space-y-4'>
      <div className='flex items-center justify-between'>
        <h3 className='text-sm font-semibold text-gh-text'>{s.heading}</h3>
        <button
          type='button'
          onClick={() => onChange(DEFAULT_SETTINGS)}
          className='px-2 py-1 rounded text-xs border border-gh-border text-gh-text-secondary hover:text-gh-text hover:border-gh-accent cursor-pointer'
        >
          {s.reset}
        </button>
      </div>

      <Group title={s.header}>
        <label className='inline-flex items-center gap-2 text-xs text-gh-text-secondary'>
          {s.title}
          <input
            type='text'
            value={settings.title}
            onChange={(e) => set('title', e.target.value)}
            placeholder={s.noTitle}
            className={`${inputClass} w-40`}
          />
        </label>
        {toggle('showIntro', s.showIntro)}
        {toggle('showCard', s.showCard)}
        {toggle('showFooter', s.showFooter)}
      </Group>

      <Group title={s.badges}>
        {toggle('showBadges', s.show)}
        {select('badgeStyle', s.style, [
          ['flat-square', s.badgeStyles['flat-square']],
          ['flat', s.badgeStyles.flat],
          ['for-the-badge', s.badgeStyles['for-the-badge']],
          ['plastic', s.badgeStyles.plastic],
        ])}
        {select('frameworkLanguage', s.languageSuffix, [
          ['auto', s.frameworkLanguages.auto],
          ['always', s.frameworkLanguages.always],
          ['never', s.frameworkLanguages.never],
        ])}
        {select('minRepos', s.minRepos, [
          [1, '1+'],
          [2, '2+'],
          [3, '3+'],
          [5, '5+'],
        ])}
      </Group>

      <Group title={s.projects}>
        {select('groupBy', s.group, [
          ['project', s.groupBy.project],
          ['skill', s.groupBy.skill],
          ['none', s.groupBy.none],
        ])}
        {projectsEnabled && (
          <>
            {select('layout', s.layout, [
              ['list', s.layouts.list],
              ['table', s.layouts.table],
            ])}
            {select('sort', s.sort, [
              ['composite', s.sorts.composite],
              ['stars', s.sorts.stars],
              ['updated', s.sorts.updated],
            ])}
            {select('projectLimit', s.limit, [
              [5, '5'],
              [10, '10'],
              [20, '20'],
              [0, s.all],
            ])}
          </>
        )}
      </Group>

      {projectsEnabled && (
        <Group title={s.projectDetails}>
          {settings.groupBy === 'project' && toggle('showStack', s.showStack)}
          {toggle('showDescription', s.showDescription)}
          {toggle('showStars', s.showStars)}
          {toggle('showDemo', s.showDemo)}
          {toggle('showTopics', s.showTopics)}
          {toggle('showArchivedBadge', s.showArchivedBadge)}
          {toggle('skipArchived', s.skipArchived)}
        </Group>
      )}

      <Group title={s.addSkill}>
        <form onSubmit={addCustomSkill} className='flex flex-wrap items-center gap-2'>
          <input
            type='text'
            list='catalog-skills'
            value={newSkill}
            onChange={(e) => setNewSkill(e.target.value)}
            placeholder={s.skillPlaceholder}
            aria-label={s.skillName}
            className={`${inputClass} w-40`}
          />
          <datalist id='catalog-skills'>
            {CATALOG.map((t) => (
              <option key={t.name} value={t.name} />
            ))}
          </datalist>
          <select
            value={newCategory}
            onChange={(e) => setNewCategory(e.target.value as CategoryId | '')}
            aria-label={s.skillCategory}
            className={selectClass}
          >
            <option value=''>{s.autoCategory}</option>
            {CATEGORIES.map((c) => (
              <option key={c.id} value={c.id}>
                {categoryName(c.name, locale)}
              </option>
            ))}
          </select>
          <button
            type='submit'
            disabled={!newSkill.trim()}
            className='px-2 py-1 rounded text-xs border border-gh-border text-gh-text hover:border-gh-accent disabled:opacity-40 cursor-pointer'
          >
            {s.add}
          </button>
        </form>
        {customSkills.map((skill) => (
          <span
            key={skill.name}
            className='inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs border border-gh-accent/60 text-gh-text'
          >
            {skill.name}
            <button
              type='button'
              aria-label={s.remove(skill.name)}
              onClick={() =>
                onCustomSkillsChange(customSkills.filter((s) => s !== skill))
              }
              className='text-gh-text-secondary hover:text-gh-red cursor-pointer'
            >
              ×
            </button>
          </span>
        ))}
      </Group>
    </div>
  );
}
