/**
 * Client-Credentials (app-only) token provider.
 *
 * Suitable for public-catalog endpoints that do not require a user token.
 * Tokens are cached in-memory only — no on-disk persistence (the client
 * secret stays environment-only).
 *
 * The client secret is NEVER logged or embedded in any thrown error
 * message; failures surface status codes and safe text only.
 *
 * @module auth/client-credentials
 */

import { SpotifyAuthError } from '../client/errors.js';
import { type TokenProvider } from '../client/http.js';

/** Spotify token endpoint. */
const TOKEN_URL = 'https://accounts.spotify.com/api/token';
/**
 * Re-fetch window: renew if the cached token expires in less than this
 * many ms. Matches the user-flow skew in `oauth.ts`.
 */
const REFRESH_SKEW_MS = 60_000;

/** Options accepted by {@link createAppTokenProvider}. */
export interface AppTokenProviderOptions {
  clientId: string;
  clientSecret: string;
  /** Injected for tests. Defaults to `globalThis.fetch`. */
  fetch?: typeof globalThis.fetch;
  /** Injected for tests — clock source in ms. Defaults to `Date.now`. */
  now?: () => number;
}

/** Shape of the successful `/api/token` response for client-credentials. */
interface ClientCredentialsResponse {
  access_token: string;
  token_type: string;
  expires_in: number;
}

function isClientCredentialsResponse(body: unknown): body is ClientCredentialsResponse {
  if (typeof body !== 'object' || body === null) return false;
  const obj = body as Record<string, unknown>;
  return (
    typeof obj.access_token === 'string' &&
    typeof obj.token_type === 'string' &&
    typeof obj.expires_in === 'number'
  );
}

/**
 * Build a {@link TokenProvider} that fetches Client-Credentials tokens on
 * demand and caches them in-memory until expiry.
 */
export function createAppTokenProvider(opts: AppTokenProviderOptions): TokenProvider {
  if (opts.clientId === '') {
    throw new SpotifyAuthError('missing client id');
  }
  if (opts.clientSecret === '') {
    throw new SpotifyAuthError('missing client secret');
  }

  const fetchImpl = opts.fetch ?? globalThis.fetch.bind(globalThis);
  const now = opts.now ?? Date.now;

  const basic = Buffer.from(`${opts.clientId}:${opts.clientSecret}`).toString('base64');

  let cached: { accessToken: string; expiresAt: number } | null = null;

  async function fetchToken(): Promise<string> {
    const body = new URLSearchParams();
    body.set('grant_type', 'client_credentials');

    let response: Response;
    try {
      response = await fetchImpl(TOKEN_URL, {
        method: 'POST',
        headers: {
          authorization: `Basic ${basic}`,
          'content-type': 'application/x-www-form-urlencoded',
          accept: 'application/json',
        },
        body,
      });
    } catch (err) {
      // Do NOT include the client secret or the Authorization header in
      // the surfaced error — only the cause message (which comes from
      // fetch itself and never sees the credential).
      const message = err instanceof Error ? err.message : 'network error';
      throw new SpotifyAuthError(`token endpoint request failed: ${message}`);
    }

    const raw: unknown = await response.json().catch(() => null);

    if (!response.ok) {
      const description =
        raw && typeof raw === 'object' && 'error_description' in raw
          ? String((raw as { error_description: unknown }).error_description)
          : response.statusText;
      throw new SpotifyAuthError(
        `token endpoint returned ${String(response.status)}: ${description}`,
        response.status,
        raw,
      );
    }

    if (!isClientCredentialsResponse(raw)) {
      throw new SpotifyAuthError('token endpoint returned malformed response');
    }

    cached = {
      accessToken: raw.access_token,
      expiresAt: now() + raw.expires_in * 1000,
    };
    return cached.accessToken;
  }

  async function getAccessToken(): Promise<string> {
    if (cached && cached.expiresAt - now() >= REFRESH_SKEW_MS) {
      return cached.accessToken;
    }
    return fetchToken();
  }

  async function refresh(): Promise<string> {
    cached = null;
    return fetchToken();
  }

  return { getAccessToken, refresh };
}
