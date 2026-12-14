import type { Locale } from '../i18n';
import { GALLERY, type GalleryGroup, type GalleryProfile } from './gallery';

/** Russian texts for the gallery; anything missing falls back to English */
const GROUP_TITLES_RU: Record<string, string> = {
  Legends: 'Легенды',
  'Framework & open-source authors': 'Авторы фреймворков и open source',
  'AI & data': 'ИИ и данные',
  'YouTubers & educators': 'Ютуберы и преподаватели',
  'Russian-speaking creators': 'Русскоязычные авторы',
  'Made by': 'Автор',
};

const NAMES_RU: Record<string, string> = {
  vladilenm: 'Владилен Минин',
  Archakov06: 'Денис Арчаков',
  rexim: 'Алексей Кутепов',
  mskVitalii: 'Виталий Попов',
};

const TAGLINES_RU: Record<string, string> = {
  torvalds: 'Создатель Linux и Git',
  gvanrossum: 'Создатель Python',
  matz: 'Создатель Ruby',
  josevalim: 'Создатель Elixir',
  ry: 'Создатель Node.js и Deno',
  andrewrk: 'Создатель Zig',
  antirez: 'Создатель Redis',
  dhh: 'Создатель Ruby on Rails',
  jeresig: 'Создатель jQuery',
  mitchellh: 'Сооснователь HashiCorp, Ghostty',
  mojombo: 'Сооснователь GitHub, Jekyll',
  defunkt: 'Сооснователь GitHub',
  gaearon: 'Redux, команда React',
  sebmarkbage: 'Команда React',
  acdlite: 'Команда React',
  yyx990803: 'Создатель Vue и Vite',
  'Rich-Harris': 'Создатель Svelte',
  ryansolid: 'Создатель SolidJS',
  developit: 'Создатель Preact',
  evanw: 'esbuild, сооснователь Figma',
  'Jarred-Sumner': 'Создатель Bun',
  danielroe: 'Лидер Nuxt',
  isaacs: 'Создатель npm',
  sindresorhus: '1000+ npm-пакетов',
  tiangolo: 'Создатель FastAPI',
  simonw: 'Datasette, соавтор Django',
  steveklabnik: 'Автор The Rust Book',
  fabpot: 'Создатель Symfony',
  JakeWharton: 'Open source для Android',
  mrdoob: 'Создатель three.js',
  addyosmani: 'Chrome, веб-производительность',
  fchollet: 'Создатель Keras',
  soumith: 'Соавтор PyTorch',
  lucidrains: 'Реализации ИИ-статей',
  CoreyMSchafer: 'Уроки по Python',
  ThePrimeagen: 'Стримы, Vim, производительность',
  hkirat: 'Full-stack-курсы',
  benawad: 'Видео о full-stack',
  'piyushgarg-dev': 'Бэкенд и системный дизайн',
  rexim: 'Стримы Tsoding',
  wesbos: 'Syntax.fm, курсы по JS',
  tjdevries: 'Ядро Neovim',
  kentcdodds: 'Testing Library, Epic Web',
  vladilenm: 'Курсы по JavaScript и фронтенду',
  Archakov06: 'Archakov Blog',
  mskVitalii: 'Автор этого сервиса',
};

export function localizeProfile(profile: GalleryProfile, locale: Locale): GalleryProfile {
  if (locale !== 'ru') return profile;
  return {
    ...profile,
    name: NAMES_RU[profile.login] ?? profile.name,
    tagline: TAGLINES_RU[profile.login] ?? profile.tagline,
  };
}

export function localizedGallery(locale: Locale): GalleryGroup[] {
  if (locale !== 'ru') return GALLERY;
  return GALLERY.map((group) => ({
    ...group,
    title: GROUP_TITLES_RU[group.title] ?? group.title,
    profiles: group.profiles.map((p) => localizeProfile(p, locale)),
  }));
}

/** The gallery group a profile belongs to (English title), for grouping on list pages */
export function galleryGroupOf(login: string): string | undefined {
  const key = login.toLowerCase();
  return GALLERY.find((g) => g.profiles.some((p) => p.login.toLowerCase() === key))?.title;
}
