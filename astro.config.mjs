// @ts-check
import react from '@astrojs/react';
import sitemap, { ChangeFreqEnum } from '@astrojs/sitemap';
import vercel from '@astrojs/vercel';
import sentry from '@sentry/astro';
import tailwindcss from '@tailwindcss/vite';
import { defineConfig } from 'astro/config';
import fs from 'node:fs/promises';
import { DEFAULT_LOCALE, LOCALE_INFO, LOCALES, localePath, localeSegment } from './src/i18n/index.ts';
import { GALLERY } from './src/lib/gallery.ts';

const site = 'https://hiring-github-profile.vercel.app';
/** @param {import('./src/i18n/index.ts').Locale} locale @param {string} path */
const url = (locale, path) => `${site}${localePath(locale, path)}`.replace(/\/$/, '');
// Gallery profiles are partly server-rendered on demand (and not at all in
// preview builds), so list them explicitly, in every locale
const galleryPages = GALLERY.flatMap((group) =>
  group.profiles.flatMap((profile) => LOCALES.map((l) => url(l, `/${profile.login}`))),
);

// Gallery scans refresh at least daily and every deploy rebuilds the shell,
// so the build time is an honest lower bound for "last modified"
const buildTime = new Date().toISOString();
const galleryUrls = new Set(galleryPages);
// Pages that list gallery data, rebuilt with it
const dailyPages = new Set(LOCALES.flatMap((l) => [url(l, '/'), url(l, '/developers')]));
// /languages and /languages/<slug> (+ /<locale>/...): prerendered from the same scans.
// The language pages exist only in builds with the gallery sweep, so the
// sitemap picks them up from the build output instead of a fixed list
const languagePage = /^https:\/\/[^/]+(\/[a-z-]+)?\/languages(\/[a-z0-9-]+)?\/?$/;

// The sitemap must list each page's canonical URL. Astro lists prerendered
// pages as directories (/de/developers/), but their canonical tags, links and
// hreflang say /de/developers; Search Console reported the slash URLs as
// "Alternate page with proper canonical tag". Only the homes keep the slash
// (/, /de/), as in localePath().
const homePaths = new Set(LOCALES.map((l) => localePath(l, '/')));
/** @param {string} href */
const canonicalUrl = (href) => (homePaths.has(new URL(href).pathname) ? href : href.replace(/\/$/, ''));
const listedUrls = new Set();

const enableSentry = process.env.ENABLE_SENTRY === 'true';
if (enableSentry) {
  // The sentry CLI runs in-process for every upload step of every build pass
  // and, on Vercel, its own telemetry SDK adds a SIGTERM listener each time
  // (MaxListenersExceededWarning). Plugin telemetry is off already.
  process.env.SENTRY_CLI_NO_TELEMETRY ??= '1';
}

/** Drop public .map files after every Sentry upload pass has finished */
function removeClientSourcemaps() {
  return {
    name: 'remove-client-sourcemaps',
    hooks: {
      'astro:build:done': async () => {
        for (const dir of ['dist/client', '.vercel/output/static']) {
          for await (const file of fs.glob(`${dir}/**/*.map`)) {
            await fs.rm(file);
          }
        }
      },
    },
  };
}

// https://astro.build/config
export default defineConfig({
  site,
  base: '/',
  output: 'server',
  adapter: vercel(),
  // Opt-in per link (data-astro-prefetch): gallery cards prefetch on hover
  prefetch: { prefetchAll: false, defaultStrategy: 'hover' },

  integrations: [
    react(),
    sitemap({
      customPages: galleryPages,
      // hreflang alternates (xhtml:link) between /x, /ru/x, /zh-cn/x, …
      i18n: {
        defaultLocale: localeSegment(DEFAULT_LOCALE),
        locales: Object.fromEntries(LOCALES.map((l) => [localeSegment(l), LOCALE_INFO[l].hreflang])),
      },
      // Every URL carries ~50 hreflang alternates: keep each file a few MB
      entryLimit: 1000,
      serialize(entry) {
        const item = {
          ...entry,
          url: canonicalUrl(entry.url),
          links: entry.links?.map((link) => ({ ...link, url: canonicalUrl(link.url) })),
        };
        // Prerendered gallery profiles come from the build output (/x/) and
        // customPages (/x): list each canonical URL once
        if (listedUrls.has(item.url)) return undefined;
        listedUrls.add(item.url);
        if (
          galleryUrls.has(item.url) ||
          dailyPages.has(item.url.replace(/\/$/, '')) ||
          languagePage.test(item.url)
        ) {
          return { ...item, lastmod: buildTime, changefreq: ChangeFreqEnum.DAILY };
        }
        return item;
      },
    }),
    ...(enableSentry
      ? [
          sentry({
            project: 'javascript-astro',
            // Sentry org slug predates the project rename; the auth token is
            // scoped to it, so a different value is ignored with a warning
            org: 'hiring-github-readme',
            authToken: process.env.SENTRY_AUTH_TOKEN,
            telemetry: false,
            sourcemaps: {
              // Default with the Vercel adapter is {.vercel,dist}/**/*: the
              // second upload pass re-reads server chunks the adapter copied
              // into .vercel/output without maps, plus traced node_modules,
              // producing "no sourcemap found" warnings.
              // Astro 7 builds the prerender environment first, into the dot
              // directory dist/server/.prerender, which `**` doesn't match:
              // that pass found nothing ("Didn't find any matching sources")
              assets: ['./dist/**/*', './dist/server/.prerender/**/*'],
              // Deleting after each pass makes the next pass see mapless
              // chunks; public client maps are removed once in build:done
              filesToDeleteAfterUpload: [],
            },
          }),
          removeClientSourcemaps(),
        ]
      : []),
  ],

  vite: {
    plugins: [tailwindcss()],
    build: {
      target: 'es2022',
    },
  },
});
