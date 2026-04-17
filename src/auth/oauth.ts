/**
 * Authorization Code + PKCE user flow orchestration.
 *
 * - {@link login} — full PKCE flow: spin up loopback server, open browser,
 *   capture callback, exchange code for tokens, persist to disk.
 * - {@link logout} — clear on-disk tokens.
 * - {@link status} — inspect stored token record.
 * - {@link createUserTokenProvider} — {@link TokenProvider} backed by
 *   `token-store` with auto-refresh when inside the 60 s window.
 *
 * All network IO uses `globalThis.fetch` by default; tests inject a fake via
 * `LoginOptions.fetch` / `UserTokenProviderOptions.fetch`. Time sources are
 * injectable too so expiry logic is deterministic.
 *
 * Tokens are never logged at any level.
 *
 * @module auth/oauth
 */

import open from 'open';

import { waitForCallback } from './loopback-server.js';
import {
  generateCodeChallenge,
  generateCodeVerifier,
  generateState,
} from './pkce.js';
import * as tokenStore from './token-store.js';
import { SpotifyAuthError } from '../client/errors.js';
import { type TokenProvider } from '../client/http.js';

import type { AuthStatus, LoginOptions, StoredTokens } from './index.js';

/** Spotify OAuth server endpoints. */
const AUTHORIZE_URL = 'https://accounts.spotify.com/authorize';
const TOKEN_URL = 'https://accounts.spotify.com/api/token';

/** Default values used when {@link LoginOptions} omits them. */
const DEFAULT_PORT = 8888;
const DEFAULT_TIMEOUT_MS = 120_000;
/** Auto-refresh window: refresh if token expires in less than this many ms. */
const REFRESH_SKEW_MS = 60_000;

/** Options accepted by {@link createUserTokenProvider}. */
export interface UserTokenProviderOptions {
  clientId: string;
  /** Injected for tests. Defaults to `globalThis.fetch`. */
  fetch?: typeof globalThis.fetch;
  /** Injected for tests — clock source in ms. Defaults to `Date.now`. */
  now?: () => number;
}

/** Shape returned by `POST /api/token` (both grant types). */
interface TokenEndpointResponse {
  access_token: string;
  token_type: string;
  expires_in: number;
  scope?: string;
  refresh_token?: string;
}

function isTokenEndpointResponse(body: unknown): body is TokenEndpointResponse {
  if (typeof body !== 'object' || body === null) return false;
  const obj = body as Record<string, unknown>;
  return (
    typeof obj.access_token === 'string' &&
    typeof obj.token_type === 'string' &&
    typeof obj.expires_in === 'number'
  );
}

/**
 * Default browser opener used when {@link LoginOptions.openBrowser} is
 * omitted. Shells out to the `open` package.
 */
async function defaultOpenBrowser(url: string): Promise<void> {
  await open(url);
}

/** Build the authorize URL per `docs/api/auth.md` §Flow 1 Step 1. */
function buildAuthorizeUrl(params: {
  clientId: string;
  redirectUri: string;
  state: string;
  scopes: readonly string[];
  codeChallenge: string;
}): string {
  const url = new URL(AUTHORIZE_URL);
  url.searchParams.set('response_type', 'code');
  url.searchParams.set('client_id', params.clientId);
  url.searchParams.set('redirect_uri', params.redirectUri);
  url.searchParams.set('code_challenge_method', 'S256');
  url.searchParams.set('code_challenge', params.codeChallenge);
  url.searchParams.set('state', params.state);
  if (params.scopes.length > 0) {
    url.searchParams.set('scope', params.scopes.join(' '));
  }
  return url.toString();
}

/**
 * POST to `/api/token` with a form-encoded body. Parses the JSON response
 * and throws `SpotifyAuthError` on any non-2xx or unexpected shape.
 */
async function postToken(
  fetchImpl: typeof globalThis.fetch,
  body: URLSearchParams,
  headers: Record<string, string> = {},
): Promise<TokenEndpointResponse> {
  let response: Response;
  try {
    response = await fetchImpl(TOKEN_URL, {
      method: 'POST',
      headers: {
        'content-type': 'application/x-www-form-urlencoded',
        accept: 'application/json',
        ...headers,
      },
      body,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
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

  if (!isTokenEndpointResponse(raw)) {
    throw new SpotifyAuthError('token endpoint returned malformed response');
  }
  return raw;
}

/**
 * Run the Authorization Code + PKCE flow and persist the resulting tokens.
 */
export async function login(opts: LoginOptions): Promise<StoredTokens> {
  if (opts.clientId === '') {
    throw new SpotifyAuthError('missing client id');
  }

  const port = opts.port ?? DEFAULT_PORT;
  const redirectUri = opts.redirectUri ?? `http://127.0.0.1:${String(port)}/callback`;
  const timeoutMs = opts.timeoutMs ?? DEFAULT_TIMEOUT_MS;
  const fetchImpl = opts.fetch ?? globalThis.fetch.bind(globalThis);
  const now = opts.now ?? Date.now;
  const openBrowser = opts.openBrowser ?? defaultOpenBrowser;

  const verifier = generateCodeVerifier();
  const codeChallenge = await generateCodeChallenge(verifier);
  const state = generateState();

  const authorizeUrl = buildAuthorizeUrl({
    clientId: opts.clientId,
    redirectUri,
    state,
    scopes: opts.scopes,
    codeChallenge,
  });

  // Start the loopback BEFORE opening the browser so a very fast redirect
  // can't beat us to the listen() call.
  const callbackPromise = waitForCallback({
    port,
    expectedState: state,
    timeoutMs,
  });

  try {
    await openBrowser(authorizeUrl);
  } catch (err) {
    // Browser opener failures should not abort the flow — the user can
    // paste the URL manually. Surface the message without the secrets.
    const message = err instanceof Error ? err.message : String(err);
    throw new SpotifyAuthError(`failed to open browser: ${message}`);
  }

  const { code } = await callbackPromise;

  const body = new URLSearchParams();
  body.set('grant_type', 'authorization_code');
  body.set('code', code);
  body.set('redirect_uri', redirectUri);
  body.set('client_id', opts.clientId);
  body.set('code_verifier', verifier);

  const response = await postToken(fetchImpl, body);

  const stored: StoredTokens = {
    accessToken: response.access_token,
    expiresAt: now() + response.expires_in * 1000,
    mode: 'user',
  };
  if (response.refresh_token !== undefined) {
    stored.refreshToken = response.refresh_token;
  }
  if (response.scope !== undefined) {
    stored.scope = response.scope;
  }

  await tokenStore.save(stored);
  return stored;
}

/** Delete the persisted user token record. */
export async function logout(): Promise<void> {
  await tokenStore.clear();
}

/** Report current auth status based on the on-disk tokens file. */
export async function status(): Promise<AuthStatus> {
  const stored = await tokenStore.load();
  if (!stored) {
    return {
      mode: null,
      authenticated: false,
      expiresAt: null,
      scopes: [],
    };
  }
  const scopes =
    stored.scope && stored.scope.length > 0 ? stored.scope.split(' ') : [];
  return {
    mode: stored.mode,
    authenticated: true,
    expiresAt: stored.expiresAt,
    scopes,
  };
}

/**
 * Build a {@link TokenProvider} that reads the on-disk user token and
 * transparently refreshes when the access token is near expiry.
 */
export function createUserTokenProvider(
  opts: UserTokenProviderOptions,
): TokenProvider {
  const fetchImpl = opts.fetch ?? globalThis.fetch.bind(globalThis);
  const now = opts.now ?? Date.now;

  async function readStored(): Promise<StoredTokens> {
    const current = await tokenStore.load();
    if (!current) {
      throw new SpotifyAuthError('not logged in — run `spotify auth login`');
    }
    if (current.mode !== 'user') {
      throw new SpotifyAuthError(
        'stored token is not a user token — run `spotify auth login`',
      );
    }
    return current;
  }

  async function refresh(): Promise<string> {
    const current = await readStored();
    if (!current.refreshToken) {
      throw new SpotifyAuthError('no refresh token available — log in again');
    }

    const body = new URLSearchParams();
    body.set('grant_type', 'refresh_token');
    body.set('refresh_token', current.refreshToken);
    body.set('client_id', opts.clientId);

    const response = await postToken(fetchImpl, body);

    const next: StoredTokens = {
      accessToken: response.access_token,
      expiresAt: now() + response.expires_in * 1000,
      mode: 'user',
      // Spotify rotates refresh tokens sometimes; keep the old one if the
      // response omits it, replace if included.
      refreshToken: response.refresh_token ?? current.refreshToken,
    };
    if (response.scope !== undefined) {
      next.scope = response.scope;
    } else if (current.scope !== undefined) {
      next.scope = current.scope;
    }

    await tokenStore.save(next);
    return next.accessToken;
  }

  async function getAccessToken(): Promise<string> {
    const current = await readStored();
    if (current.expiresAt - now() < REFRESH_SKEW_MS) {
      return refresh();
    }
    return current.accessToken;
  }

  return { getAccessToken, refresh };
}
