import type { GalleryProfile } from './gallery';
import type { ProfileFacts } from './profileFacts';

/**
 * What goes on a profile's social preview image (og:image, 1200×630). Pure:
 * the rendering lives in ogImage.tsx. The image is locale-neutral — English
 * gallery texts and numbers only — so one PNG serves every locale.
 */
export const OG_WIDTH = 1200;
export const OG_HEIGHT = 630;
export const OG_BRAND = 'GitHub Skills Scanner';
export const OG_DOMAIN = 'hiring-github-profile.vercel.app';

/** Public path of a gallery profile's generated preview image */
export function ogImagePath(login: string): string {
  return `/og/${login}.png`;
}
export const DEVELOPERS_OG_PATH = '/og/developers.png';

export interface OgLanguage {
  name: string;
  /** Bar length, 0–1 of the card's bar width */
  ratio: number;
  /** "45%" (code share) or "12 repos" (basic scans: no byte counts) */
  label: string;
  color: string;
}

export interface OgCard {
  login: string;
  name: string;
  tagline: string | null;
  initials: string;
  avatarUrl: string | null;
  languages: OgLanguage[];
  topRepo: { name: string; stars: string } | null;
  totalStars: string;
  totalRepos: string;
}

const MAX_LANGUAGES = 4;
const MAX_NAME = 32;
const MAX_TAGLINE = 64;
const MAX_REPO = 28;

/**
 * Characters the vendored Inter covers: Latin (with accents and Latin
 * Extended), Greek, Cyrillic and common punctuation. Anything else (CJK,
 * emoji) would render as boxes, so such text is replaced or dropped.
 */
const RENDERABLE = /^[ -ɏͰ-ϿЀ-ӿḀ-ỿ -⁯€]*$/;

export function isRenderable(text: string): boolean {
  return RENDERABLE.test(text);
}

/** Cut to `max` characters at a word boundary when possible, with an ellipsis */
export function truncate(text: string, max: number): string {
  const clean = text.replace(/\s+/g, ' ').trim();
  if (clean.length <= max) return clean;
  const cut = clean.slice(0, max - 1);
  const atWord = cut.replace(/\s+\S*$/, '');
  return `${(atWord.length >= max * 0.6 ? atWord : cut).replace(/[\s,.;:–—-]+$/, '')}…`;
}

/** Up to two letters for the avatar placeholder: "José Valim" → "JV" */
export function initials(name: string): string {
  const words = name
    .replace(/[^\p{L}\p{N}\s-]/gu, '')
    .split(/[\s-]+/)
    .filter(Boolean);
  const letters =
    words.length >= 2 ? [words[0][0], words.at(-1)![0]] : [...(words[0] ?? '?')].slice(0, 2);
  return letters.join('').toUpperCase();
}

/** Locale-neutral compact count: 950, 1.2k, 18k, 215k, 1.1M */
export function compactCount(n: number): string {
  if (n < 1000) return String(n);
  if (n < 1_000_000) {
    const k = n / 1000;
    return `${k < 10 ? Math.floor(k * 10) / 10 : Math.floor(k)}k`;
  }
  const m = n / 1_000_000;
  return `${m < 10 ? Math.floor(m * 10) / 10 : Math.floor(m)}M`;
}

/** GitHub linguist colors for common languages; others use the site accent */
const LANGUAGE_COLORS: Record<string, string> = {
  C: '#555555',
  'C++': '#f34b7d',
  'C#': '#178600',
  CSS: '#663399',
  Clojure: '#db5855',
  Dart: '#00B4AB',
  Elixir: '#6e4a7e',
  Erlang: '#B83998',
  Go: '#00ADD8',
  Haskell: '#5e5086',
  HTML: '#e34c26',
  Java: '#b07219',
  JavaScript: '#f1e05a',
  'Jupyter Notebook': '#DA5B0B',
  Kotlin: '#A97BFF',
  Lua: '#000080',
  Mojo: '#ff4c1f',
  'Objective-C': '#438eff',
  OCaml: '#ef7a08',
  PHP: '#4F5D95',
  Perl: '#0298c3',
  Python: '#3572A5',
  Ruby: '#701516',
  Rust: '#dea584',
  Scala: '#c22d40',
  Shell: '#89e051',
  Svelte: '#ff3e00',
  Swift: '#F05138',
  TypeScript: '#3178c6',
  Vue: '#41b883',
  Zig: '#ec915c',
};
const ACCENT = '#58a6ff';
const MIN_LUMINANCE = 0.35;

const luminance = ([r, g, b]: number[]) => (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;

/** GitHub linguist color as is (site accent for unknown languages) */
export function linguistColor(name: string): string {
  return LANGUAGE_COLORS[name] ?? ACCENT;
}

/** Linguist color, lightened until it stands out on the #0d1117 background */
export function languageColor(name: string): string {
  const color = linguistColor(name);
  let rgb = [1, 3, 5].map((i) => parseInt(color.slice(i, i + 2), 16));
  if (luminance(rgb) >= MIN_LUMINANCE) return color;
  while (luminance(rgb) < MIN_LUMINANCE) rgb = rgb.map((c) => Math.round(c + (255 - c) * 0.2));
  return `#${rgb.map((c) => c.toString(16).padStart(2, '0')).join('')}`;
}

function ogLanguages(facts: ProfileFacts): OgLanguage[] {
  const langs = facts.languages.filter((l) => isRenderable(l.name)).slice(0, MAX_LANGUAGES);
  const withShare = langs.length > 0 && langs.every((l) => l.share !== undefined);
  if (withShare) {
    const top = Math.max(...langs.map((l) => l.share!));
    return langs.map((l) => ({
      name: l.name,
      ratio: top > 0 ? l.share! / top : 0,
      label: `${l.share}%`,
      color: languageColor(l.name),
    }));
  }
  // Basic scans have no byte counts: compare by the number of repos
  const top = Math.max(1, ...langs.map((l) => l.repos));
  return langs.map((l) => ({
    name: l.name,
    ratio: l.repos / top,
    label: `${l.repos} ${l.repos === 1 ? 'repo' : 'repos'}`,
    color: languageColor(l.name),
  }));
}

/**
 * The card for one profile. The gallery's English name and tagline win over
 * GitHub data (which may be in any script); a name the font can't draw falls
 * back to the login.
 */
export function ogCardData(facts: ProfileFacts, gallery?: GalleryProfile): OgCard {
  const rawName = gallery?.name || facts.name;
  const name = truncate(isRenderable(rawName) ? rawName : facts.login, MAX_NAME);
  const rawTagline = gallery?.tagline ?? facts.knownFor ?? facts.bio ?? null;
  const tagline =
    rawTagline && isRenderable(rawTagline) ? truncate(rawTagline, MAX_TAGLINE) : null;
  const top = facts.topRepos.find((r) => r.stars > 0 && isRenderable(r.name));

  return {
    login: facts.login,
    name,
    tagline,
    initials: initials(name),
    avatarUrl: facts.avatarUrl || null,
    languages: ogLanguages(facts),
    topRepo: top ? { name: truncate(top.name, MAX_REPO), stars: compactCount(top.stars) } : null,
    totalStars: compactCount(facts.totalStars),
    totalRepos: compactCount(facts.totalRepos),
  };
}

/** Small avatar for embedding: GitHub serves any size via `s` (or `size`) */
export function smallAvatarUrl(url: string, size = 240): string {
  try {
    const u = new URL(url);
    u.searchParams.delete('size');
    u.searchParams.set('s', String(size));
    return u.toString();
  } catch {
    return url;
  }
}

/** Alt text for a profile's preview image (English, like the image itself) */
export function ogAlt(card: Pick<OgCard, 'name' | 'login' | 'languages'>): string {
  const langs = card.languages.map((l) => l.name);
  return `${card.name} (@${card.login}) on GitHub Skills Scanner${
    langs.length ? `: ${langs.join(', ')}` : ''
  }`;
}
