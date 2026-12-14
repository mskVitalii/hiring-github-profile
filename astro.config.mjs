// @ts-check
import react from '@astrojs/react';
import sitemap, { ChangeFreqEnum } from '@astrojs/sitemap';
import vercel from '@astrojs/vercel';
import sentry from '@sentry/astro';
import tailwindcss from '@tailwindcss/vite';
import { defineConfig } from 'astro/config';
import fs from 'node:fs/promises';
import { GALLERY } from './src/lib/gallery.ts';

const site = 'https://hiring-github-profile.vercel.app';
// Gallery profiles are server-rendered on demand, so list them explicitly
const galleryPages = GALLERY.flatMap((group) =>
  group.profiles.flatMap((profile) => [
    `${site}/${profile.login}`,
    `${site}/ru/${profile.login}`,
  ]),
);

// Gallery scans refresh at least daily and every deploy rebuilds the shell,
// so the build time is an honest lower bound for "last modified"
const buildTime = new Date().toISOString();
const galleryUrls = new Set(galleryPages);
// Pages that list gallery data, rebuilt with it
const dailyPages = new Set([site, `${site}/ru`, `${site}/developers`, `${site}/ru/developers`]);
// /languages and /languages/<slug> (+ /ru/...): prerendered from the same scans.
// The language pages exist only in builds with the gallery sweep, so the
// sitemap picks them up from the build output instead of a fixed list
const languagePage = /^https:\/\/[^/]+(\/ru)?\/languages(\/[a-z0-9-]+)?\/?$/;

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
      // hreflang alternates (xhtml:link) between /x and /ru/x
      i18n: { defaultLocale: 'en', locales: { en: 'en-US', ru: 'ru-RU' } },
      serialize(item) {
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
