import { Resvg } from '@resvg/resvg-js';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import type { ReactNode } from 'react';
import satori from 'satori';
import { findGalleryProfile } from './gallery';
import {
  DEVELOPERS_OG_PATH,
  OG_BRAND,
  OG_DOMAIN,
  OG_HEIGHT,
  OG_WIDTH,
  ogAlt,
  ogCardData,
  smallAvatarUrl,
  type OgCard,
} from './ogCard';
import { scanGalleryForPrerender } from './prerenderGallery';
import { profileFacts } from './profileFacts';
import type { ScanResult } from './types';

/**
 * Build-time renderer for social preview images (satori → SVG → resvg → PNG).
 * Only prerendered routes import this module: the native resvg binary never
 * reaches the serverless function.
 */

const C = {
  bg: '#0d1117',
  bg2: '#161b22',
  border: '#30363d',
  text: '#e6edf3',
  text2: '#8b949e',
  accent: '#58a6ff',
  orange: '#d29922',
  green: '#3fb950',
};

/** Avatars and renders in flight */
const CONCURRENCY = 4;
const AVATAR_TIMEOUT_MS = 8000;

// Vendored (OFL), read from the repo: builds never depend on a font CDN
const FONT_DIR = path.resolve(process.cwd(), 'src/assets/fonts');
let fonts: Promise<{ name: string; data: Buffer; weight: 400 | 700; style: 'normal' }[]> | undefined;
function loadFonts() {
  return (fonts ??= Promise.all([
    readFile(path.join(FONT_DIR, 'Inter-Regular.ttf')),
    readFile(path.join(FONT_DIR, 'Inter-Bold.ttf')),
  ]).then(([regular, bold]) => [
    { name: 'Inter', data: regular, weight: 400, style: 'normal' },
    { name: 'Inter', data: bold, weight: 700, style: 'normal' },
  ]));
}

/** The avatar as a data URL, or null (the card then shows initials) */
export async function fetchAvatar(url: string | null, size = 240): Promise<string | null> {
  if (!url) return null;
  try {
    const response = await fetch(smallAvatarUrl(url, size), {
      signal: AbortSignal.timeout(AVATAR_TIMEOUT_MS),
    });
    const type = response.headers.get('content-type') ?? '';
    if (!response.ok || !/^image\/(png|jpe?g|gif)/.test(type)) return null;
    const bytes = Buffer.from(await response.arrayBuffer());
    return `data:${type.split(';')[0]};base64,${bytes.toString('base64')}`;
  } catch {
    return null;
  }
}

async function toPng(node: ReactNode): Promise<Uint8Array> {
  const svg = await satori(node, { width: OG_WIDTH, height: OG_HEIGHT, fonts: await loadFonts() });
  return new Resvg(svg, { fitTo: { mode: 'width', value: OG_WIDTH } }).render().asPng();
}

function Star({ size, color }: { size: number; color: string }) {
  return (
    <svg width={size} height={size} viewBox='0 0 16 16' fill={color}>
      <path d='M8 .25a.75.75 0 0 1 .673.418l1.882 3.815 4.21.612a.75.75 0 0 1 .416 1.279l-3.046 2.97.719 4.192a.751.751 0 0 1-1.088.791L8 12.347l-3.766 1.98a.75.75 0 0 1-1.088-.79l.72-4.194L.818 6.374a.75.75 0 0 1 .416-1.28l4.21-.611L7.327.668A.75.75 0 0 1 8 .25Z' />
    </svg>
  );
}

function Avatar({ src, initials, size }: { src: string | null; initials: string; size: number }) {
  const ring = { width: size, height: size, borderRadius: size / 2, border: `3px solid ${C.border}`, flexShrink: 0 };
  return src ? (
    <img src={src} width={size} height={size} style={ring} />
  ) : (
    <div
      style={{
        ...ring,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        background: C.bg2,
        color: C.accent,
        fontSize: size * 0.38,
        fontWeight: 700,
      }}
    >
      {initials}
    </div>
  );
}

function Brand() {
  return (
    <div
      style={{
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
        borderTop: `1px solid ${C.border}`,
        paddingTop: 24,
        fontSize: 24,
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, color: C.text, fontWeight: 700 }}>
        <svg width={30} height={30} viewBox='0 0 16 16' fill={C.text}>
          <path d='M8 0c4.42 0 8 3.58 8 8a8.013 8.013 0 0 1-5.45 7.59c-.4.08-.55-.17-.55-.38 0-.27.01-1.13.01-2.2 0-.75-.25-1.23-.54-1.48 1.78-.2 3.65-.88 3.65-3.95 0-.88-.31-1.59-.82-2.15.08-.2.36-1.02-.08-2.12 0 0-.67-.22-2.2.82-.64-.18-1.32-.27-2-.27-.68 0-1.36.09-2 .27-1.53-1.03-2.2-.82-2.2-.82-.44 1.1-.16 1.92-.08 2.12-.51.56-.82 1.28-.82 2.15 0 3.06 1.86 3.75 3.64 3.95-.23.2-.44.55-.51 1.07-.46.21-1.61.55-2.33-.66-.15-.24-.6-.83-1.23-.82-.67.01-.27.38.01.53.34.19.73.9.82 1.13.16.45.68 1.31 2.69.94 0 .67.01 1.3.01 1.49 0 .21-.15.45-.55.38A7.995 7.995 0 0 1 0 8c0-4.42 3.58-8 8-8Z' />
        </svg>
        {OG_BRAND}
      </div>
      <div style={{ display: 'flex', color: C.text2 }}>{OG_DOMAIN}</div>
    </div>
  );
}

function Stat({ label, value, children }: { label: string; value: string; children?: ReactNode }) {
  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        flex: 1,
        minWidth: 0,
        padding: '14px 22px',
        background: C.bg2,
        border: `1px solid ${C.border}`,
        borderRadius: 12,
        gap: 6,
      }}
    >
      <div style={{ fontSize: 20, color: C.text2, overflow: 'hidden', whiteSpace: 'nowrap', textOverflow: 'ellipsis' }}>
        {label}
      </div>
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, fontSize: 34, fontWeight: 700, color: C.text }}>
        {children}
        {value}
      </div>
    </div>
  );
}

export function ProfileCard({ card, avatar }: { card: OgCard; avatar: string | null }) {
  const longName = card.name.length > 22;
  return (
    <div
      style={{
        // Satori sizes the root's content box: subtract the padding
        width: OG_WIDTH - 128,
        height: OG_HEIGHT - 88,
        display: 'flex',
        flexDirection: 'column',
        padding: '52px 64px 36px',
        background: C.bg,
        backgroundImage: `radial-gradient(circle at 100% 0%, #1f6feb33 0%, ${C.bg} 55%)`,
        color: C.text,
        fontFamily: 'Inter',
      }}
    >
      {/* Header: who */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 36 }}>
        <Avatar src={avatar} initials={card.initials} size={150} />
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8, flex: 1, minWidth: 0 }}>
          <div style={{ display: 'flex', fontSize: longName ? 50 : 62, fontWeight: 700, lineHeight: 1.05 }}>
            {card.name}
          </div>
          <div style={{ display: 'flex', fontSize: 28, color: C.text2 }}>@{card.login}</div>
          {card.tagline && (
            <div style={{ display: 'flex', fontSize: 28, color: C.accent, marginTop: 4 }}>{card.tagline}</div>
          )}
        </div>
      </div>

      {/* Body: languages on the left, numbers on the right */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 48, flex: 1, padding: '28px 0' }}>
        <div style={{ display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: 18, flex: 1, minWidth: 0 }}>
          {card.languages.length ? (
            card.languages.map((l) => (
              <div key={l.name} style={{ display: 'flex', alignItems: 'center', gap: 16, fontSize: 24 }}>
                <div style={{ display: 'flex', width: 230, fontWeight: 700 }}>{l.name}</div>
                <div style={{ display: 'flex', flex: 1, height: 14, borderRadius: 7, background: C.bg2 }}>
                  <div
                    style={{
                      display: 'flex',
                      width: `${Math.max(3, Math.round(l.ratio * 100))}%`,
                      height: 14,
                      borderRadius: 7,
                      background: l.color,
                    }}
                  />
                </div>
                <div style={{ display: 'flex', width: 100, justifyContent: 'flex-end', color: C.text2 }}>
                  {l.label}
                </div>
              </div>
            ))
          ) : (
            <div style={{ display: 'flex', fontSize: 26, color: C.text2 }}>Skills from public GitHub repositories</div>
          )}
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14, width: 380, flexShrink: 0 }}>
          {card.topRepo && (
            <Stat label={card.topRepo.name} value={card.topRepo.stars}>
              <Star size={28} color={C.orange} />
            </Stat>
          )}
          <div style={{ display: 'flex', gap: 14 }}>
            <Stat label='Total stars' value={card.totalStars} />
            <Stat label='Repos' value={card.totalRepos} />
          </div>
        </div>
      </div>

      <Brand />
    </div>
  );
}

export async function renderProfileOg(card: OgCard): Promise<Uint8Array> {
  return toPng(<ProfileCard card={card} avatar={await fetchAvatar(card.avatarUrl)} />);
}

export interface RenderedOg {
  png: Uint8Array;
  alt: string;
}

async function mapLimit<T, R>(items: T[], limit: number, fn: (item: T) => Promise<R>): Promise<R[]> {
  const out: R[] = new Array(items.length);
  let next = 0;
  const worker = async () => {
    while (next < items.length) {
      const i = next++;
      out[i] = await fn(items[i]);
    }
  };
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, worker));
  return out;
}

/**
 * Preview images for every prerendered gallery profile, keyed by lower-cased
 * login. One sweep per build, shared by the image endpoint and the pages that
 * reference it. A failed render skips that profile (its page keeps the
 * default image); it never fails the build.
 */
let sweep: Promise<Map<string, RenderedOg>> | undefined;

export function renderGalleryOgImages(): Promise<Map<string, RenderedOg>> {
  return (sweep ??= renderSweep());
}

async function renderSweep(): Promise<Map<string, RenderedOg>> {
  const scans = await scanGalleryForPrerender();
  const images = new Map<string, RenderedOg>();
  const failed: string[] = [];
  await mapLimit(scans, CONCURRENCY, async (scan: ScanResult) => {
    const login = scan.user.login;
    try {
      const card = ogCardData(profileFacts(scan), findGalleryProfile(login));
      images.set(login.toLowerCase(), { png: await renderProfileOg(card), alt: ogAlt(card) });
    } catch (error) {
      failed.push(`${login} (${(error as Error).message})`);
    }
  });
  if (scans.length) {
    console.log(
      `[og] rendered ${images.size}/${scans.length} profile images` +
        (failed.length ? `; default image for: ${failed.join(', ')}` : ''),
    );
  }
  return images;
}

/** The rendered preview of one gallery profile, if it was emitted */
export async function galleryOgImage(login: string): Promise<RenderedOg | undefined> {
  return (await renderGalleryOgImages()).get(login.toLowerCase());
}

// ---------------------------------------------------------------- /developers

const COLLAGE = 12;

export function DevelopersCard({
  count,
  avatars,
  languages,
}: {
  count: number;
  avatars: { src: string | null; initials: string }[];
  languages: string[];
}) {
  return (
    <div
      style={{
        // Satori sizes the root's content box: subtract the padding
        width: OG_WIDTH - 128,
        height: OG_HEIGHT - 88,
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'space-between',
        padding: '52px 64px 36px',
        background: C.bg,
        backgroundImage: `radial-gradient(circle at 100% 0%, #1f6feb33 0%, ${C.bg} 55%)`,
        color: C.text,
        fontFamily: 'Inter',
      }}
    >
      <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
        <div style={{ display: 'flex', fontSize: 64, fontWeight: 700, lineHeight: 1.1 }}>
          Famous programmers and their tech stacks
        </div>
        <div style={{ display: 'flex', fontSize: 30, color: C.text2 }}>
          {`${count} developers · languages, technologies and top projects from GitHub`}
        </div>
      </div>
      {avatars.length > 0 && (
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 14 }}>
          {avatars.map((a, i) => (
            <Avatar key={i} src={a.src} initials={a.initials} size={64} />
          ))}
        </div>
      )}
      {languages.length > 0 && (
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12 }}>
          {languages.map((l) => (
            <div
              key={l}
              style={{
                display: 'flex',
                padding: '6px 16px',
                borderRadius: 20,
                border: `1px solid ${C.border}`,
                background: C.bg2,
                fontSize: 22,
                color: C.accent,
              }}
            >
              {l}
            </div>
          ))}
        </div>
      )}
      <Brand />
    </div>
  );
}

/**
 * The /developers preview. Avatars and languages come from the prerender
 * sweep when there is one; without it (preview builds) the card shows text
 * only. Never throws: the caller falls back to the default image on null.
 */
export async function renderDevelopersOg(galleryCount: number): Promise<Uint8Array | null> {
  try {
    const scans = await scanGalleryForPrerender();
    const facts = scans.map(profileFacts);
    const avatars = await mapLimit(facts.slice(0, COLLAGE), CONCURRENCY, async (f) => ({
      src: await fetchAvatar(f.avatarUrl, 128),
      initials: ogCardData(f, findGalleryProfile(f.login)).initials,
    }));
    const counts = new Map<string, number>();
    for (const f of facts) for (const l of f.languages.slice(0, 3)) counts.set(l.name, (counts.get(l.name) ?? 0) + 1);
    const languages = [...counts].sort((a, b) => b[1] - a[1]).slice(0, 10).map(([name]) => name);
    return await toPng(
      <DevelopersCard
        count={galleryCount}
        // Avatars that failed to load would be a wall of initials: drop them
        avatars={avatars.filter((a) => a.src)}
        languages={languages}
      />,
    );
  } catch (error) {
    console.error(`[og] ${DEVELOPERS_OG_PATH}: ${(error as Error).message}`);
    return null;
  }
}
