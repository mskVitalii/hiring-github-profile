import { aggregateSkills } from './detect';
import { findGalleryProfile } from './gallery';
import { compactCount, initials, languageColor, linguistColor } from './ogCard';
import { profileFacts } from './profileFacts';
import type { ScanResult } from './types';

/**
 * Embeddable "tech stack card" for profile READMEs: /card/<login>.svg.
 * Pure: data from a scan and the SVG markup. Loading and caching live in
 * stackCardService.ts, the route in src/pages/card/[login].svg.ts.
 *
 * GitHub shows README images through its camo proxy inside <img>, so the SVG
 * must be self-contained: avatar as a data URL, system fonts, inline styles,
 * no scripts or external references. Locale-neutral (English labels).
 */
export const CARD_SITE = 'https://hiring-github-profile.vercel.app';
export const CARD_BRAND = 'GitHub Skills Scanner';
export const CARD_WIDTH = 495;

export interface CardLanguage {
  name: string;
  repos: number;
  /** Share of code bytes, 0–100 (deep scans only) */
  share?: number;
}

export interface CardTech {
  name: string;
  repos: number;
}

export interface CardData {
  login: string;
  name: string;
  /** data: URL of a small avatar; null draws initials */
  avatar: string | null;
  languages: CardLanguage[];
  /** Frameworks, libraries and tools, most used first */
  techs: CardTech[];
  totalRepos: number;
  totalStars: number;
  mode: 'basic' | 'deep';
  scannedAt?: string;
}

export type CardTheme = 'dark' | 'light' | 'auto';

export interface CardOptions {
  theme: CardTheme;
  /** Lower-cased names of languages / techs to leave out */
  hide: string[];
  /** Language rows, 0–8 */
  langs: number;
}

export const DEFAULT_CARD_OPTIONS: CardOptions = { theme: 'dark', hide: [], langs: 5 };

const MAX_LANGUAGES = 8;
/** Kept in the data so ?hide= still leaves a full row of chips */
const MAX_STORED_TECHS = 16;
const MAX_CHIPS = 10;
const MAX_HIDE = 20;

/** Public URLs of a profile's card and page */
export function cardImageUrl(login: string, query?: Record<string, string>): string {
  const q = new URLSearchParams(query).toString();
  return `${CARD_SITE}/card/${login}.svg${q ? `?${q}` : ''}`;
}
export function cardProfileUrl(login: string): string {
  return `${CARD_SITE}/${login}`;
}

/** README snippets: plain Markdown, or HTML that follows GitHub's light/dark theme */
export function cardMarkdown(login: string, query?: Record<string, string>): string {
  return `[![Tech stack](${cardImageUrl(login, query)})](${cardProfileUrl(login)})`;
}
export function cardHtml(login: string, query?: Record<string, string>): string {
  const light = cardImageUrl(login, { ...query, theme: 'light' });
  const dark = cardImageUrl(login, { ...query, theme: 'dark' });
  return [
    `<a href="${cardProfileUrl(login)}">`,
    '  <picture>',
    `    <source media="(prefers-color-scheme: light)" srcset="${escapeXml(light)}" />`,
    `    <img alt="Tech stack" src="${escapeXml(dark)}" width="${CARD_WIDTH}" />`,
    '  </picture>',
    '</a>',
  ].join('\n');
}

/**
 * The scan as the card shows it: archived repos left out of languages, techs,
 * stars and the repo count. `rankRepos` puts archived repos last, so when the
 * scan holds any archived repo it holds every active one; otherwise (a
 * truncated scan of active repos only) the total stays GitHub's count.
 */
export function withoutArchived(result: ScanResult): ScanResult {
  const active = result.repos.filter((r) => !r.archived);
  if (active.length === result.repos.length && result.repos.length < result.totalRepos) {
    return result;
  }
  return {
    ...result,
    repos: active,
    categories: aggregateSkills(active),
    totalRepos: active.length,
  };
}

/** Card data from a scan (the avatar is fetched separately) */
export function cardDataFromScan(result: ScanResult): Omit<CardData, 'avatar'> {
  const shown = withoutArchived(result);
  const facts = profileFacts(shown);
  const techs = shown.categories
    .filter((c) => c.id !== 'languages')
    .flatMap((c) => c.skills)
    // Stable: catalog/category order breaks ties
    .map((s, i) => ({ name: s.name, repos: s.repos.length, i }))
    .sort((a, b) => b.repos - a.repos || a.i - b.i)
    .slice(0, MAX_STORED_TECHS)
    .map(({ name, repos }) => ({ name, repos }));

  return {
    login: facts.login,
    name: findGalleryProfile(facts.login)?.name || facts.name,
    languages: facts.languages.slice(0, MAX_LANGUAGES),
    techs,
    totalRepos: facts.totalRepos,
    totalStars: facts.totalStars,
    mode: facts.mode,
    scannedAt: result.scannedAt,
  };
}

export function parseCardOptions(params: URLSearchParams): CardOptions {
  const theme = params.get('theme');
  const langs = Number.parseInt(params.get('langs') ?? '', 10);
  const hide = (params.get('hide') ?? '')
    .split(',')
    .map((h) => h.trim().toLowerCase())
    .filter((h) => h && h.length <= 40)
    .slice(0, MAX_HIDE);
  return {
    theme: theme === 'light' || theme === 'auto' ? theme : 'dark',
    hide,
    langs: Number.isFinite(langs)
      ? Math.min(MAX_LANGUAGES, Math.max(0, langs))
      : DEFAULT_CARD_OPTIONS.langs,
  };
}

// ---------------------------------------------------------------------------
// Text

/** Characters XML 1.0 forbids (an SVG with one of them fails to render) */
const INVALID_XML =
  /[\u0000-\u0008\u000B\u000C\u000E-\u001F￾￿]|[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/g;

/** Names, bios and repo names are user-controlled: always escape */
export function escapeXml(text: string): string {
  return text
    .replace(INVALID_XML, '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

const segmenter =
  typeof Intl !== 'undefined' && 'Segmenter' in Intl
    ? new Intl.Segmenter('en', { granularity: 'grapheme' })
    : null;

function graphemes(text: string): string[] {
  return segmenter ? Array.from(segmenter.segment(text), (s) => s.segment) : Array.from(text);
}

const WIDE = /[ᄀ-ᅟ⺀-꓏가-힣豈-﫿︰-﹏＀-｠￠-￦]|\p{Extended_Pictographic}/u;
const NARROW = /^[ijlI.,:;'|!()[\]{}ft1 ]$/;
const UPPER = /^[A-ZÀ-ÞА-ЯЁ@MW%mw]$/;

/**
 * Rough rendered width in px. There are no font metrics in an SVG built on the
 * server (the viewer's system font draws it), so estimate on the generous
 * side: overflowing the card is worse than a slightly early ellipsis.
 */
export function textWidth(text: string, size: number, bold = false): number {
  let em = 0;
  for (const g of graphemes(text)) {
    if (WIDE.test(g)) em += 1;
    else if (NARROW.test(g)) em += 0.32;
    else if (UPPER.test(g)) em += 0.72;
    else em += 0.58;
  }
  return em * size * (bold ? 1.06 : 1);
}

/** Cut to fit `maxWidth` px, with an ellipsis (never splits an emoji or a combined letter) */
export function fitText(text: string, maxWidth: number, size: number, bold = false): string {
  const clean = text.replace(INVALID_XML, '').replace(/\s+/g, ' ').trim();
  if (textWidth(clean, size, bold) <= maxWidth) return clean;
  const parts = graphemes(clean);
  const ellipsis = textWidth('…', size, bold);
  let out = '';
  for (const g of parts) {
    if (textWidth(out + g, size, bold) + ellipsis > maxWidth) break;
    out += g;
  }
  return `${out.trimEnd()}…`;
}

// ---------------------------------------------------------------------------
// SVG

const FONT =
  "-apple-system, BlinkMacSystemFont, 'Segoe UI', 'Noto Sans', Helvetica, Arial, sans-serif, 'Apple Color Emoji', 'Segoe UI Emoji'";

interface Palette {
  bg: string;
  border: string;
  text: string;
  muted: string;
  track: string;
  chip: string;
  chipText: string;
  accent: string;
}

const PALETTES: Record<'dark' | 'light', Palette> = {
  dark: {
    bg: '#0d1117',
    border: '#30363d',
    text: '#e6edf3',
    muted: '#8b949e',
    track: '#21262d',
    chip: '#161b22',
    chipText: '#c9d1d9',
    accent: '#58a6ff',
  },
  light: {
    bg: '#ffffff',
    border: '#d0d7de',
    text: '#1f2328',
    muted: '#59636e',
    track: '#eaeef2',
    chip: '#f6f8fa',
    chipText: '#1f2328',
    accent: '#0969da',
  },
};

function paletteCss(p: Palette, languages: string[], dark: boolean): string {
  const rules = [
    `.bg{fill:${p.bg};stroke:${p.border}}`,
    `.t{fill:${p.text}}`,
    `.m{fill:${p.muted}}`,
    `.tr{fill:${p.track}}`,
    `.ch{fill:${p.chip};stroke:${p.border}}`,
    `.ct{fill:${p.chipText}}`,
    `.ac{fill:${p.accent}}`,
    `.ln{stroke:${p.border}}`,
    ...languages.map(
      (name, i) => `.l${i}{fill:${dark ? languageColor(name) : linguistColor(name)}}`,
    ),
  ];
  return rules.join('');
}

function styles(theme: CardTheme, languages: string[]): string {
  const base = `text{font-family:${FONT}}.b{font-weight:600}`;
  if (theme === 'auto') {
    return (
      base +
      paletteCss(PALETTES.dark, languages, true) +
      `@media (prefers-color-scheme: light){${paletteCss(PALETTES.light, languages, false)}}`
    );
  }
  return base + paletteCss(PALETTES[theme], languages, theme === 'dark');
}

const SAFE_AVATAR = /^data:image\/(?:png|jpeg|gif|webp);base64,[A-Za-z0-9+/=]+$/;

function avatar(data: CardData, cx: number, cy: number, r: number): string {
  if (data.avatar && SAFE_AVATAR.test(data.avatar)) {
    return (
      `<clipPath id="av"><circle cx="${cx}" cy="${cy}" r="${r}"/></clipPath>` +
      `<image href="${data.avatar}" x="${cx - r}" y="${cy - r}" width="${2 * r}" height="${2 * r}" clip-path="url(#av)" preserveAspectRatio="xMidYMid slice"/>` +
      `<circle cx="${cx}" cy="${cy}" r="${r}" fill="none" class="ln" stroke-width="1"/>`
    );
  }
  return (
    `<circle cx="${cx}" cy="${cy}" r="${r}" class="ac" opacity="0.2"/>` +
    `<text x="${cx}" y="${cy + 6}" text-anchor="middle" font-size="17" class="t b">${escapeXml(initials(data.name || data.login))}</text>`
  );
}

/** Small brand mark + name, right-aligned at (x, y) */
function brand(x: number, y: number): string {
  const label = CARD_BRAND;
  const w = textWidth(label, 11);
  return (
    `<rect x="${(x - w - 16).toFixed(1)}" y="${y - 9}" width="10" height="10" rx="2.5" class="ac"/>` +
    `<text x="${x}" y="${y}" text-anchor="end" font-size="11" class="m">${label}</text>`
  );
}

function svgDocument(
  height: number,
  theme: CardTheme,
  languages: string[],
  title: string,
  desc: string,
  body: string,
): string {
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" width="${CARD_WIDTH}" height="${height}" viewBox="0 0 ${CARD_WIDTH} ${height}" role="img" aria-labelledby="title desc">` +
    `<title id="title">${escapeXml(title)}</title>` +
    `<desc id="desc">${escapeXml(desc)}</desc>` +
    `<style>${styles(theme, languages)}</style>` +
    `<rect class="bg" x="0.5" y="0.5" width="${CARD_WIDTH - 1}" height="${height - 1}" rx="10" stroke-width="1"/>` +
    body +
    '</svg>'
  );
}

const PAD = 20;
const RIGHT = CARD_WIDTH - PAD;

function languageRows(languages: CardLanguage[]): { label: string; ratio: number }[] {
  const withShare = languages.length > 0 && languages.every((l) => l.share !== undefined);
  const value = (l: CardLanguage) => (withShare ? l.share! : l.repos);
  const top = Math.max(1, ...languages.map(value));
  return languages.map((l) => ({
    label: withShare ? `${l.share}%` : `${l.repos} ${l.repos === 1 ? 'repo' : 'repos'}`,
    ratio: Math.max(0.03, value(l) / top),
  }));
}

/** Chips laid out left to right, wrapping, at most two rows */
function chips(techs: CardTech[], top: number): { svg: string; bottom: number } {
  const size = 12;
  const height = 24;
  const gap = 6;
  const maxRows = 2;
  let x = PAD;
  let row = 0;
  const out: string[] = [];
  for (const tech of techs.slice(0, MAX_CHIPS)) {
    const label = fitText(tech.name, 150, size);
    const w = Math.ceil(textWidth(label, size) + 20);
    if (x + w > RIGHT && x > PAD) {
      if (row + 1 >= maxRows) break;
      row++;
      x = PAD;
    }
    const y = top + row * (height + gap);
    out.push(
      `<rect x="${x}" y="${y}" width="${w}" height="${height}" rx="12" class="ch" stroke-width="1"/>` +
        `<text x="${x + w / 2}" y="${y + 16}" text-anchor="middle" font-size="${size}" class="ct">${escapeXml(label)}</text>`,
    );
    x += w + gap;
  }
  return { svg: out.join(''), bottom: top + (row + 1) * height + row * gap };
}

export function renderStackCard(data: CardData, options: CardOptions = DEFAULT_CARD_OPTIONS): string {
  return drawStackCard(data, options).svg;
}

/**
 * Height of the card for this data and options, so a page can reserve the
 * image's box before it loads (the width is always CARD_WIDTH)
 */
export function stackCardHeight(
  data: Omit<CardData, 'avatar'>,
  options: Pick<CardOptions, 'hide' | 'langs'> = DEFAULT_CARD_OPTIONS,
): number {
  return drawStackCard({ ...data, avatar: null }, { ...DEFAULT_CARD_OPTIONS, ...options }).height;
}

function drawStackCard(data: CardData, options: CardOptions): { svg: string; height: number } {
  const hidden = new Set(options.hide);
  const languages = data.languages
    .filter((l) => !hidden.has(l.name.toLowerCase()))
    .slice(0, options.langs);
  const techs = data.techs.filter((t) => !hidden.has(t.name.toLowerCase())).slice(0, MAX_CHIPS);
  const parts: string[] = [];

  // Header: avatar, name, @login · repos · stars
  parts.push(avatar(data, PAD + 24, PAD + 24, 24));
  const textX = PAD + 62;
  const name = fitText(data.name || data.login, RIGHT - textX, 18, true);
  parts.push(`<text x="${textX}" y="${PAD + 19}" font-size="18" class="t b">${escapeXml(name)}</text>`);
  const stats = ` · ${compactCount(data.totalRepos)} ${data.totalRepos === 1 ? 'repo' : 'repos'} · ★ ${compactCount(data.totalStars)}`;
  const login = fitText(`@${data.login}`, RIGHT - textX - textWidth(stats, 13), 13);
  parts.push(
    `<text x="${textX}" y="${PAD + 40}" font-size="13" class="m">${escapeXml(login + stats)}</text>`,
  );

  let y = PAD + 48 + 26;
  const section = (title: string) => {
    parts.push(
      `<text x="${PAD}" y="${y}" font-size="11" letter-spacing="0.6" class="m b">${title}</text>`,
    );
    y += 14;
  };

  if (options.langs > 0) {
    section('TOP LANGUAGES');
    if (languages.length === 0) {
      parts.push(
        `<text x="${PAD}" y="${y + 12}" font-size="13" class="m">No language data yet</text>`,
      );
      y += 22;
    } else {
      const rows = languageRows(languages);
      const barX = 140;
      const barW = 260;
      languages.forEach((lang, i) => {
        const rowY = y + i * 22;
        parts.push(
          `<text x="${PAD}" y="${rowY + 12}" font-size="13" class="t">${escapeXml(fitText(lang.name, barX - PAD - 10, 13))}</text>` +
            `<rect x="${barX}" y="${rowY + 3}" width="${barW}" height="8" rx="4" class="tr"/>` +
            `<rect x="${barX}" y="${rowY + 3}" width="${(barW * rows[i].ratio).toFixed(1)}" height="8" rx="4" class="l${i}"/>` +
            `<text x="${RIGHT}" y="${rowY + 12}" text-anchor="end" font-size="12" class="m">${rows[i].label}</text>`,
        );
      });
      y += languages.length * 22;
    }
    y += 18;
  }

  if (techs.length > 0) {
    section('FRAMEWORKS &amp; TOOLS');
    const laid = chips(techs, y);
    parts.push(laid.svg);
    y = laid.bottom + 18;
  }

  // Footer
  parts.push(`<line x1="${PAD}" y1="${y}" x2="${RIGHT}" y2="${y}" class="ln" stroke-width="1"/>`);
  y += 20;
  parts.push(
    `<text x="${PAD}" y="${y}" font-size="11" class="m">${CARD_SITE.replace(/^https:\/\//, '')}</text>`,
    brand(RIGHT, y),
  );
  const height = y + 14;

  const desc = [
    languages.length ? `Languages: ${languages.map((l) => l.name).join(', ')}.` : '',
    techs.length ? `Frameworks and tools: ${techs.map((t) => t.name).join(', ')}.` : '',
  ]
    .filter(Boolean)
    .join(' ');
  const svg = svgDocument(
    height,
    options.theme,
    languages.map((l) => l.name),
    `Tech stack of ${data.name} (@${data.login})`,
    desc || 'No public code detected yet.',
    parts.join(''),
  );
  return { svg, height };
}

/** A small card with a message: unknown user, GitHub unavailable */
export function renderMessageCard(
  title: string,
  message: string,
  theme: CardTheme = 'dark',
): string {
  const height = 110;
  const body =
    `<text x="${PAD}" y="${PAD + 22}" font-size="16" class="t b">${escapeXml(fitText(title, RIGHT - PAD, 16, true))}</text>` +
    `<text x="${PAD}" y="${PAD + 46}" font-size="13" class="m">${escapeXml(fitText(message, RIGHT - PAD, 13))}</text>` +
    brand(RIGHT, height - PAD);
  return svgDocument(height, theme, [], title, message, body);
}

export function renderNotFoundCard(login: string, theme?: CardTheme): string {
  return renderMessageCard('User not found', `@${login} is not a GitHub user.`, theme);
}

export function renderUnavailableCard(theme?: CardTheme): string {
  return renderMessageCard(
    'Stack card temporarily unavailable',
    'GitHub is busy right now. This card will refresh shortly.',
    theme,
  );
}
