import type { APIRoute } from 'astro';
import {
  getCookieOptions,
  OAUTH_LOGIN_COOKIE,
  OAUTH_TOKEN_COOKIE,
} from '../../lib/auth';
import { BadTokenError, scanUser } from '../../lib/github';
import { scanErrorStatus } from '../../lib/profileCache';

export const prerender = false;

const json = (body: object, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
  });

export const GET: APIRoute = async ({ url, cookies }) => {
  const token = cookies.get(OAUTH_TOKEN_COOKIE)?.value;
  const username = url.searchParams.get('username')?.trim();
  const includeArchived = url.searchParams.get('includeArchived') !== 'false';

  if (!token) {
    return json(
      { error: 'GitHub login expired. Please sign in again.', code: 'token_expired' },
      401,
    );
  }

  if (!username) {
    return new Response(JSON.stringify({ error: 'Username is required.' }), {
      status: 400,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  try {
    const result = await scanUser(username, token, undefined, {
      includeArchived,
    });

    return new Response(JSON.stringify(result), {
      headers: {
        'Content-Type': 'application/json',
        'Cache-Control': 'no-store',
      },
    });
  } catch (error) {
    if (error instanceof BadTokenError) {
      // Revoked or expired: drop the session so the client stops using it
      const options = { ...getCookieOptions(url), maxAge: 0 };
      cookies.set(OAUTH_TOKEN_COOKIE, '', options);
      cookies.set(OAUTH_LOGIN_COOKIE, '', options);
      return json(
        {
          error: 'GitHub login expired or was revoked. Please sign in again.',
          code: 'token_expired',
        },
        401,
      );
    }
    const message =
      error instanceof Error
        ? error.message
        : 'GitHub scan failed unexpectedly';

    return new Response(JSON.stringify({ error: message }), {
      status: scanErrorStatus(error),
      headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
    });
  }
};
