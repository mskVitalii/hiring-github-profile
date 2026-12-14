import type { APIRoute } from 'astro';
import {
  parseCardOptions,
  renderNotFoundCard,
  renderStackCard,
  renderUnavailableCard,
} from '../../lib/stackCard';
import {
  cardCacheControl,
  CARD_NOT_FOUND_CACHE_CONTROL,
  CARD_UNAVAILABLE_CACHE_CONTROL,
  getCardData,
} from '../../lib/stackCardService';
import { VALID_LOGIN } from '../../lib/username';

/**
 * /card/<login>.svg — the embeddable tech stack card (see stackCardService.ts
 * for the cost and caching model). Server-rendered for every login, gallery
 * included: ?theme= and ?hide= must work, and a static file would ignore the
 * query string. Always answers with a drawable SVG — a broken image in
 * someone's README is the worst outcome.
 */
export const prerender = false;

function svg(body: string, status: number, cacheControl: string): Response {
  return new Response(body, {
    status,
    headers: {
      'Content-Type': 'image/svg+xml; charset=utf-8',
      'Cache-Control': cacheControl,
      // Opened directly, the SVG is a document: no scripts, nothing external
      'Content-Security-Policy': "default-src 'none'; img-src data:; style-src 'unsafe-inline'",
      'X-Content-Type-Options': 'nosniff',
    },
  });
}

export const GET: APIRoute = async ({ params, url }) => {
  const login = decodeURIComponent(params.login ?? '').trim();
  const options = parseCardOptions(url.searchParams);

  if (!VALID_LOGIN.test(login)) {
    return svg(renderNotFoundCard(login.slice(0, 39), options.theme), 404, CARD_NOT_FOUND_CACHE_CONTROL);
  }

  try {
    const lookup = await getCardData(login);
    const cacheControl = cardCacheControl(lookup);
    if (lookup.kind === 'ok') return svg(renderStackCard(lookup.data, options), 200, cacheControl);
    if (lookup.kind === 'not_found') {
      return svg(renderNotFoundCard(login, options.theme), 404, cacheControl);
    }
    return svg(renderUnavailableCard(options.theme), 200, cacheControl);
  } catch (error) {
    console.error(`[card] ${login}: ${(error as Error).message}`);
    return svg(renderUnavailableCard(options.theme), 200, CARD_UNAVAILABLE_CACHE_CONTROL);
  }
};
