/**
 * Unit tests for `createAppTokenProvider` (Client-Credentials flow).
 *
 * Every assertion uses an injected `fetch` stub — we never issue a real
 * request to the Spotify token endpoint. Caching / expiry behaviour is
 * driven by an injected `now()` function instead of real time.
 */

import { afterEach, describe, expect, it, vi } from 'vitest';

import { createAppTokenProvider } from './client-credentials.js';
import { SpotifyAuthError } from '../client/errors.js';

const TOKEN_URL = 'https://accounts.spotify.com/api/token';

function jsonResponse(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  });
}

afterEach(() => {
  vi.restoreAllMocks();
  vi.useRealTimers();
});

describe('createAppTokenProvider — construction', () => {
  it('throws SpotifyAuthError when clientId is empty', () => {
    expect(() =>
      createAppTokenProvider({ clientId: '', clientSecret: 'secret' }),
    ).toThrow(SpotifyAuthError);
  });

  it('throws SpotifyAuthError when clientSecret is empty', () => {
    expect(() =>
      createAppTokenProvider({ clientId: 'id', clientSecret: '' }),
    ).toThrow(SpotifyAuthError);
  });
});

describe('createAppTokenProvider.getAccessToken', () => {
  it('fetches a fresh token on first call and returns the access_token', async () => {
    const fetchStub = vi.fn(() =>
      Promise.resolve(
        jsonResponse(200, {
          access_token: 'app-access-1',
          token_type: 'Bearer',
          expires_in: 3600,
        }),
      ),
    );

    const provider = createAppTokenProvider({
      clientId: 'cid',
      clientSecret: 'csecret',
      fetch: fetchStub as unknown as typeof globalThis.fetch,
      now: () => 1_700_000_000_000,
    });

    const token = await provider.getAccessToken();
    expect(token).toBe('app-access-1');
    expect(fetchStub).toHaveBeenCalledTimes(1);
  });

  it('caches the token — a second call before expiry does NOT refetch', async () => {
    const fetchStub = vi.fn(() =>
      Promise.resolve(
        jsonResponse(200, {
          access_token: 'app-access-1',
          token_type: 'Bearer',
          expires_in: 3600,
        }),
      ),
    );

    let clock = 1_700_000_000_000;
    const provider = createAppTokenProvider({
      clientId: 'cid',
      clientSecret: 'csecret',
      fetch: fetchStub as unknown as typeof globalThis.fetch,
      now: () => clock,
    });

    await provider.getAccessToken();
    // Advance clock by 30 minutes — well below 1 hour expiry and well
    // outside the 60-second refresh-skew window.
    clock += 30 * 60_000;
    const second = await provider.getAccessToken();
    expect(second).toBe('app-access-1');
    expect(fetchStub).toHaveBeenCalledTimes(1);
  });

  it('refetches when the clock advances past (expiresAt - skew)', async () => {
    let call = 0;
    const fetchStub = vi.fn(() => {
      call += 1;
      return Promise.resolve(
        jsonResponse(200, {
          access_token: `app-access-${String(call)}`,
          token_type: 'Bearer',
          expires_in: 3600,
        }),
      );
    });

    let clock = 1_700_000_000_000;
    const provider = createAppTokenProvider({
      clientId: 'cid',
      clientSecret: 'csecret',
      fetch: fetchStub as unknown as typeof globalThis.fetch,
      now: () => clock,
    });

    const first = await provider.getAccessToken();
    expect(first).toBe('app-access-1');
    // Push past expiry (and past the skew window).
    clock += 3600 * 1000 + 1;
    const second = await provider.getAccessToken();
    expect(second).toBe('app-access-2');
    expect(fetchStub).toHaveBeenCalledTimes(2);
  });

  it('sends Basic auth and grant_type=client_credentials to /api/token', async () => {
    const clientId = 'my-client-id';
    const clientSecret = 'my-super-secret';
    const expectedBasic = Buffer.from(`${clientId}:${clientSecret}`).toString(
      'base64',
    );

    const fetchStub = vi.fn((url: unknown, init?: RequestInit) => {
      expect(String(url)).toBe(TOKEN_URL);
      expect(init?.method).toBe('POST');
      const headers = new Headers(init?.headers);
      expect(headers.get('authorization')).toBe(`Basic ${expectedBasic}`);
      expect(headers.get('content-type')).toBe(
        'application/x-www-form-urlencoded',
      );

      const body = init?.body;
      expect(body).toBeInstanceOf(URLSearchParams);
      const params = body as URLSearchParams;
      expect(params.get('grant_type')).toBe('client_credentials');

      return Promise.resolve(
        jsonResponse(200, {
          access_token: 'ok',
          token_type: 'Bearer',
          expires_in: 3600,
        }),
      );
    });

    const provider = createAppTokenProvider({
      clientId,
      clientSecret,
      fetch: fetchStub as unknown as typeof globalThis.fetch,
      now: () => 1_700_000_000_000,
    });

    await provider.getAccessToken();
    expect(fetchStub).toHaveBeenCalledTimes(1);
  });

  it('surfaces non-2xx responses as SpotifyAuthError', async () => {
    const fetchStub = vi.fn(() =>
      Promise.resolve(
        jsonResponse(401, {
          error: 'invalid_client',
          error_description: 'Invalid client secret',
        }),
      ),
    );
    const provider = createAppTokenProvider({
      clientId: 'cid',
      clientSecret: 'csecret',
      fetch: fetchStub as unknown as typeof globalThis.fetch,
      now: () => 1,
    });
    await expect(provider.getAccessToken()).rejects.toThrow(SpotifyAuthError);
  });

  it('surfaces malformed JSON bodies as SpotifyAuthError', async () => {
    const fetchStub = vi.fn(() =>
      Promise.resolve(jsonResponse(200, { unexpected: 'shape' })),
    );
    const provider = createAppTokenProvider({
      clientId: 'cid',
      clientSecret: 'csecret',
      fetch: fetchStub as unknown as typeof globalThis.fetch,
      now: () => 1,
    });
    await expect(provider.getAccessToken()).rejects.toThrow(SpotifyAuthError);
  });
});

describe('createAppTokenProvider.refresh', () => {
  it('force-refetches even when the cached token is still valid', async () => {
    let call = 0;
    const fetchStub = vi.fn(() => {
      call += 1;
      return Promise.resolve(
        jsonResponse(200, {
          access_token: `app-access-${String(call)}`,
          token_type: 'Bearer',
          expires_in: 3600,
        }),
      );
    });

    const provider = createAppTokenProvider({
      clientId: 'cid',
      clientSecret: 'csecret',
      fetch: fetchStub as unknown as typeof globalThis.fetch,
      now: () => 1_700_000_000_000,
    });

    await provider.getAccessToken();
    const refreshed = await provider.refresh();
    expect(refreshed).toBe('app-access-2');
    expect(fetchStub).toHaveBeenCalledTimes(2);
  });
});

describe('createAppTokenProvider — secret leakage safeguards', () => {
  const CLIENT_ID = 'safe-client-id';
  const CLIENT_SECRET = 'SUPER_SENSITIVE_SECRET_VALUE_xyz123';

  it('does not write the client secret to console.{log,warn,error} on fetch failure', async () => {
    const noop = (): void => undefined;
    const logSpy = vi.spyOn(console, 'log').mockImplementation(noop);
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(noop);
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(noop);

    const fetchStub = vi.fn(() =>
      Promise.reject(new Error('network blew up')),
    );
    const provider = createAppTokenProvider({
      clientId: CLIENT_ID,
      clientSecret: CLIENT_SECRET,
      fetch: fetchStub as unknown as typeof globalThis.fetch,
      now: () => 1,
    });

    let caught: unknown;
    try {
      await provider.getAccessToken();
    } catch (err) {
      caught = err;
    }

    // A SpotifyAuthError is thrown on fetch failure…
    expect(caught).toBeInstanceOf(SpotifyAuthError);
    // …but its message MUST NOT contain the secret.
    expect((caught as Error).message).not.toContain(CLIENT_SECRET);

    for (const spy of [logSpy, warnSpy, errorSpy]) {
      for (const call of spy.mock.calls) {
        for (const arg of call) {
          const rendered =
            typeof arg === 'string' ? arg : JSON.stringify(arg);
          expect(rendered).not.toContain(CLIENT_SECRET);
        }
      }
    }
  });

  it('does not leak the client secret in the error thrown on a 401 response body', async () => {
    const fetchStub = vi.fn(() =>
      Promise.resolve(
        jsonResponse(401, {
          error: 'invalid_client',
          error_description: 'whatever',
        }),
      ),
    );
    const provider = createAppTokenProvider({
      clientId: CLIENT_ID,
      clientSecret: CLIENT_SECRET,
      fetch: fetchStub as unknown as typeof globalThis.fetch,
      now: () => 1,
    });

    let caught: unknown;
    try {
      await provider.getAccessToken();
    } catch (err) {
      caught = err;
    }
    expect(caught).toBeInstanceOf(SpotifyAuthError);
    expect((caught as Error).message).not.toContain(CLIENT_SECRET);
  });
});
