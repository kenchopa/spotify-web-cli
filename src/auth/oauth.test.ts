/**
 * Unit tests for the user OAuth flow.
 *
 * Tests drive `login()`, `logout()`, `status()`, and
 * `createUserTokenProvider()` through fully injected seams:
 *   - `openBrowser` is replaced with a spy that drives the loopback server.
 *   - `fetch` is replaced with a stub so no real network IO occurs.
 *   - `now()` is controlled to exercise the 60-second refresh-skew window.
 *
 * Tokens are persisted to a per-test temp directory via `XDG_CONFIG_HOME`.
 */

import { randomUUID } from 'node:crypto';
import * as fs from 'node:fs/promises';
import * as net from 'node:net';
import * as os from 'node:os';
import * as path from 'node:path';

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
  createUserTokenProvider,
  login,
  logout,
  status,
} from './oauth.js';
import * as tokenStore from './token-store.js';
import { SpotifyAuthError } from '../client/errors.js';

import type { StoredTokens } from './index.js';

const SAVED_ENV: Record<string, string | undefined> = {};

function snapshotEnv(): void {
  SAVED_ENV.XDG_CONFIG_HOME = process.env.XDG_CONFIG_HOME;
  SAVED_ENV.SPOTIFY_CLI_CONFIG_DIR = process.env.SPOTIFY_CLI_CONFIG_DIR;
}

function restoreEnv(): void {
  if (SAVED_ENV.XDG_CONFIG_HOME === undefined) {
    delete process.env.XDG_CONFIG_HOME;
  } else {
    process.env.XDG_CONFIG_HOME = SAVED_ENV.XDG_CONFIG_HOME;
  }
  if (SAVED_ENV.SPOTIFY_CLI_CONFIG_DIR === undefined) {
    delete process.env.SPOTIFY_CLI_CONFIG_DIR;
  } else {
    process.env.SPOTIFY_CLI_CONFIG_DIR = SAVED_ENV.SPOTIFY_CLI_CONFIG_DIR;
  }
}

let tmpRoot: string;

async function pickFreePort(): Promise<number> {
  return new Promise<number>((resolve, reject) => {
    const srv = net.createServer();
    srv.once('error', reject);
    srv.listen(0, '127.0.0.1', () => {
      const addr = srv.address();
      if (addr === null || typeof addr === 'string') {
        srv.close();
        reject(new Error('could not resolve ephemeral port'));
        return;
      }
      const { port } = addr;
      srv.close(() => {
        resolve(port);
      });
    });
  });
}

/** Build a Response-shaped stub for the token endpoint. */
function jsonResponse(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  });
}

beforeEach(async () => {
  snapshotEnv();
  delete process.env.SPOTIFY_CLI_CONFIG_DIR;
  tmpRoot = path.join(os.tmpdir(), `spotify-cli-oauth-${randomUUID()}`);
  process.env.XDG_CONFIG_HOME = tmpRoot;
  await fs.mkdir(tmpRoot, { recursive: true });
});

afterEach(async () => {
  vi.useRealTimers();
  restoreEnv();
  vi.restoreAllMocks();
  await fs.rm(tmpRoot, { recursive: true, force: true });
});

describe('login', () => {
  it('completes the PKCE flow end-to-end (success path)', async () => {
    const port = await pickFreePort();
    const capturedUrls: string[] = [];
    const fetchStub = vi.fn((url: unknown, init?: RequestInit) => {
      expect(String(url)).toBe('https://accounts.spotify.com/api/token');
      expect(init?.method).toBe('POST');
      const body = init?.body;
      expect(body).toBeInstanceOf(URLSearchParams);
      const params = body as URLSearchParams;
      expect(params.get('grant_type')).toBe('authorization_code');
      expect(params.get('code')).toBe('xyz');
      expect(params.get('redirect_uri')).toBe(
        `http://127.0.0.1:${String(port)}/callback`,
      );
      expect(params.get('client_id')).toBe('test-client-id');
      expect(params.get('code_verifier')).toBeTruthy();
      return Promise.resolve(
        jsonResponse(200, {
          access_token: 'A_access_token',
          token_type: 'Bearer',
          expires_in: 3600,
          refresh_token: 'A_refresh_token',
          scope: 'playlist-read',
        }),
      );
    });

    const openBrowser = vi.fn((url: string): Promise<void> => {
      capturedUrls.push(url);
      const parsed = new URL(url);
      const state = parsed.searchParams.get('state');
      expect(state).not.toBeNull();
      // Hit the loopback server after login() returns control to the event loop.
      setTimeout(() => {
        void fetch(
          `http://127.0.0.1:${String(port)}/callback?code=xyz&state=${String(state)}`,
        );
      }, 10);
      return Promise.resolve();
    });

    const result = await login({
      clientId: 'test-client-id',
      scopes: ['playlist-read'],
      port,
      timeoutMs: 5_000,
      openBrowser,
      fetch: fetchStub as unknown as typeof globalThis.fetch,
      now: () => 1_700_000_000_000,
    });

    expect(openBrowser).toHaveBeenCalledTimes(1);
    expect(fetchStub).toHaveBeenCalledTimes(1);
    expect(result.accessToken).toBe('A_access_token');
    expect(result.refreshToken).toBe('A_refresh_token');
    expect(result.scope).toBe('playlist-read');
    expect(result.mode).toBe('user');
    expect(result.expiresAt).toBe(1_700_000_000_000 + 3600 * 1000);

    // The same payload was persisted to disk.
    const loaded = await tokenStore.load();
    expect(loaded).toEqual(result);

    // Sanity-check the authorize URL we fed the browser.
    const authorizeUrl = new URL(capturedUrls[0] ?? '');
    expect(authorizeUrl.origin + authorizeUrl.pathname).toBe(
      'https://accounts.spotify.com/authorize',
    );
    expect(authorizeUrl.searchParams.get('response_type')).toBe('code');
    expect(authorizeUrl.searchParams.get('code_challenge_method')).toBe('S256');
    expect(authorizeUrl.searchParams.get('client_id')).toBe('test-client-id');
    expect(authorizeUrl.searchParams.get('scope')).toBe('playlist-read');
  });

  it('rejects when the callback state does not match', async () => {
    const port = await pickFreePort();
    const fetchStub = vi.fn();
    const openBrowser = vi.fn((): Promise<void> => {
      setTimeout(() => {
        void fetch(
          `http://127.0.0.1:${String(port)}/callback?code=xyz&state=wrong`,
        );
      }, 10);
      return Promise.resolve();
    });

    await expect(
      login({
        clientId: 'test-client-id',
        scopes: ['playlist-read'],
        port,
        timeoutMs: 5_000,
        openBrowser,
        fetch: fetchStub as unknown as typeof globalThis.fetch,
      }),
    ).rejects.toMatchObject({
      name: 'SpotifyAuthError',
      message: expect.stringMatching(/state/i),
    });

    expect(fetchStub).not.toHaveBeenCalled();
  });

  it('throws SpotifyAuthError for an empty clientId without starting a server', async () => {
    // Pick a port and immediately bind it ourselves; if login() tried to
    // listen on it we'd get an EADDRINUSE via the server error branch — but
    // because clientId is empty, the check should trip first.
    const port = await pickFreePort();
    const sentinel = net.createServer();
    await new Promise<void>((resolve) => {
      sentinel.listen(port, '127.0.0.1', () => {
        resolve();
      });
    });

    try {
      await expect(
        login({
          clientId: '',
          scopes: ['playlist-read'],
          port,
          openBrowser: vi.fn(),
          fetch: vi.fn() as unknown as typeof globalThis.fetch,
        }),
      ).rejects.toThrow(SpotifyAuthError);
    } finally {
      await new Promise<void>((resolve) => {
        sentinel.close(() => {
          resolve();
        });
      });
    }
  });

  it('surfaces token-endpoint failures as SpotifyAuthError', async () => {
    const port = await pickFreePort();
    const fetchStub = vi.fn(() =>
      Promise.resolve(
        jsonResponse(400, { error: 'invalid_grant', error_description: 'nope' }),
      ),
    );
    const openBrowser = vi.fn((url: string): Promise<void> => {
      const state = new URL(url).searchParams.get('state');
      setTimeout(() => {
        void fetch(
          `http://127.0.0.1:${String(port)}/callback?code=xyz&state=${String(state)}`,
        );
      }, 10);
      return Promise.resolve();
    });

    await expect(
      login({
        clientId: 'test-client-id',
        scopes: ['playlist-read'],
        port,
        timeoutMs: 5_000,
        openBrowser,
        fetch: fetchStub as unknown as typeof globalThis.fetch,
      }),
    ).rejects.toThrow(SpotifyAuthError);
  });
});

describe('logout + status', () => {
  it('status() reports not-authenticated when no token exists', async () => {
    const result = await status();
    expect(result).toEqual({
      mode: null,
      authenticated: false,
      expiresAt: null,
      scopes: [],
    });
  });

  it('status() reports authenticated when a user token is on disk', async () => {
    const stored: StoredTokens = {
      accessToken: 'a',
      refreshToken: 'r',
      expiresAt: 1_700_000_000_000,
      scope: 'playlist-read user-read-private',
      mode: 'user',
    };
    await tokenStore.save(stored);

    const result = await status();
    expect(result).toEqual({
      mode: 'user',
      authenticated: true,
      expiresAt: 1_700_000_000_000,
      scopes: ['playlist-read', 'user-read-private'],
    });
  });

  it('status() handles a stored record with no scope gracefully', async () => {
    const stored: StoredTokens = {
      accessToken: 'a',
      expiresAt: 1_700_000_000_000,
      mode: 'app',
    };
    await tokenStore.save(stored);
    const result = await status();
    expect(result.scopes).toEqual([]);
    expect(result.mode).toBe('app');
    expect(result.authenticated).toBe(true);
  });

  it('logout() removes the persisted token', async () => {
    await tokenStore.save({
      accessToken: 'a',
      refreshToken: 'r',
      expiresAt: 1,
      mode: 'user',
    });
    await logout();
    expect(await tokenStore.load()).toBeNull();
  });
});

describe('createUserTokenProvider — auto-refresh', () => {
  it('returns the cached access token when comfortably before expiry', async () => {
    const now = 1_700_000_000_000;
    await tokenStore.save({
      accessToken: 'fresh-token',
      refreshToken: 'refresh-token',
      expiresAt: now + 10 * 60_000, // 10 minutes out.
      mode: 'user',
    });

    const fetchStub = vi.fn(() => Promise.resolve(jsonResponse(200, {})));
    const provider = createUserTokenProvider({
      clientId: 'cid',
      fetch: fetchStub as unknown as typeof globalThis.fetch,
      now: () => now,
    });

    const token = await provider.getAccessToken();
    expect(token).toBe('fresh-token');
    expect(fetchStub).not.toHaveBeenCalled();
  });

  it('auto-refreshes when within 60s of expiry and persists new token', async () => {
    const now = 1_700_000_000_000;
    await tokenStore.save({
      accessToken: 'stale-token',
      refreshToken: 'refresh-token',
      expiresAt: now + 30_000, // 30s out — inside the skew window.
      scope: 'playlist-read',
      mode: 'user',
    });

    const fetchStub = vi.fn((url: unknown, init?: RequestInit) => {
      expect(String(url)).toBe('https://accounts.spotify.com/api/token');
      const body = init?.body as URLSearchParams;
      expect(body.get('grant_type')).toBe('refresh_token');
      expect(body.get('refresh_token')).toBe('refresh-token');
      expect(body.get('client_id')).toBe('cid');
      return Promise.resolve(
        jsonResponse(200, {
          access_token: 'new-access-token',
          token_type: 'Bearer',
          expires_in: 3600,
        }),
      );
    });

    const provider = createUserTokenProvider({
      clientId: 'cid',
      fetch: fetchStub as unknown as typeof globalThis.fetch,
      now: () => now,
    });

    const token = await provider.getAccessToken();
    expect(token).toBe('new-access-token');
    expect(fetchStub).toHaveBeenCalledTimes(1);

    // New expiry persisted.
    const persisted = await tokenStore.load();
    expect(persisted?.accessToken).toBe('new-access-token');
    expect(persisted?.expiresAt).toBe(now + 3600 * 1000);
  });

  it('throws SpotifyAuthError when no stored tokens exist', async () => {
    const fetchStub = vi.fn();
    const provider = createUserTokenProvider({
      clientId: 'cid',
      fetch: fetchStub as unknown as typeof globalThis.fetch,
      now: () => 1,
    });
    await expect(provider.getAccessToken()).rejects.toThrow(SpotifyAuthError);
    expect(fetchStub).not.toHaveBeenCalled();
  });

  it('throws SpotifyAuthError when the stored token is app-mode', async () => {
    await tokenStore.save({
      accessToken: 'a',
      expiresAt: 1_700_000_000_000 + 10 * 60_000,
      mode: 'app',
    });
    const fetchStub = vi.fn();
    const provider = createUserTokenProvider({
      clientId: 'cid',
      fetch: fetchStub as unknown as typeof globalThis.fetch,
      now: () => 1_700_000_000_000,
    });
    await expect(provider.getAccessToken()).rejects.toThrow(SpotifyAuthError);
  });

  it('throws SpotifyAuthError during refresh() when no refresh token is stored', async () => {
    const now = 1_700_000_000_000;
    await tokenStore.save({
      accessToken: 'a',
      expiresAt: now + 1_000, // inside skew window
      mode: 'user',
    });
    const fetchStub = vi.fn();
    const provider = createUserTokenProvider({
      clientId: 'cid',
      fetch: fetchStub as unknown as typeof globalThis.fetch,
      now: () => now,
    });
    await expect(provider.getAccessToken()).rejects.toThrow(SpotifyAuthError);
    expect(fetchStub).not.toHaveBeenCalled();
  });
});

describe('createUserTokenProvider — refresh-token rotation', () => {
  it('keeps the original refresh_token when Spotify omits it in the response', async () => {
    const now = 1_700_000_000_000;
    await tokenStore.save({
      accessToken: 'stale-token',
      refreshToken: 'ORIGINAL_REFRESH',
      expiresAt: now + 10_000,
      scope: 'playlist-read',
      mode: 'user',
    });

    const fetchStub = vi.fn(() =>
      Promise.resolve(
        jsonResponse(200, {
          access_token: 'next-access-token',
          token_type: 'Bearer',
          expires_in: 3600,
          // No refresh_token in the response.
        }),
      ),
    );

    const provider = createUserTokenProvider({
      clientId: 'cid',
      fetch: fetchStub as unknown as typeof globalThis.fetch,
      now: () => now,
    });
    await provider.refresh();

    const persisted = await tokenStore.load();
    expect(persisted?.refreshToken).toBe('ORIGINAL_REFRESH');
    expect(persisted?.accessToken).toBe('next-access-token');
    // Scope carried forward when response omitted it.
    expect(persisted?.scope).toBe('playlist-read');
  });

  it('replaces the refresh_token when Spotify returns a rotated one', async () => {
    const now = 1_700_000_000_000;
    await tokenStore.save({
      accessToken: 'stale-token',
      refreshToken: 'ORIGINAL_REFRESH',
      expiresAt: now + 10_000,
      mode: 'user',
    });

    const fetchStub = vi.fn(() =>
      Promise.resolve(
        jsonResponse(200, {
          access_token: 'next-access-token',
          token_type: 'Bearer',
          expires_in: 3600,
          refresh_token: 'ROTATED_REFRESH',
          scope: 'user-library-read',
        }),
      ),
    );

    const provider = createUserTokenProvider({
      clientId: 'cid',
      fetch: fetchStub as unknown as typeof globalThis.fetch,
      now: () => now,
    });
    const token = await provider.refresh();
    expect(token).toBe('next-access-token');

    const persisted = await tokenStore.load();
    expect(persisted?.refreshToken).toBe('ROTATED_REFRESH');
    expect(persisted?.scope).toBe('user-library-read');
  });
});
