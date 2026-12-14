import { Suspense, useCallback, useEffect, useState } from 'react';
import { trackAnalyticsEvent } from '../lib/analytics';
import {
  EMPTY_OAUTH_SESSION,
  type OAuthSession,
  type TokenSource,
} from '../lib/auth';
import type { ScanProgress } from '../lib/github';
import { parseUsername } from '../lib/username';
import { clearToken, getToken } from '../lib/token';
import type { ApiErrorResponse, ScanResult } from '../lib/types';
import { isGalleryLogin } from '../lib/gallery';
import { LOCALES, LOCALE_NAMES, localePath, splitLocale, type Locale } from '../i18n';
import { LocaleProvider, useStrings, type Dictionary } from '../i18n/react';
import Gallery from './Gallery';
import ProgressBar from './ProgressBar';
import SearchBar from './SearchBar';

import { preloadableLazy } from './preloadableLazy';

// Split out of the landing page bundle, but rendered inline on the server
const UserCard = preloadableLazy(() => import('./UserCard'));
const ProfileEditor = preloadableLazy(() => import('./ProfileEditor'));
const ProfileSummary = preloadableLazy<{ result: ScanResult; languagePages?: Record<string, string> }>(() =>
  import('./ProfileAbout').then((m) => ({ default: m.ProfileSummary })),
);
const ProfileDetails = preloadableLazy<{ result: ScanResult }>(() =>
  import('./ProfileAbout').then((m) => ({ default: m.ProfileDetails })),
);
/** Load the result views; on the server, before any request renders */
export const preloadResultViews = () =>
  Promise.all([
    UserCard.preload(),
    ProfileEditor.preload(),
    ProfileSummary.preload(),
    ProfileDetails.preload(),
  ]);
if (import.meta.env.SSR) void preloadResultViews();

type AnalyticsConsent = 'granted' | 'denied' | null;

declare global {
  interface Window {
    __BASE_URL__?: string;
    va?: (...args: any[]) => void;
    setAnalyticsConsent?: (granted: boolean) => void;
  }
}

function getInitialUsernameFromLocation(): string {
  if (typeof window === 'undefined') return '';

  const params = new URLSearchParams(window.location.search);
  const fromQuery = params.get('u')?.trim();
  if (fromQuery) return fromQuery;

  // /torvalds and /ru/torvalds both name the profile `torvalds`
  const { path } = splitLocale(window.location.pathname);
  return path.split('/').filter(Boolean)[0] ?? '';
}

function sendGaPageView(path: string): void {
  if (typeof window === 'undefined') return;
  trackAnalyticsEvent('page_view', {
    page_location: window.location.href,
    page_path: path,
    page_title: document.title,
  });
}

function sendVercelPageView(path: string): void {
  if (typeof window === 'undefined') return;
  if (typeof window.va !== 'function') return;

  window.va('pageview', {
    page_path: path,
    path,
    route: path,
  });
}

function profilePath(username: string, locale: Locale): string {
  return localePath(locale, `/${encodeURIComponent(username.trim())}`);
}

function setCanonicalProfilePath(username: string, locale: Locale): void {
  if (typeof window === 'undefined') return;
  if (!username.trim()) return;

  const targetPath = profilePath(username, locale);
  const currentPath = window.location.pathname;

  if (currentPath === targetPath && !window.location.search) return;

  window.history.replaceState({}, '', targetPath);
  sendGaPageView(targetPath);
  sendVercelPageView(targetPath);
}

function setProfilePageTitle(title: string): void {
  if (typeof document === 'undefined') return;
  document.title = title;
}

function getInitialConsent(): AnalyticsConsent {
  if (typeof window === 'undefined') return null;
  const value = window.localStorage.getItem('ga_consent');
  return value === 'granted' || value === 'denied' ? value : null;
}

function updateAnalyticsConsent(granted: boolean): AnalyticsConsent {
  if (
    typeof window !== 'undefined' &&
    typeof window.setAnalyticsConsent === 'function'
  ) {
    window.setAnalyticsConsent(granted);
  } else if (typeof window !== 'undefined') {
    window.localStorage.setItem('ga_consent', granted ? 'granted' : 'denied');
  }

  return granted ? 'granted' : 'denied';
}

function getTokenSource(
  personalToken: string | null,
  oauthSession: OAuthSession,
): TokenSource {
  if (personalToken) return 'pat';
  if (oauthSession.authenticated) return 'oauth';
  return 'none';
}

async function fetchOAuthSession(): Promise<OAuthSession> {
  try {
    const response = await fetch('/api/auth/session', {
      credentials: 'same-origin',
    });

    if (!response.ok) return EMPTY_OAUTH_SESSION;

    return (await response.json()) as OAuthSession;
  } catch {
    return EMPTY_OAUTH_SESSION;
  }
}

function consumeGithubAuthFlag(): boolean {
  if (typeof window === 'undefined') return false;

  const params = new URLSearchParams(window.location.search);
  const isGithubAuthRedirect = params.get('auth') === 'github';

  if (!isGithubAuthRedirect) return false;

  params.delete('auth');
  const nextSearch = params.toString();
  const nextUrl = `${window.location.pathname}${nextSearch ? `?${nextSearch}` : ''}${window.location.hash}`;
  window.history.replaceState({}, '', nextUrl);

  return true;
}

/** The stored PAT or OAuth session was rejected by GitHub */
class TokenExpiredError extends Error {}

async function scanWithOAuthSession(
  username: string,
  includeArchived: boolean,
): Promise<ScanResult> {
  const params = new URLSearchParams({
    username,
    includeArchived: String(includeArchived),
  });
  const response = await fetch(`/api/scan?${params.toString()}`, {
    credentials: 'same-origin',
  });

  if (!response.ok) {
    const data = (await response
      .json()
      .catch(() => null)) as ApiErrorResponse | null;
    if (data?.code === 'token_expired') throw new TokenExpiredError(data.error);
    throw new Error(data?.error || 'GitHub OAuth scan failed');
  }

  return (await response.json()) as ScanResult;
}

async function fetchGalleryScan(username: string): Promise<ScanResult> {
  const response = await fetch(`/api/profile/${encodeURIComponent(username)}`);
  if (!response.ok) {
    const data = (await response.json().catch(() => null)) as ApiErrorResponse | null;
    throw new Error(data?.error || 'Failed to load profile');
  }
  return (await response.json()) as ScanResult;
}

const STRINGS = {
  en: {
    subtitle:
      'Enter a GitHub username or profile URL to extract developer skills and technologies.',
    pageTitle: (name: string) => `${name} - GitHub Skills Scanner`,
    loadingResults: 'Loading results...',
    somethingWrong: 'Something went wrong',
    patExpired:
      'Your GitHub token expired or was revoked, so it was removed. Showing a basic scan — add a new token for the full one.',
    oauthExpired:
      'Your GitHub login expired or was revoked. Showing a basic scan — sign in again for the full one.',
    dismiss: 'Dismiss',
    dataFrom: 'Data from',
    githubApi: 'GitHub API',
    rateLimit: 'Rate limit: 60 requests/hour without token.',
    likeIt: 'Like this tool?',
    starIt: 'Star it on GitHub',
    recommend: 'Recommend to a friend',
    linkCopied: 'Link copied',
    shared: 'Shared',
    shareText: (url: string) =>
      `Generate a tech-stack README from your GitHub profile.\n\n${url}`,
    privacy: 'Privacy Policy',
    cookies: 'Manage Cookies',
    developers: 'Famous developers',
    languages: 'Programming languages',
    language: 'Language',
    consent: 'I use Google Analytics to understand product usage and improve the scanner. Read the',
    decline: 'Decline',
    accept: 'Accept',
  },
  ru: {
    subtitle:
      'Введите логин или ссылку на профиль GitHub, чтобы узнать навыки и технологии разработчика.',
    pageTitle: (name: string) => `${name} — GitHub Skills Scanner`,
    loadingResults: 'Загружаем результаты…',
    somethingWrong: 'Что-то пошло не так',
    patExpired:
      'Срок действия вашего GitHub-токена истёк или он был отозван, поэтому мы его удалили. Показываем базовый скан — добавьте новый токен для полного.',
    oauthExpired:
      'Вход через GitHub истёк или был отозван. Показываем базовый скан — войдите снова для полного.',
    dismiss: 'Закрыть',
    dataFrom: 'Данные из',
    githubApi: 'GitHub API',
    rateLimit: 'Лимит без токена: 60 запросов в час.',
    likeIt: 'Понравился сервис?',
    starIt: 'Поставьте звезду на GitHub',
    recommend: 'Посоветовать другу',
    linkCopied: 'Ссылка скопирована',
    shared: 'Отправлено',
    shareText: (url: string) =>
      `Сгенерируйте README со стеком технологий по профилю GitHub.\n\n${url}`,
    privacy: 'Политика конфиденциальности',
    cookies: 'Настройки cookie',
    developers: 'Известные разработчики',
    languages: 'Языки программирования',
    language: 'Язык',
    consent: 'Я использую Google Analytics, чтобы понимать, как используется сервис, и улучшать его. Подробнее —',
    decline: 'Отклонить',
    accept: 'Принять',
  },
} satisfies Dictionary<Record<string, string | ((arg: string) => string)>>;

interface AppProps {
  /** Pre-scanned profile rendered on the server (gallery profiles) */
  initialResult?: ScanResult | null;
  /** UI language, from the URL (/ru/...) */
  locale?: Locale;
  /** This page's path without the locale prefix (/torvalds) */
  initialPath?: string;
  /** Language name → slug of the /languages/<slug> pages in this build (prerendered pages only) */
  languagePages?: Record<string, string>;
}

export default function App({ locale = 'en', ...props }: AppProps) {
  return (
    <LocaleProvider locale={locale}>
      <ScannerApp {...props} locale={locale} />
    </LocaleProvider>
  );
}

function ScannerApp({
  initialResult = null,
  initialPath = '/',
  languagePages,
  locale,
}: AppProps & { locale: Locale }) {
  const s = useStrings(STRINGS);
  const [isHydrated, setIsHydrated] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [progress, setProgress] = useState<ScanProgress | null>(null);
  const [result, setResult] = useState<ScanResult | null>(initialResult);
  const [error, setError] = useState<string | null>(null);
  /** Non-blocking notice, e.g. an expired token was removed */
  const [notice, setNotice] = useState<string | null>(null);
  const [includeArchived, setIncludeArchived] = useState(true);
  const [token, setToken] = useState<string | null>(null);
  const [oauthSession, setOauthSession] =
    useState<OAuthSession>(EMPTY_OAUTH_SESSION);
  const [isAuthLoading, setIsAuthLoading] = useState(true);
  const [initialUsername, setInitialUsername] = useState('');
  const [hasAutoScanned, setHasAutoScanned] = useState(Boolean(initialResult));
  const [consent, setConsent] = useState<AnalyticsConsent>(null);
  const [shareStatus, setShareStatus] = useState<'idle' | 'copied' | 'shared'>(
    'idle',
  );

  const tokenSource = getTokenSource(token, oauthSession);
  const hasToken = tokenSource !== 'none';

  useEffect(() => {
    let isMounted = true;

    setIsHydrated(true);
    const savedToken = getToken();
    const usernameFromLocation = getInitialUsernameFromLocation();

    setToken(savedToken);
    setInitialUsername(usernameFromLocation);
    setConsent(getInitialConsent());

    void (async () => {
      const session = await fetchOAuthSession();
      if (!isMounted) return;

      setOauthSession(session);
      setIsAuthLoading(false);

      if (consumeGithubAuthFlag() && session.authenticated) {
        trackAnalyticsEvent('oauth_login_completed', {
          has_token: true,
          token_source: 'oauth',
        });
      }

      if (!usernameFromLocation && session.authenticated && session.login) {
        setInitialUsername(session.login);
      }
    })();

    return () => {
      isMounted = false;
    };
  }, []);

  const handleOAuthLogout = useCallback(async () => {
    const response = await fetch('/api/auth/logout', {
      method: 'POST',
      credentials: 'same-origin',
    });

    if (!response.ok) {
      const data = (await response
        .json()
        .catch(() => null)) as ApiErrorResponse | null;
      throw new Error(data?.error || 'Failed to disconnect GitHub');
    }

    const nextTokenSource = token ? 'pat' : 'none';

    setOauthSession(EMPTY_OAUTH_SESSION);
    trackAnalyticsEvent('oauth_logout', {
      has_token: nextTokenSource !== 'none',
      token_source: nextTokenSource,
    });
  }, [token]);

  const handleSearch = useCallback(
    async (input: string, trigger: 'navigate' | 'auto' = 'navigate') => {
      const username = parseUsername(input);
      if (!username) return;

      // Curated profiles have a server-rendered, CDN-cached page: open it
      // instead of fetching JSON, so the URL, title and markup are the real
      // SSR page (crawlable, instant on repeat visits)
      if (
        isGalleryLogin(username) &&
        trigger === 'navigate' &&
        getInitialUsernameFromLocation().toLowerCase() !== username.toLowerCase()
      ) {
        window.location.assign(profilePath(username, locale));
        return;
      }

      trackAnalyticsEvent('scan_started', {
        has_token: hasToken,
        include_archived: includeArchived,
        token_source: tokenSource,
        trigger: trigger === 'auto' ? 'auto' : 'search',
      });

      setIsLoading(true);
      setError(null);
      setResult(null);
      setProgress({ phase: 'user' });

      try {
        let scanResult: ScanResult;

        const galleryScan = isGalleryLogin(username)
          ? // Curated profiles are pre-scanned and cached on the CDN; if that
            // fails (server quota spent), scan from the browser below instead
            (setProgress({ phase: 'repos' }),
            await fetchGalleryScan(username).catch(() => null))
          : null;

        // The scanner stays out of the initial bundle
        const loadScanner = () => import('../lib/github');
        const basicScan = async () =>
          (await loadScanner()).scanUser(username, undefined, setProgress, {
            includeArchived,
          });

        if (galleryScan) {
          scanResult = galleryScan;
        } else if (token) {
          const { scanUser, BadTokenError } = await loadScanner();
          try {
            scanResult = await scanUser(username, token, setProgress, {
              includeArchived,
            });
          } catch (err) {
            if (!(err instanceof BadTokenError)) throw err;
            // Expired or revoked PAT: forget it and continue without it
            clearToken();
            setToken(null);
            setNotice(s.patExpired);
            trackAnalyticsEvent('token_expired', { token_source: 'pat' });
            scanResult = await basicScan();
          }
        } else if (oauthSession.authenticated) {
          setProgress({ phase: 'repos' });
          try {
            scanResult = await scanWithOAuthSession(username, includeArchived);
          } catch (err) {
            if (!(err instanceof TokenExpiredError)) throw err;
            // The server already dropped the session cookies
            setOauthSession(EMPTY_OAUTH_SESSION);
            setNotice(s.oauthExpired);
            trackAnalyticsEvent('token_expired', { token_source: 'oauth' });
            scanResult = await basicScan();
          }
        } else {
          scanResult = await basicScan();
        }

        const skillsDetected = scanResult.categories.reduce(
          (acc, category) => acc + category.skills.length,
          0,
        );

        trackAnalyticsEvent('scan_completed', {
          has_token: hasToken,
          include_archived: includeArchived,
          scanned_repos: scanResult.deepScannedRepos,
          scan_mode: scanResult.mode,
          token_source: tokenSource,
          total_repos: scanResult.totalRepos,
          skills_detected: skillsDetected,
        });

        setProfilePageTitle(
          s.pageTitle(scanResult.user.name?.trim() || scanResult.user.login),
        );
        setResult(scanResult);
        setCanonicalProfilePath(username, locale);
      } catch (err) {
        setError(err instanceof Error ? err.message : s.somethingWrong);
      } finally {
        setIsLoading(false);
        setProgress(null);
      }
    },
    [hasToken, includeArchived, locale, oauthSession.authenticated, s, token, tokenSource],
  );

  useEffect(() => {
    if (!isHydrated || !initialUsername || hasAutoScanned) return;
    setHasAutoScanned(true);
    void handleSearch(initialUsername, 'auto');
  }, [handleSearch, hasAutoScanned, initialUsername, isHydrated]);

  const handleRecommendApp = useCallback(async () => {
    if (typeof window === 'undefined') return;

    const basePath = localePath(locale, '/');
    const shareUrl = new URL(basePath, window.location.origin);
    shareUrl.searchParams.set('utm_source', 'friend_share');
    shareUrl.searchParams.set('utm_medium', 'referral');
    shareUrl.searchParams.set('utm_campaign', 'recommend_app');

    const shareUrlString = shareUrl.toString();
    const shareMessage = s.shareText(shareUrlString);

    try {
      if (typeof navigator.share === 'function') {
        await navigator.share({
          title: 'GitHub Skills Scanner',
          text: shareMessage,
          url: shareUrlString,
        });
        setShareStatus('shared');
        trackAnalyticsEvent('app_recommended', {
          method: 'share',
          share_url: shareUrlString,
        });
      } else {
        await navigator.clipboard.writeText(shareUrlString);
        setShareStatus('copied');
        trackAnalyticsEvent('app_recommended', {
          method: 'copy',
          share_url: shareUrlString,
        });
      }

      window.setTimeout(() => setShareStatus('idle'), 2500);
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') {
        return;
      }

      try {
        await navigator.clipboard.writeText(shareUrlString);
        setShareStatus('copied');
        trackAnalyticsEvent('app_recommended', {
          method: 'copy_fallback',
          share_url: shareUrlString,
        });
        window.setTimeout(() => setShareStatus('idle'), 2500);
      } catch {
        trackAnalyticsEvent('app_recommend_failed', {
          share_url: shareUrlString,
        });
      }
    }
  }, [locale, s]);

  const AppTitle = result ? 'p' : 'h1';
  // Locale-free path of this page, for the language switcher
  const pagePath = result ? `/${result.user.login}` : initialPath;

  return (
    <main className='min-h-screen flex flex-col'>
      {/* Header */}
      <header className='py-12 px-4 text-center'>
        {/* On a profile page the person's name is the h1 (in UserCard) */}
        <AppTitle className='text-3xl sm:text-4xl font-bold text-gh-text mb-2'>
          <span className='text-gh-accent'>GitHub</span> Skills Scanner
        </AppTitle>
        <p className='text-gh-text-secondary max-w-md mx-auto'>{s.subtitle}</p>
      </header>

      {/* Search */}
      <section className='px-4'>
        <SearchBar
          onSearch={handleSearch}
          isLoading={isLoading}
          hasToken={hasToken}
          includeArchived={includeArchived}
          onIncludeArchivedChange={setIncludeArchived}
          onTokenChange={setToken}
          oauthAuthenticated={oauthSession.authenticated}
          oauthLogin={oauthSession.login}
          onOAuthLogout={handleOAuthLogout}
          isAuthLoading={isAuthLoading}
          initialValue={initialUsername}
        />
      </section>

      {/* Progress */}
      {isLoading && progress && (
        <section className='px-4'>
          <ProgressBar progress={progress} />
        </section>
      )}

      {/* Notice */}
      {notice && (
        <div
          role='status'
          className='max-w-xl mx-auto mt-6 px-4 py-3 rounded-lg border border-gh-orange/50 bg-gh-orange/10 text-gh-orange text-sm flex items-start gap-3'
        >
          <span className='flex-1'>{notice}</span>
          <button
            type='button'
            onClick={() => setNotice(null)}
            aria-label={s.dismiss}
            className='shrink-0 hover:text-gh-text'
          >
            ✕
          </button>
        </div>
      )}

      {/* Error */}
      {error && (
        <div className='max-w-xl mx-auto mt-6 px-4 py-3 rounded-lg border border-gh-red/50 bg-gh-red/10 text-gh-red text-sm'>
          {error}
        </div>
      )}

      {/* Results */}
      {result && (
        <section className='px-4 py-8 space-y-8'>
          <Suspense
            fallback={
              <div className='text-center text-sm text-gh-text-secondary'>
                {s.loadingResults}
              </div>
            }
          >
            <UserCard
              user={result.user}
              totalRepos={result.totalRepos}
              deepScannedRepos={result.deepScannedRepos}
              mode={result.mode}
            />
            {result.warnings.map((warning) => (
              <div
                key={warning}
                className='max-w-xl mx-auto px-4 py-3 rounded-lg border border-gh-orange/50 bg-gh-orange/10 text-gh-orange text-sm'
              >
                {warning}
              </div>
            ))}
            <ProfileSummary result={result} languagePages={languagePages} />
            <ProfileEditor result={result} />
            <ProfileDetails result={result} />
          </Suspense>
        </section>
      )}

      {/* Plain links to the server-rendered profile pages */}
      {!isLoading && <Gallery locale={locale} />}

      {/* Footer */}
      <footer className='mt-auto py-6 text-center text-sm text-gh-text/85 space-y-1'>
        <p>
          {s.dataFrom}{' '}
          <a
            href='https://docs.github.com/en/rest'
            target='_blank'
            rel='noopener noreferrer'
            className='text-gh-accent underline underline-offset-2 decoration-1 hover:decoration-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gh-accent/70 rounded-sm'
          >
            {s.githubApi}
          </a>
          . {s.rateLimit}
        </p>
        <p>
          {s.likeIt}{' '}
          <a
            href='https://github.com/mskVitalii/hiring-github-profile'
            target='_blank'
            rel='noopener noreferrer'
            className='text-gh-accent underline underline-offset-2 decoration-1 hover:decoration-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gh-accent/70 rounded-sm'
          >
            {s.starIt}
          </a>
          .
        </p>
        <p>
          <button
            type='button'
            onClick={() => void handleRecommendApp()}
            className='text-gh-accent underline underline-offset-2 decoration-1 hover:decoration-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gh-accent/70 rounded-sm'
          >
            {shareStatus === 'idle' && s.recommend}
            {shareStatus === 'copied' && s.linkCopied}
            {shareStatus === 'shared' && s.shared}
          </button>
        </p>
        <p className='flex flex-wrap items-center justify-center gap-3'>
          <a href={localePath(locale, '/developers')} className='text-gh-accent underline underline-offset-2 decoration-1 hover:decoration-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gh-accent/70 rounded-sm'>
            {s.developers}
          </a>
          <a href={localePath(locale, '/languages')} className='text-gh-accent underline underline-offset-2 decoration-1 hover:decoration-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gh-accent/70 rounded-sm'>
            {s.languages}
          </a>
          <a
            href='/privacy'
            className='text-gh-accent underline underline-offset-2 decoration-1 hover:decoration-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gh-accent/70 rounded-sm'
          >
            {s.privacy}
          </a>
          <button
            type='button'
            onClick={() => setConsent(null)}
            className='text-gh-accent underline underline-offset-2 decoration-1 hover:decoration-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gh-accent/70 rounded-sm'
          >
            {s.cookies}
          </button>
        </p>
        {/* Same page in the other languages */}
        <nav aria-label={s.language} className='flex items-center justify-center gap-3'>
          {LOCALES.map((l) =>
            l === locale ? (
              <span key={l} aria-current='true' className='text-gh-text'>
                {LOCALE_NAMES[l]}
              </span>
            ) : (
              <a key={l} href={localePath(l, pagePath)} hrefLang={l} lang={l} className='text-gh-accent underline underline-offset-2 decoration-1 hover:decoration-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gh-accent/70 rounded-sm'>
                {LOCALE_NAMES[l]}
              </a>
            ),
          )}
        </nav>
      </footer>

      {isHydrated && consent === null && (
        <aside className='fixed inset-x-0 bottom-0 z-50 border-t border-gh-border/70 bg-gh-card/95 backdrop-blur px-4 py-3'>
          <div className='mx-auto max-w-5xl flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between'>
            <p className='text-sm text-gh-text-secondary'>
              {s.consent}{' '}
              <a
                href='/privacy'
                className='text-gh-accent underline underline-offset-2 decoration-1 hover:decoration-2'
              >
                {s.privacy}
              </a>
              .
            </p>
            <div className='flex items-center gap-2'>
              <button
                type='button'
                onClick={() => setConsent(updateAnalyticsConsent(false))}
                className='px-3 py-2 rounded-md border border-gh-border text-gh-text-secondary hover:text-gh-text'
              >
                {s.decline}
              </button>
              <button
                type='button'
                onClick={() => setConsent(updateAnalyticsConsent(true))}
                className='px-3 py-2 rounded-md bg-gh-accent text-gh-bg font-semibold hover:opacity-90'
              >
                {s.accept}
              </button>
            </div>
          </div>
        </aside>
      )}
    </main>
  );
}
