# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Commands

```bash
npm run dev      # dev server (localhost:4321)
npm run build    # static build → dist/
npm run preview  # preview dist/
npm run test     # run vitest tests (vitest run)
```

No linter script exists.

## Architecture

**Astro SSR site** (`output: 'server'`) deployed to Vercel. The entire UI is a single page — one Astro shell (`src/layouts/Layout.astro`) with one React island (`<App client:idle />`).

There is a thin server-side layer: OAuth auth routes (`src/pages/api/auth/`) and a proxied scan endpoint (`src/pages/api/scan.ts`) that run on Vercel serverless. When the user is not using OAuth, all GitHub API calls happen in the browser.

Build and install on Vercel use **bun** (`vercel.json` specifies `bun run build` / `bun install --frozen-lockfile`).

### Data flow

1. User enters a GitHub username (or clicks a profile in the gallery) → `App.tsx` calls `scanUser()` from `src/lib/github.ts` **or** `scanWithOAuthSession()` which calls `/api/scan`
2. `scanUser()` fetches the user + non-fork repos, ranks them (`rankRepos`: active → stars → last push), then gathers signals per repo:
   - **Basic (no token)**: primary language + topics, plus the root manifest for the primary language fetched from `raw.githubusercontent.com` (does not count against the REST rate limit)
   - **Deep (token)**: language breakdown (top 80 repos), recursive file tree (top 40), nested manifests and docker compose files via raw
   - A rate-limit hit mid-scan degrades to a partial result with `warnings` instead of failing
3. `detectRepoTechs()` in `src/lib/detect.ts` turns signals into techs, strongest first: manifests → linguist languages (≥5% share) → file patterns → compose images → topics/description (whole-word only). Programming languages come **only** from linguist data. Ecosystem-bound frameworks are attributed to a language (`React → TypeScript`) and topic/description matches are dropped when that language is absent
4. `aggregateSkills()` merges repos into `SkillCategory[]`; `ScanResult.repos` keeps per-repo techs with their sources
5. `ProfileEditor` holds README settings (`localStorage` `hgp_settings_v2`) and per-profile selection — hidden skills, custom skills, excluded repos (`hgp_profile_v2_<login>`)
6. `generateMarkdown(result, settings, selection)` in `src/lib/markdown.ts` builds the README: skill badges, projects (once each with stack, or under each skill), list/table layouts

GitHub API responses and parsed manifests are cached in `localStorage` for 1 hour (`gh2_` prefix).

### Gallery profiles (pre-scanned, CDN-cached)

Profiles listed in `src/lib/gallery.ts` are scanned on the server by `getProfileScan()` (`src/lib/profileCache.ts`, top 100 repos, deep mode when `GITHUB_TOKEN` is set) and cached with `Cache-Control: s-maxage=86400, stale-while-revalidate=604800` (fresh for a day, served stale up to a week while revalidating), plus an in-memory cache per instance and an optional shared store (`src/lib/scanStore.ts`, Upstash Redis REST, `hgp:scan:v1:<login>`). The store survives deploys, so a cold CDN reads scans from it instead of re-scanning GitHub: fresh for a day, then rescanned; a stale stored scan is served if the rescan fails or is partial. Only complete scans are stored; without credentials the store is a no-op.

- Server scans use reduced deep limits (30 language / 20 tree repos) so a cold CDN doesn't burn the token quota. A rejected or rate-limited token falls back to an unauthenticated scan; a failed scan falls back to the instance's last good result. Partial scans (warnings) get `PARTIAL_CACHE_CONTROL` (5 min); errors map to 404 / 503 (rate limit) / 502
- **Production builds prerender gallery profiles** (`src/pages/[login].astro`, `getStaticPaths` → `scanGalleryForPrerender()` in `src/lib/prerenderGallery.ts`, 6 scans in parallel through `getProfileScan`, so the shared store is reused). Static HTML on the CDN: no scan on the click path. Only complete scans are prerendered; partial/failed profiles are left out and fall through to the SSR route. Prerendered routes win over `[username].astro` (Vercel serves the filesystem first). Gated by `VERCEL_ENV=production`, overridable with `PRERENDER_GALLERY=true|false`; preview builds skip it. Data is as fresh as the last production build. Both routes render `src/components/ProfileView.astro`
- `/:username` (SSR, `[username].astro`) for a gallery login server-renders the finished result (`<App initialResult>`), with SEO title/description from top skills and `ProfilePage` JSON-LD. `UserCard`/`ProfileEditor`/`ProfileAbout` use `preloadableLazy`; `App.tsx` awaits `preloadResultViews()` at module level on the server and in the browser when the page has a server-rendered result (`[data-scan-results]`), and renders loaded views **without** a Suspense boundary (`ResultViews`). Otherwise React 19 streams the big boundary as "Loading results…" + a script swap, and on the client drops the server HTML for the fallback when the first state update lands before the views load — the whole profile collapsed and came back on every visit. `usePersistentState` applies `localStorage` after hydration to avoid mismatches. `App.ssr.test.tsx` guards all of this
- **No layout shift**: images get their box before they load — the stack card from `stackCardHeight()` (same layout code as the SVG) in `StackCardPanel` and the README preview, shields.io badges from an estimated size (`badgeSize()` in `MarkdownPreview`), avatars with width/height. Labels that change after hydration (`Checking…` → login button, token button) use `StableLabel` (as wide as the widest variant) so the row doesn't rewrap. Check with a `layout-shift` PerformanceObserver in Playwright (desktop and a throttled phone)
- Gallery cards and searches for gallery logins are full navigations to the SSR page (hover prefetch via `data-astro-prefetch`); if `/api/profile` fails on the client, `App` falls back to a browser scan
- `/api/profile/:login` returns the same JSON for in-app navigation; non-gallery logins get 404 so the server token can't be spent on arbitrary users
- Gallery URLs are added to the sitemap in `astro.config.mjs`, with `lastmod` = build time for them and `/`
- **The sitemap lists only canonical URLs**: `serialize` in `astro.config.mjs` strips the trailing slash Astro gives prerendered directories (`/de/developers/` → `/de/developers`, also in hreflang links; only `/` and `/<locale>/` keep it, as `localePath()` does) and lists each URL once. Search Console reported the slash URLs as "Alternate page with proper canonical tag". Both forms are served (no redirect); canonical tags and links use the slashless one
- A gallery profile whose SSR scan fails answers **503 + `Retry-After: 600`** (noindex, 60 s CDN cache), not a 200 empty shell: the shell has generic metadata, identical for every profile and locale, and got crawled as thin/duplicate. People still get the app's browser-scan fallback
- YouTube subscriber counts in `gallery.ts` are a manual snapshot (date in the comment)

### Embeddable stack card (`/card/<login>.svg`)

A README image that links back to the site (growth/backlinks): `[![Tech stack](https://hiring-github-profile.vercel.app/card/<login>.svg)](https://hiring-github-profile.vercel.app/<login>)`. `src/lib/stackCard.ts` (pure, tested) builds `CardData` from a scan — **archived repos are left out** of languages, techs, stars and the repo count (`withoutArchived`) — and draws the SVG: 495 px wide, avatar embedded as a data URL (GitHub's camo won't load external images inside an SVG), name, `@login · N repos · ★ stars`, top languages with bars (byte share on deep scans, repo counts on basic), up to 10 framework/tool chips, `hiring-github-profile.vercel.app` + brand in the footer. System font stack, no fonts/scripts/external refs; all user text goes through `escapeXml` (also strips XML-invalid chars) and `fitText` (estimated widths, CJK/emoji wide, never splits graphemes). Query: `theme=dark|light|auto` (default dark; `auto` = `prefers-color-scheme` inside the SVG), `hide=a,b` (lower-cased names), `langs=0..8` (default 5). English only, like og:image.

- Route `src/pages/card/[login].svg.ts`: **SSR for every login, gallery included** (not prerendered: a static file would ignore `?theme`/`?hide`). Always answers with a drawable SVG: invalid/unknown login → "User not found" SVG with 404; any failure → "temporarily unavailable" SVG with 200 and a 2-minute cache. Never a 5xx image
- Data/cost (`src/lib/stackCardService.ts`, `getCardData()` never throws): CDN `CARD_CACHE_CONTROL` (`max-age=3600, s-maxage=86400, stale-while-revalidate=604800`) → bounded per-instance memory → shared store `hgp:card:v2:<login>` (compact card data incl. avatar; fresh for a day, kept 30 days as a fallback; separate from `hgp:scan:v1:`) → GitHub. Gallery logins reuse `getProfileScan` (whose store entries the production build's prerender sweep writes, so normally no GitHub calls). Everyone else: **basic scan on the server `GITHUB_TOKEN`** (`scanUser(..., { deep: false, repoPages: 1, manifestLimit: 15 })`: user + first 100 repos = 2 API requests + root manifests via raw), never deep; rejected/exhausted token → retry unauthenticated. Query variants are separate CDN entries but share the memory/store layers, so cost is per login per day. Stale stored card on failure or partial scan (`CARD_RETRY_CACHE_CONTROL`, 10 min); only complete scans are stored
- In the app: `StackCardPanel` (above the README preview) shows the live card and copy-ready Markdown (theme select) / HTML (`<picture>` that follows the viewer's GitHub theme) snippets; `MarkdownSettings.showCard` (**default on**: the card is the growth loop, and like the footer credit it is one click to turn off) puts the card under the README title; skills hidden in the editor are passed as `?hide=` (`cardQuery()`). `MarkdownPreview` renders `/card/*.svg` images full width instead of badge height

### Auth modes

| Mode | Token source | Scan execution |
|---|---|---|
| No token | — | Client-side; only primary language + topics (~1–3 requests) |
| PAT | `localStorage` (via `src/lib/token.ts`) | Client-side; full language + file-tree scan. `TokenInput` links to a **fine-grained** token (public repos, read-only, no permissions) — never preselect classic `public_repo`, it grants write access |
| GitHub OAuth | httpOnly cookie (`gh_oauth_token`) | Server-side via `/api/scan`; same full scan |

An expired/revoked token (GitHub 401 → `BadTokenError`) is dropped, not retried: a PAT is removed from `localStorage` (`clearToken` fires `TOKEN_CLEARED_EVENT` so `TokenInput` updates), `/api/scan` clears the OAuth cookies and answers 401 `code: 'token_expired'`; `App` shows a dismissible notice and falls back to a basic scan. The server `GITHUB_TOKEN` can't be removed from code: on 401 gallery scans fall back to unauthenticated and log it.

OAuth flow: `GET /api/auth/login` → GitHub → `GET /api/auth/callback` (exchanges code, sets cookie) → redirect home with `?auth=github`. `GET /api/auth/session` returns the current session state. `POST /api/auth/logout` clears the cookie.

### i18n (53 locales)

English is the default with no prefix; every other locale lives under `/<lowercase code>/` (`/ru/`, `/zh-cn/torvalds`, `/de/developers`, `/ja/torvalds.md`). Locales: en, ru, all other EU official languages, uk, be, nb, is, sr (Cyrillic), bs, mk, sq, ca, and zh-CN, zh-TW, ja, ko, hi, bn, ur, ar, id, ms, vi, th, fa, tr, mr, te, ta, pa, fil. `pt` uses Brazilian wording, `es` neutral international Spanish.

- **`src/i18n/index.ts`**: `LOCALES` and `LOCALE_INFO` (native name, Intl tag, hreflang, og:locale, `dir`), `localePath()`/`splitLocale()`/`localeFromSegment()`, `localeStaticPaths()`, and Intl helpers: `fmt(template, vars)` (`{placeholders}`; a value ending in "." swallows the template's next "."), `plural(locale, n, forms)` (`Intl.PluralRules` categories, `{n}` = formatted number), `formatNumber`, `formatList`, `formatMonth`/`formatDay` (UTC). Intl tags pin the numbering system where Node and browsers could disagree (`ar-u-nu-latn`, `fa-…-arabext`, `bn-…-beng`, …) so SSR text hydrates unchanged.
- **Messages**: one module per locale, `src/i18n/messages/<code>.ts`, `satisfies Messages` (`messages/types.ts`; English `en.ts` is the reference). Plain data only — strings with `{placeholders}`, plural objects, `<b>…</b>` rendered by `rich()` — so they can be island props. `app` = everything the React island needs (UI, gallery group titles/taglines/native names, category names, profile sentence templates); `site` = server-only page metadata, `/developers`, Markdown. `messages/index.ts` (`getMessages`, `getAppMessages`, `import.meta.glob`) is the server registry: import it only from Astro pages / server code. Pages pass `messages={getAppMessages(locale)}` to `<App>`, so the browser receives one locale (~10 KB). Components read `useMessages('section')` / `useI18n()` (`src/i18n/react.tsx`). `scripts/i18n-preview.ts <code>` (bun) prints a locale's profile sentences for proofreading. The generated README stays English.
- **Profile text** (`profileText.ts`) only chooses sentences; word order and case are in each locale's `profile` templates (`{name}` is always inserted undeclined, so templates keep it in the nominative). `{taglineLower}` lowercases a tagline's first letter only when it starts with a translated word, not a product name. Names stay as in `gallery.ts` unless a well-known native spelling exists (`gallery.names`).
- **Routes**: English pages in `src/pages/`; every other locale through `src/pages/[locale]/` (`getStaticPaths` over non-default locales for `index`, `developers`; `[login].astro`/`[login].md.ts` for prerendered profiles; `[username].astro` SSR for the rest — it 404s unknown locale segments and 301s `/en/x` and mixed-case segments to the canonical URL).
- **Which profiles are prerendered** (`PRERENDERED_PROFILE_LOCALES` in `src/lib/prerenderGallery.ts`: en, es, pt, fr, de, ru, ja, zh-CN, ko, ar). A prerendered profile page inlines its scan as island props (~120 KB real, up to ~330 KB for a 100-repo deep scan), so 77 profiles × 53 locales would be ~0.5–1.3 GB of static output; the subset is ~10× smaller and the build stays ~20 s. The other locales render the same profile page via `[locale]/[username].astro` from the cached scan (memory / shared store, no extra GitHub requests) with the same `profileCacheControl` CDN headers, so after the first request per day they are CDN hits too. `.md` profiles exist only for the prerendered locales (`markdown` prop of `ProfileView` controls the `text/markdown` link; `llms.txt` lists every language's `/developers` and a sample `.md` where it exists). Every locale's `/`, `/developers`, `/languages`, `/languages/<slug>` and its `.md` are prerendered (small: no inlined scan). All locales read the same memoized build-time sweep: one scan per profile per build.
- **SEO plumbing**: `Layout` sets `<html lang dir>` (`ar`, `fa`, `ur` are RTL — use logical CSS: `ms-/me-/ps-/pe-/text-start/border-s`), canonical, `hreflang` for every locale + `x-default` (English), `og:locale` + alternates. `astro.config.mjs` builds the sitemap `i18n` map and `customPages` (every gallery profile in every locale) from `LOCALES`, drops the duplicate trailing-slash URLs of prerendered profiles and splits files at 1000 URLs (each URL carries ~50 alternates). Footer language switcher: `LanguageSwitcher.tsx` (`<select>` of native names). Pages that exist only in English pass `translations={['en']}`.
- **To add a locale**: an entry in `LOCALES` + `LOCALE_INFO`, a `src/i18n/messages/<code>.ts` (TypeScript and `i18n.test.ts` check keys, taglines, group titles and placeholders against English), proofread with `bun scripts/i18n-preview.ts <code>`; routes, sitemap, hreflang and switcher follow. Add it to `PRERENDERED_PROFILE_LOCALES` only if it should be static.

### Content for search engines and AI assistants

Everything here is derived from scans by `profileFacts()` (`src/lib/profileFacts.ts`) and worded by `src/lib/profileText.ts` (summary, FAQ — sentences name the person and the source, no pronouns, so they can be quoted alone):
- Profile pages: `ProfileSummary` / `ProfileDetails` (`src/components/ProfileAbout.tsx`) inside the island, so they are in the SSR HTML and also appear after a browser scan; JSON-LD `ProfilePage` (with `dateModified` = `scannedAt`, `subjectOf` repos), `FAQPage`, `BreadcrumbList`; `<link rel="alternate" type="text/markdown">`
- `/developers` (+ `/<locale>/developers`): every gallery profile with known-for, main languages, popular projects, and an index by language (`src/lib/developerIndex.ts`); `CollectionPage` JSON-LD
- `/<login>.md`, `/<locale>/<login>.md` (prerendered locales): the profile as Markdown; `/llms.txt` (llmstxt.org index) and `/llms-full.txt` (all profiles) — `src/lib/profileMarkdown.ts`
- `/languages/<slug>` (+ `/<locale>/…` in every locale, + `.md`): "Famous Rust programmers" — one page per language that `MIN_DEVELOPERS_PER_LANGUAGE` (2) gallery developers have among their top `TOP_LANGUAGES_PER_DEVELOPER` (3) languages. `languagePages()` (`src/lib/languageIndex.ts`, pure, tested; also behind `byLanguage()` on /developers) ranks developers by the language's share of their code (basic scans: position, then repo count), lists their most-starred repos written in it (`ProfileFacts.languageRepos`: primary language or ≥25% of the repo's code, `repoWrittenIn`) and co-occurring related languages. Slugs come only from `languageSlug()` (`src/lib/languageSlug.ts`: C++ → `c-plus-plus`, C# → `c-sharp`) — changing its output breaks indexed URLs. All page text is in each locale's messages (`site.languages`, worded by `src/lib/languageText.ts`); views `LanguageView.astro` / `LanguagesIndexView.astro`, Markdown `src/lib/languageMarkdown.ts`. JSON-LD: `CollectionPage` + `ItemList` of `Person` (`knowsAbout` the language), `BreadcrumbList`. `/languages` is linked from /developers (its by-language headings link to the pages), the app footer, and prerendered profile pages (`languagePages` prop: name → slug, through `App` to `ProfileSummary`; SSR/browser scans get no links). Without the sweep no language pages are emitted (`getStaticPaths` → `[]`), `/languages` renders a `noindex` notice and llms.txt omits the section. The sitemap picks the pages up from the build output (`languagePage` regex in `astro.config.mjs` sets lastmod)
- All of these are prerendered from the same memoized build-time sweep (`scanGalleryForPrerender`); without it (preview/local builds) `/developers` and `llms.txt` list the gallery without scan data and no `.md` pages are emitted
- Social preview images (`og:image`/`twitter:image`, 1200×630 PNG): `/og/<login>.png` (`src/pages/og/[login].png.ts`) for every prerendered gallery profile and `/og/developers.png`. `ogCardData()` (`src/lib/ogCard.ts`, pure, tested) picks what goes on the card — gallery English name/tagline, top 4 languages with share bars (repo counts on basic scans), most-starred repo, totals; text the font can't draw (CJK, emoji) falls back to the login or is dropped. `src/lib/ogImage.tsx` renders it at build time with satori + `@resvg/resvg-js` (vendored Inter in `src/assets/fonts/`, avatar fetched small and embedded, initials on failure), 4 at a time, in one memoized sweep (`renderGalleryOgImages`) over `scanGalleryForPrerender`. The image is **locale-neutral** (Latin text only): one PNG serves every locale — never put translated text in it. A failed render skips that profile: `[login].astro` passes `ogImage` to `ProfileView` → `Layout` only for images that rendered, otherwise (and on SSR routes) the default `public/og-image.png`. `/og/developers.png` falls back to text only without scans, and to the default image if rendering fails. Only prerendered routes import `ogImage.tsx`, so the native resvg binary stays out of the serverless function
- `robots.txt` explicitly allows AI crawlers; `ScanResult.scannedAt` (stored scans get it from the store timestamp)

### URL routing

Profiles are addressable via path (`/:username`) or query param (`?u=username`). On scan, the URL is rewritten with `history.replaceState`. The base URL is injected at build time via `data-base-url` on `<body>` and read as `window.__BASE_URL__`.

### Key source files

| Path | Purpose |
|---|---|
| `src/components/App.tsx` | Root React island; orchestrates auth, scan, results, gallery |
| `src/components/ProfileEditor.tsx` | Owns README settings/selection state; wires the editor components |
| `src/components/SkillsList.tsx` | Detected skills; click toggles a skill out of the README |
| `src/components/CustomizePanel.tsx` | README options + "add a skill" |
| `src/components/ProjectPicker.tsx` | Include/exclude repos |
| `src/components/MarkdownPreview.tsx` | Preview/raw markdown, copy, post-copy popup, safe GFM renderer |
| `src/components/Gallery.tsx` | Famous developers grid (data in `src/lib/gallery.ts`) |
| `src/lib/profileCache.ts`, `src/lib/scanStore.ts` | Server-side cached scans for gallery profiles; shared Redis store |
| `src/pages/api/profile/[login].ts` | CDN-cached JSON scan for gallery profiles |
| `src/components/SearchBar.tsx`, `TokenInput.tsx`, `GitHubLoginButton.tsx` | Username input, PAT and OAuth controls |
| `src/lib/catalog/` | **Single source of truth for techs**: category, ecosystem languages, linguist names, topics, keywords, deps, file patterns, compose regex, implications, badge |
| `src/lib/detect.ts` | Pure detection + aggregation + repo ranking |
| `src/lib/manifests.ts` | Parsers for package.json, go.mod, pyproject/requirements, Cargo, Gemfile, composer, pubspec, pom/gradle, csproj, mix.exs |
| `src/lib/github.ts` | GitHub REST/raw client and `scanUser()` orchestration |
| `src/lib/markdown.ts` | `generateMarkdown()`, `visibleCategories()`, `skillLabel()` |
| `src/lib/settings.ts` | `MarkdownSettings`, `ProfileSelection` and defaults |
| `src/lib/types.ts` | Shared types (`ScanResult`, `RepoInfo`, `Skill`, …) |
| `src/i18n/`, `src/lib/gallery.i18n.ts` | Locales, Intl helpers, per-locale messages, React locale context; localized gallery |
| `src/lib/profileFacts.ts`, `profileText.ts`, `profileMarkdown.ts`, `developerIndex.ts` | Facts from a scan → summary/FAQ text, Markdown, llms.txt, /developers data |
| `src/lib/languageIndex.ts`, `languageSlug.ts`, `languageText.ts`, `languageMarkdown.ts` | Language landing pages (/languages, /languages/<slug>): selection/ranking, slugs, texts (templates in messages), Markdown |
| `src/lib/ogCard.ts`, `src/lib/ogImage.tsx`, `src/pages/og/` | Social preview images: card data (pure) and build-time PNG rendering |
| `src/lib/stackCard.ts`, `src/lib/stackCardService.ts`, `src/pages/card/[login].svg.ts`, `src/components/StackCardPanel.tsx` | Embeddable README stack card: SVG (pure), cached data loading, route, in-app preview + snippets |
| `src/lib/*.test.ts`, `src/components/App.ssr.test.tsx` | Vitest tests for detection, manifests, markdown, profile cache, SSR + hydration (happy-dom) |
| `src/pages/api/scan.ts` | Server-side scan proxy (requires OAuth cookie) |
| `src/pages/api/auth/*` | OAuth login / callback / session / logout |

### Adding new technology detection

Add one `TechDef` entry to the right file in `src/lib/catalog/`:

- `langs` — ecosystem languages (omit for language-agnostic tools like Docker); required for anything that only exists in one ecosystem, otherwise topics like `gin` leak into unrelated repos
- `deps` — package names per ecosystem (`'@nestjs/*'` prefix match) — the most reliable signal
- `files` / `compose` — tree path regexes (paths are lower-cased) and compose image regex
- `topics` — exact GitHub topic slugs; `keywords` — only unambiguous whole-word phrases for descriptions
- `implies`, `badge` (`[color, simple-icons slug, logoColor]`)

Add a test case in `src/lib/detect.test.ts` for anything with a false-positive risk.

## Environment variables

| Variable | Used in | Purpose |
|---|---|---|
| `GITHUB_CLIENT_ID` | `src/pages/api/auth/login.ts`, `callback.ts` | GitHub OAuth App client ID |
| `GITHUB_CLIENT_SECRET` | `src/pages/api/auth/callback.ts` | GitHub OAuth App client secret (server-only) |
| `GITHUB_TOKEN` | `src/lib/profileCache.ts`, `src/lib/stackCardService.ts`, `src/lib/ssrProfile.ts` | Optional server token: deep scans for gallery profiles, basic scans for stack cards, higher rate limit for profile metadata |
| `KV_REST_API_URL`, `KV_REST_API_TOKEN` (or `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN`) | `src/lib/scanStore.ts` | Optional Upstash Redis for the shared gallery scan store and stack card store (set by Vercel's Upstash integration) |
| `PRERENDER_GALLERY` | `src/lib/prerenderGallery.ts` | `true`/`false` overrides whether the build prerenders gallery profiles (default: production builds only) |
| `PUBLIC_SENTRY_DSN` | `sentry.client.config.js` | Sentry DSN (browser-accessible) |
| `ENABLE_SENTRY` | `astro.config.mjs` | Gates `@sentry/astro` integration at build time (`true`/`false`) |
| `SENTRY_AUTH_TOKEN` | `astro.config.mjs` | Sentry source map upload (build-time only, never goes to browser) |
| `PUBLIC_GA_ID` | `src/layouts/Layout.astro` | Google Analytics 4 ID (optional) |

Sentry is enabled only when `ENABLE_SENTRY=true`. Astro 7 builds three Vite environments (prerender → `dist/server/.prerender`, ssr, client); `sourcemaps.assets` lists the dot directory explicitly because `**` skips it. `astro.config.mjs` sets `SENTRY_CLI_NO_TELEMETRY=1`: the in-process sentry CLI otherwise adds a SIGTERM listener per upload step on Vercel (MaxListenersExceededWarning). The `sentry.server.config.js` exists for completeness but carries minimal logic since the only true server-side code is the thin auth/scan API layer.
