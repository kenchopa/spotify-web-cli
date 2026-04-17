import { afterEach, describe, expect, it, vi } from 'vitest';

import {
  SpotifyApiError,
  SpotifyAuthError,
  SpotifyBadRequestError,
  SpotifyNotFoundError,
  SpotifyRateLimitError,
} from './errors.js';
import {
  createHttpClient,
  parseRetryAfter,
  type HttpClient,
  type HttpClientOptions,
  type TokenProvider,
} from './http.js';

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

const makeProvider = (): TokenProvider & {
  getAccessToken: ReturnType<typeof vi.fn>;
  refresh: ReturnType<typeof vi.fn>;
} => ({
  getAccessToken: vi.fn().mockResolvedValue('tok-1'),
  refresh: vi.fn().mockResolvedValue('tok-2'),
});

interface MockResponseInit {
  status: number;
  body?: unknown;
  headers?: Record<string, string>;
}

function mockResponse({ status, body, headers }: MockResponseInit): Response {
  const h = new Headers(headers);
  const text =
    body === undefined
      ? ''
      : typeof body === 'string'
        ? body
        : JSON.stringify(body);
  return new Response(text.length === 0 ? null : text, {
    status,
    headers: h,
  });
}

interface ClientSetup {
  client: HttpClient;
  fetchMock: ReturnType<typeof vi.fn>;
  provider: ReturnType<typeof makeProvider>;
  sleepMock: ReturnType<typeof vi.fn>;
  sleepCalls: number[];
}

function buildClient(
  overrides: Partial<HttpClientOptions> & {
    responses?: Response[];
    fetchImpl?: (input: URL | string, init?: RequestInit) => Promise<Response>;
  } = {},
): ClientSetup {
  const provider = overrides.tokenProvider
    ? (overrides.tokenProvider as ReturnType<typeof makeProvider>)
    : makeProvider();
  const responses = overrides.responses ?? [];
  const fetchImpl =
    overrides.fetchImpl ??
    (async (): Promise<Response> => {
      const next = responses.shift();
      if (!next) {
        throw new Error('No more mock responses queued');
      }
      return Promise.resolve(next);
    });
  const fetchMock = vi.fn(fetchImpl);
  const sleepCalls: number[] = [];
  const sleepMock = vi.fn(async (ms: number): Promise<void> => {
    sleepCalls.push(ms);
    return Promise.resolve();
  });

  const client = createHttpClient({
    baseUrl: 'https://api.spotify.com/v1',
    tokenProvider: provider,
    fetch: fetchMock as unknown as typeof globalThis.fetch,
    sleep: overrides.sleep ?? sleepMock,
    now: overrides.now ?? ((): number => 1_700_000_000_000),
    maxRetries: overrides.maxRetries ?? 3,
    ...(overrides.userAgent !== undefined ? { userAgent: overrides.userAgent } : {}),
  });

  return { client, fetchMock, provider, sleepMock, sleepCalls };
}

afterEach(() => {
  vi.restoreAllMocks();
});

// ---------------------------------------------------------------------------
// Success / basics
// ---------------------------------------------------------------------------

describe('createHttpClient — successful requests', () => {
  it('returns the parsed JSON body on 200 and sends Bearer token + substituted path + query', async () => {
    const { client, fetchMock, provider } = buildClient({
      responses: [
        mockResponse({
          status: 200,
          body: { id: 'abc', name: 'Hello' },
          headers: { 'Content-Type': 'application/json' },
        }),
      ],
    });

    const out = await client.get<{ id: string; name: string }>(
      '/albums/{id}',
      {
        pathParams: { id: 'abc' },
        query: { market: 'US', ids: ['x', 'y', 'z'] },
      },
    );

    expect(out).toEqual({ id: 'abc', name: 'Hello' });
    expect(provider.getAccessToken).toHaveBeenCalledTimes(1);
    expect(fetchMock).toHaveBeenCalledTimes(1);

    const [calledUrl, calledInit] = fetchMock.mock.calls[0] as [
      URL,
      RequestInit,
    ];
    expect(calledUrl).toBeInstanceOf(URL);
    expect(calledUrl.pathname).toBe('/v1/albums/abc');
    expect(calledUrl.searchParams.get('market')).toBe('US');
    // Spotify convention: comma-joined arrays.
    expect(calledUrl.searchParams.get('ids')).toBe('x,y,z');

    const headers = new Headers(calledInit.headers);
    expect(headers.get('Authorization')).toBe('Bearer tok-1');
    expect(headers.get('Accept')).toBe('application/json');
  });

  it('returns undefined on 204 No Content', async () => {
    const { client } = buildClient({
      responses: [mockResponse({ status: 204 })],
    });

    const out = await client.delete<unknown>('/me/following');
    expect(out).toBeUndefined();
  });

  it('URL-encodes path param values containing special characters', async () => {
    const { client, fetchMock } = buildClient({
      responses: [mockResponse({ status: 200, body: { ok: true } })],
    });

    await client.get('/users/{id}', { pathParams: { id: 'user name/weird?' } });

    const [calledUrl] = fetchMock.mock.calls[0] as [URL, RequestInit];
    expect(calledUrl.pathname).toContain(encodeURIComponent('user name/weird?'));
    expect(calledUrl.pathname).not.toContain(' ');
    expect(calledUrl.pathname).not.toContain('?');
  });
});

// ---------------------------------------------------------------------------
// 401 refresh path
// ---------------------------------------------------------------------------

describe('createHttpClient — 401 handling', () => {
  it('refreshes the token on 401 and retries once with the new token', async () => {
    const provider = makeProvider();
    const { client, fetchMock } = buildClient({
      tokenProvider: provider,
      responses: [
        mockResponse({ status: 401, body: { error: { message: 'expired' } } }),
        mockResponse({ status: 200, body: { ok: true } }),
      ],
    });

    // After refresh, subsequent getAccessToken calls should return the new token.
    (provider.getAccessToken as ReturnType<typeof vi.fn>)
      .mockResolvedValueOnce('tok-1')
      .mockResolvedValueOnce('tok-2');

    const out = await client.get<{ ok: boolean }>('/me');
    expect(out).toEqual({ ok: true });
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(provider.refresh).toHaveBeenCalledTimes(1);

    const secondHeaders = new Headers(
      (fetchMock.mock.calls[1] as [URL, RequestInit])[1].headers,
    );
    expect(secondHeaders.get('Authorization')).toBe('Bearer tok-2');
  });

  it('throws SpotifyAuthError when the second attempt also returns 401', async () => {
    const provider = makeProvider();
    const { client, fetchMock } = buildClient({
      tokenProvider: provider,
      responses: [
        mockResponse({ status: 401, body: { error: { message: 'expired' } } }),
        mockResponse({ status: 401, body: { error: { message: 'still bad' } } }),
      ],
    });

    await expect(client.get('/me')).rejects.toBeInstanceOf(SpotifyAuthError);
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(provider.refresh).toHaveBeenCalledTimes(1);
  });

  it('does not leak the bearer token in a 401 error message', async () => {
    const provider = makeProvider();
    (provider.getAccessToken as ReturnType<typeof vi.fn>).mockResolvedValue(
      'leaky-token-xyz-987',
    );
    (provider.refresh as ReturnType<typeof vi.fn>).mockResolvedValue(
      'leaky-token-xyz-987',
    );
    const { client } = buildClient({
      tokenProvider: provider,
      responses: [
        mockResponse({ status: 401, body: { error: { message: 'x' } } }),
        mockResponse({ status: 401, body: { error: { message: 'y' } } }),
      ],
    });

    let captured: unknown;
    try {
      await client.get('/me');
    } catch (e) {
      captured = e;
    }
    expect(captured).toBeInstanceOf(SpotifyAuthError);
    const err = captured as SpotifyAuthError;
    expect(err.message).not.toContain('leaky-token-xyz-987');
    expect(err.toString()).not.toContain('leaky-token-xyz-987');
  });
});

// ---------------------------------------------------------------------------
// 429 handling
// ---------------------------------------------------------------------------

describe('createHttpClient — 429 rate limiting', () => {
  it('sleeps for Retry-After (seconds) and retries, returning 200', async () => {
    const { client, fetchMock, sleepCalls } = buildClient({
      responses: [
        mockResponse({
          status: 429,
          body: { error: { message: 'slow down' } },
          headers: { 'Retry-After': '2' },
        }),
        mockResponse({ status: 200, body: { ok: true } }),
      ],
    });

    const out = await client.get<{ ok: boolean }>('/me');
    expect(out).toEqual({ ok: true });
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(sleepCalls).toEqual([2000]);
  });

  it('parses Retry-After as an HTTP-date and sleeps for the correct ms delta', async () => {
    const now = 1_700_000_000_000;
    const whenIso = new Date(now + 3_000).toUTCString();
    const { client, fetchMock, sleepCalls } = buildClient({
      now: () => now,
      responses: [
        mockResponse({
          status: 429,
          body: {},
          headers: { 'Retry-After': whenIso },
        }),
        mockResponse({ status: 200, body: { ok: true } }),
      ],
    });

    await client.get('/me');
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(sleepCalls).toHaveLength(1);
    // Allow for sub-second rounding in the HTTP-date encoding.
    expect(sleepCalls[0]).toBeGreaterThanOrEqual(0);
    expect(sleepCalls[0]).toBeLessThanOrEqual(3_000);
  });

  it('sleeps then retries via real setTimeout when fake timers are advanced', async () => {
    vi.useFakeTimers();
    try {
      const provider = makeProvider();
      const responses = [
        mockResponse({
          status: 429,
          body: {},
          headers: { 'Retry-After': '1' },
        }),
        mockResponse({ status: 200, body: { ok: true } }),
      ];
      const fetchMock = vi.fn(async (): Promise<Response> => {
        const next = responses.shift();
        if (!next) throw new Error('exhausted');
        return Promise.resolve(next);
      });
      const client = createHttpClient({
        tokenProvider: provider,
        fetch: fetchMock as unknown as typeof globalThis.fetch,
      });

      const p = client.get<{ ok: boolean }>('/me');
      // Drain any micro-tasks the client has queued before setTimeout is
      // scheduled, then advance past the 1-second Retry-After.
      await vi.advanceTimersByTimeAsync(1_500);
      const result = await p;
      expect(result).toEqual({ ok: true });
      expect(fetchMock).toHaveBeenCalledTimes(2);
    } finally {
      vi.useRealTimers();
    }
  });

  it('throws SpotifyRateLimitError after exhausting retries', async () => {
    const responses = [
      mockResponse({ status: 429, body: {}, headers: { 'Retry-After': '1' } }),
      mockResponse({ status: 429, body: {}, headers: { 'Retry-After': '1' } }),
      mockResponse({ status: 429, body: {}, headers: { 'Retry-After': '1' } }),
      mockResponse({
        status: 429,
        body: { error: { message: 'hard cap' } },
        headers: { 'Retry-After': '5' },
      }),
    ];
    const { client, fetchMock } = buildClient({
      responses,
      maxRetries: 3,
    });

    let caught: unknown;
    try {
      await client.get('/me');
    } catch (e) {
      caught = e;
    }
    expect(caught).toBeInstanceOf(SpotifyRateLimitError);
    const err = caught as SpotifyRateLimitError;
    expect(err.retryAfterMs).toBe(5_000);
    expect(fetchMock).toHaveBeenCalledTimes(4); // 1 initial + 3 retries
  });
});

// ---------------------------------------------------------------------------
// 5xx handling
// ---------------------------------------------------------------------------

describe('createHttpClient — 5xx handling', () => {
  it('retries on 500 with backoff and returns 200 on a later attempt', async () => {
    const { client, fetchMock, sleepCalls } = buildClient({
      responses: [
        mockResponse({ status: 500, body: { error: { message: 'boom' } } }),
        mockResponse({ status: 500, body: { error: { message: 'still boom' } } }),
        mockResponse({ status: 200, body: { ok: true } }),
      ],
      maxRetries: 3,
    });

    const out = await client.get<{ ok: boolean }>('/me');
    expect(out).toEqual({ ok: true });
    expect(fetchMock).toHaveBeenCalledTimes(3);
    // Two sleeps (one per 500 retry).
    expect(sleepCalls).toHaveLength(2);
    // Full-jitter: each value in [0, cap]. Just assert non-negative finite.
    for (const ms of sleepCalls) {
      expect(ms).toBeGreaterThanOrEqual(0);
      expect(Number.isFinite(ms)).toBe(true);
    }
  });

  it('throws SpotifyApiError after exhausting retries on 500', async () => {
    const responses = [
      mockResponse({ status: 500, body: { error: { message: 'e1' } } }),
      mockResponse({ status: 500, body: { error: { message: 'e2' } } }),
      mockResponse({ status: 500, body: { error: { message: 'e3' } } }),
      mockResponse({ status: 500, body: { error: { message: 'e4' } } }),
    ];
    const { client, fetchMock } = buildClient({ responses, maxRetries: 3 });

    let caught: unknown;
    try {
      await client.get('/me');
    } catch (e) {
      caught = e;
    }
    expect(caught).toBeInstanceOf(SpotifyApiError);
    const err = caught as SpotifyApiError;
    expect(err.status).toBe(500);
    expect(fetchMock).toHaveBeenCalledTimes(4);
  });
});

// ---------------------------------------------------------------------------
// Non-retryable errors
// ---------------------------------------------------------------------------

describe('createHttpClient — non-retryable errors', () => {
  it('throws SpotifyBadRequestError on 400 without retrying', async () => {
    const { client, fetchMock } = buildClient({
      responses: [
        mockResponse({ status: 400, body: { error: { message: 'bad input' } } }),
      ],
    });

    let caught: unknown;
    try {
      await client.get('/me');
    } catch (e) {
      caught = e;
    }
    expect(caught).toBeInstanceOf(SpotifyBadRequestError);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('throws SpotifyNotFoundError on 404 without retrying', async () => {
    const { client, fetchMock } = buildClient({
      responses: [
        mockResponse({ status: 404, body: { error: { message: 'missing' } } }),
      ],
    });

    let caught: unknown;
    try {
      await client.get('/albums/{id}', { pathParams: { id: 'nope' } });
    } catch (e) {
      caught = e;
    }
    expect(caught).toBeInstanceOf(SpotifyNotFoundError);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('throws SpotifyApiError for other non-retryable statuses (e.g. 403)', async () => {
    const { client, fetchMock } = buildClient({
      responses: [
        mockResponse({ status: 403, body: { error: { message: 'forbidden' } } }),
      ],
    });

    let caught: unknown;
    try {
      await client.get('/me');
    } catch (e) {
      caught = e;
    }
    expect(caught).toBeInstanceOf(SpotifyApiError);
    const err = caught as SpotifyApiError;
    expect(err.status).toBe(403);
    expect(err).not.toBeInstanceOf(SpotifyBadRequestError);
    expect(err).not.toBeInstanceOf(SpotifyNotFoundError);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});

// ---------------------------------------------------------------------------
// Query + path-param serialization
// ---------------------------------------------------------------------------

describe('createHttpClient — URL construction', () => {
  it('serializes array query values as comma-joined lists', async () => {
    const { client, fetchMock } = buildClient({
      responses: [mockResponse({ status: 200, body: {} })],
    });

    await client.get('/tracks', { query: { ids: ['a', 'b', 'c'] } });
    const [url] = fetchMock.mock.calls[0] as [URL, RequestInit];
    expect(url.searchParams.get('ids')).toBe('a,b,c');
    // The source uses URL's searchParams which URL-encodes commas as %2C on
    // stringify — assert against whichever form the real URL emits.
    const raw = url.toString();
    const commaEncoded = raw.includes('ids=a%2Cb%2Cc');
    const commaRaw = raw.includes('ids=a,b,c');
    expect(commaEncoded || commaRaw).toBe(true);
  });

  it('omits query entries whose value is undefined', async () => {
    const { client, fetchMock } = buildClient({
      responses: [mockResponse({ status: 200, body: {} })],
    });

    await client.get('/me', {
      query: { market: 'US', limit: undefined },
    });
    const [url] = fetchMock.mock.calls[0] as [URL, RequestInit];
    expect(url.searchParams.get('market')).toBe('US');
    expect(url.searchParams.has('limit')).toBe(false);
  });

  it('substitutes {name} placeholders in the path', async () => {
    const { client, fetchMock } = buildClient({
      responses: [mockResponse({ status: 200, body: {} })],
    });

    await client.get('/albums/{id}', { pathParams: { id: 'abc' } });
    const [url] = fetchMock.mock.calls[0] as [URL, RequestInit];
    expect(url.pathname).toBe('/v1/albums/abc');
  });

  it('throws when a path param is referenced but the map omits its value', async () => {
    const { client } = buildClient({
      responses: [mockResponse({ status: 200, body: {} })],
    });

    // Passing an (empty) pathParams map activates substitution; an absent
    // value for a referenced placeholder raises.
    await expect(
      client.get('/albums/{id}', { pathParams: {} }),
    ).rejects.toThrow(/Missing path parameter/);
  });
});

// ---------------------------------------------------------------------------
// noAuth
// ---------------------------------------------------------------------------

describe('createHttpClient — noAuth', () => {
  it('does not attach Authorization header and does not call getAccessToken', async () => {
    const provider = makeProvider();
    const { client, fetchMock } = buildClient({
      tokenProvider: provider,
      responses: [mockResponse({ status: 200, body: { access_token: 'x' } })],
    });

    await client.request({
      method: 'POST',
      path: '/api/token',
      noAuth: true,
      contentType: 'application/x-www-form-urlencoded',
      body: { grant_type: 'client_credentials' },
    });

    expect(provider.getAccessToken).not.toHaveBeenCalled();
    const [, init] = fetchMock.mock.calls[0] as [URL, RequestInit];
    const headers = new Headers(init.headers);
    expect(headers.get('Authorization')).toBeNull();
  });

  it('on 401 with noAuth, throws SpotifyAuthError without attempting refresh', async () => {
    const provider = makeProvider();
    const { client, fetchMock } = buildClient({
      tokenProvider: provider,
      responses: [mockResponse({ status: 401, body: { error: 'invalid_client' } })],
    });

    await expect(
      client.request({
        method: 'POST',
        path: '/api/token',
        noAuth: true,
      }),
    ).rejects.toBeInstanceOf(SpotifyAuthError);

    expect(provider.refresh).not.toHaveBeenCalled();
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});

// ---------------------------------------------------------------------------
// Request bodies
// ---------------------------------------------------------------------------

describe('createHttpClient — request bodies', () => {
  it('JSON body: serializes with JSON.stringify and sets Content-Type', async () => {
    const { client, fetchMock } = buildClient({
      responses: [mockResponse({ status: 200, body: {} })],
    });

    await client.post('/playlists', { name: 'Road trip', public: false });

    const [, init] = fetchMock.mock.calls[0] as [URL, RequestInit];
    const headers = new Headers(init.headers);
    expect(headers.get('Content-Type')).toBe('application/json');
    expect(init.body).toBe(JSON.stringify({ name: 'Road trip', public: false }));
  });

  it('form-urlencoded body: accepts a plain object and serializes via URLSearchParams', async () => {
    const { client, fetchMock } = buildClient({
      responses: [mockResponse({ status: 200, body: {} })],
    });

    await client.request({
      method: 'POST',
      path: '/api/token',
      noAuth: true,
      contentType: 'application/x-www-form-urlencoded',
      body: { grant_type: 'refresh_token', refresh_token: 'r1' },
    });

    const [, init] = fetchMock.mock.calls[0] as [URL, RequestInit];
    const headers = new Headers(init.headers);
    expect(headers.get('Content-Type')).toBe('application/x-www-form-urlencoded');
    expect(init.body).toBeInstanceOf(URLSearchParams);
    const sent = init.body as URLSearchParams;
    expect(sent.get('grant_type')).toBe('refresh_token');
    expect(sent.get('refresh_token')).toBe('r1');
  });

  it('form-urlencoded body: passes URLSearchParams through unchanged', async () => {
    const { client, fetchMock } = buildClient({
      responses: [mockResponse({ status: 200, body: {} })],
    });

    const params = new URLSearchParams({ grant_type: 'client_credentials' });
    await client.request({
      method: 'POST',
      path: '/api/token',
      noAuth: true,
      contentType: 'application/x-www-form-urlencoded',
      body: params,
    });

    const [, init] = fetchMock.mock.calls[0] as [URL, RequestInit];
    expect(init.body).toBe(params);
  });

  it('image/jpeg body: passes the Uint8Array through and sets Content-Type', async () => {
    const { client, fetchMock } = buildClient({
      responses: [mockResponse({ status: 200, body: {} })],
    });

    const bytes = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10]);
    await client.request({
      method: 'PUT',
      path: '/playlists/{id}/images',
      pathParams: { id: 'p1' },
      contentType: 'image/jpeg',
      body: bytes,
    });

    const [, init] = fetchMock.mock.calls[0] as [URL, RequestInit];
    const headers = new Headers(init.headers);
    expect(headers.get('Content-Type')).toBe('image/jpeg');
    expect(init.body).toBe(bytes);
  });
});

// ---------------------------------------------------------------------------
// Convenience verbs + misc coverage
// ---------------------------------------------------------------------------

describe('createHttpClient — convenience verbs', () => {
  it('put() issues a PUT with JSON body by default', async () => {
    const { client, fetchMock } = buildClient({
      responses: [mockResponse({ status: 200, body: {} })],
    });

    await client.put('/me/following', { ids: ['u1'] });
    const [, init] = fetchMock.mock.calls[0] as [URL, RequestInit];
    expect(init.method).toBe('PUT');
    expect(init.body).toBe(JSON.stringify({ ids: ['u1'] }));
  });

  it('delete() issues a DELETE with no body', async () => {
    const { client, fetchMock } = buildClient({
      responses: [mockResponse({ status: 200, body: {} })],
    });

    await client.delete('/me/following');
    const [, init] = fetchMock.mock.calls[0] as [URL, RequestInit];
    expect(init.method).toBe('DELETE');
    expect(init.body).toBeUndefined();
  });

  it('post() without a body sends nothing and no Content-Type', async () => {
    const { client, fetchMock } = buildClient({
      responses: [mockResponse({ status: 200, body: {} })],
    });

    await client.post('/me/player/next');
    const [, init] = fetchMock.mock.calls[0] as [URL, RequestInit];
    expect(init.method).toBe('POST');
    expect(init.body).toBeUndefined();
    const headers = new Headers(init.headers);
    expect(headers.get('Content-Type')).toBeNull();
  });
});

describe('createHttpClient — misc behaviour', () => {
  it('image/jpeg: string body (base64) is passed through unchanged', async () => {
    const { client, fetchMock } = buildClient({
      responses: [mockResponse({ status: 200, body: {} })],
    });

    await client.request({
      method: 'PUT',
      path: '/playlists/p1/images',
      contentType: 'image/jpeg',
      body: 'QUJD',
    });
    const [, init] = fetchMock.mock.calls[0] as [URL, RequestInit];
    expect(init.body).toBe('QUJD');
  });

  it('image/jpeg: rejects non-Uint8Array / non-string bodies', async () => {
    const { client } = buildClient({ responses: [] });
    await expect(
      client.request({
        method: 'PUT',
        path: '/playlists/p1/images',
        contentType: 'image/jpeg',
        body: { not: 'bytes' },
      }),
    ).rejects.toThrow(/image\/jpeg body must be/);
  });

  it('form-urlencoded: rejects a non-object body', async () => {
    const { client } = buildClient({ responses: [] });
    await expect(
      client.request({
        method: 'POST',
        path: '/api/token',
        noAuth: true,
        contentType: 'application/x-www-form-urlencoded',
        body: 'raw=string',
      }),
    ).rejects.toThrow(/URLSearchParams or a flat object/);
  });

  it('form-urlencoded: rejects non-primitive field values', async () => {
    const { client } = buildClient({ responses: [] });
    await expect(
      client.request({
        method: 'POST',
        path: '/api/token',
        noAuth: true,
        contentType: 'application/x-www-form-urlencoded',
        body: { grant_type: 'x', nested: { bad: true } },
      }),
    ).rejects.toThrow(/must be string\|number\|boolean/);
  });

  it('form-urlencoded: skips undefined/null field values', async () => {
    const { client, fetchMock } = buildClient({
      responses: [mockResponse({ status: 200, body: {} })],
    });
    await client.request({
      method: 'POST',
      path: '/api/token',
      noAuth: true,
      contentType: 'application/x-www-form-urlencoded',
      body: { grant_type: 'x', skip_me: undefined, also_skip: null },
    });
    const [, init] = fetchMock.mock.calls[0] as [URL, RequestInit];
    const params = init.body as URLSearchParams;
    expect(params.get('grant_type')).toBe('x');
    expect(params.has('skip_me')).toBe(false);
    expect(params.has('also_skip')).toBe(false);
  });

  it('treats non-JSON text bodies as raw strings', async () => {
    const { client } = buildClient({
      responses: [
        mockResponse({
          status: 200,
          body: 'not-json',
          headers: { 'Content-Type': 'text/plain' },
        }),
      ],
    });
    const out = await client.get<string>('/me');
    expect(out).toBe('not-json');
  });

  it('throws a wrapped SpotifyAuthError when token refresh itself fails', async () => {
    const provider = makeProvider();
    (provider.refresh as ReturnType<typeof vi.fn>).mockRejectedValueOnce(
      new Error('refresh failed: network'),
    );
    const { client } = buildClient({
      tokenProvider: provider,
      responses: [mockResponse({ status: 401, body: {} })],
    });

    let caught: unknown;
    try {
      await client.get('/me');
    } catch (e) {
      caught = e;
    }
    expect(caught).toBeInstanceOf(SpotifyAuthError);
    const err = caught as SpotifyAuthError;
    expect(err.message).toContain('Token refresh failed');
    expect((err as { cause?: unknown }).cause).toBeInstanceOf(Error);
  });

  it('propagates an AbortSignal to fetch and throws on pre-aborted signal', async () => {
    const { client, fetchMock } = buildClient({
      responses: [mockResponse({ status: 200, body: {} })],
    });

    const controller = new AbortController();
    controller.abort();
    await expect(
      client.get('/me', { signal: controller.signal }),
    ).rejects.toBeTruthy();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('passes an AbortSignal through to fetch when not pre-aborted', async () => {
    const { client, fetchMock } = buildClient({
      responses: [mockResponse({ status: 200, body: {} })],
    });

    const controller = new AbortController();
    await client.get('/me', { signal: controller.signal });
    const [, init] = fetchMock.mock.calls[0] as [URL, RequestInit];
    expect(init.signal).toBe(controller.signal);
  });

  it('readResponseBody: empty body on a non-2xx response is passed as undefined', async () => {
    // Hits the readResponseBody early-return for non-2xx status codes.
    const { client } = buildClient({
      responses: [mockResponse({ status: 404, body: undefined })],
    });
    let caught: unknown;
    try {
      await client.get('/me');
    } catch (e) {
      caught = e;
    }
    expect(caught).toBeInstanceOf(SpotifyNotFoundError);
    expect((caught as SpotifyNotFoundError).body).toBeUndefined();
  });

  it('defaultSleep: handles ms<=0 via the built-in path (429 with Retry-After: 0)', async () => {
    vi.useFakeTimers();
    try {
      const provider = makeProvider();
      const responses = [
        mockResponse({ status: 429, body: {}, headers: { 'Retry-After': '0' } }),
        mockResponse({ status: 200, body: { ok: true } }),
      ];
      const fetchMock = vi.fn(async (): Promise<Response> => {
        const next = responses.shift();
        if (!next) throw new Error('exhausted');
        return Promise.resolve(next);
      });
      const client = createHttpClient({
        tokenProvider: provider,
        fetch: fetchMock as unknown as typeof globalThis.fetch,
        // NOT passing sleep — exercises defaultSleep.
      });

      const result = await client.get<{ ok: boolean }>('/me');
      expect(result).toEqual({ ok: true });
      expect(fetchMock).toHaveBeenCalledTimes(2);
    } finally {
      vi.useRealTimers();
    }
  });

  it('defaults maxRetries to 3 when not provided', async () => {
    // Build a client without our test helper so we don't override maxRetries.
    const provider = makeProvider();
    const responses = [
      mockResponse({ status: 500, body: {} }),
      mockResponse({ status: 500, body: {} }),
      mockResponse({ status: 500, body: {} }),
      mockResponse({ status: 500, body: {} }),
    ];
    const fetchMock = vi.fn(async (): Promise<Response> => {
      const next = responses.shift();
      if (!next) throw new Error('exhausted');
      return Promise.resolve(next);
    });
    const sleep = vi.fn(async (): Promise<void> => Promise.resolve());
    const client = createHttpClient({
      tokenProvider: provider,
      fetch: fetchMock as unknown as typeof globalThis.fetch,
      sleep,
    });

    await expect(client.get('/me')).rejects.toBeInstanceOf(SpotifyApiError);
    // default = 3 → 1 + 3 = 4 attempts
    expect(fetchMock).toHaveBeenCalledTimes(4);
  });
});

// ---------------------------------------------------------------------------
// Debug logging (SPOTIFY_CLI_LOG_LEVEL=debug)
// ---------------------------------------------------------------------------

describe('createHttpClient — debug logging', () => {
  it('writes a one-line stderr entry per request without leaking the token', async () => {
    const savedLevel = process.env.SPOTIFY_CLI_LOG_LEVEL;
    process.env.SPOTIFY_CLI_LOG_LEVEL = 'debug';
    const provider = makeProvider();
    (provider.getAccessToken as ReturnType<typeof vi.fn>).mockResolvedValue(
      'super-secret-bearer-abc123',
    );
    const captured: string[] = [];
    const stderrSpy = vi
      .spyOn(process.stderr, 'write')
      .mockImplementation(((chunk: string | Uint8Array): boolean => {
        captured.push(
          typeof chunk === 'string' ? chunk : Buffer.from(chunk).toString('utf8'),
        );
        return true;
      }) as typeof process.stderr.write);

    try {
      const { client } = buildClient({
        tokenProvider: provider,
        responses: [mockResponse({ status: 200, body: { ok: true } })],
      });
      await client.get('/me');

      const joined = captured.join('');
      expect(joined).toContain('spotify[http]');
      expect(joined).toContain('GET');
      expect(joined).toContain('/me');
      expect(joined).toContain('200');
      expect(joined).not.toContain('super-secret-bearer-abc123');
      expect(joined).not.toContain('Bearer');
      expect(joined).not.toContain('Authorization');
    } finally {
      stderrSpy.mockRestore();
      if (savedLevel === undefined) {
        delete process.env.SPOTIFY_CLI_LOG_LEVEL;
      } else {
        process.env.SPOTIFY_CLI_LOG_LEVEL = savedLevel;
      }
    }
  });

  it('writes nothing to stderr when SPOTIFY_CLI_LOG_LEVEL is unset', async () => {
    const savedLevel = process.env.SPOTIFY_CLI_LOG_LEVEL;
    delete process.env.SPOTIFY_CLI_LOG_LEVEL;
    const captured: string[] = [];
    const stderrSpy = vi
      .spyOn(process.stderr, 'write')
      .mockImplementation(((chunk: string | Uint8Array): boolean => {
        captured.push(
          typeof chunk === 'string' ? chunk : Buffer.from(chunk).toString('utf8'),
        );
        return true;
      }) as typeof process.stderr.write);

    try {
      const { client } = buildClient({
        responses: [mockResponse({ status: 200, body: { ok: true } })],
      });
      await client.get('/me');
      expect(captured.join('')).toBe('');
    } finally {
      stderrSpy.mockRestore();
      if (savedLevel !== undefined) {
        process.env.SPOTIFY_CLI_LOG_LEVEL = savedLevel;
      }
    }
  });
});

// ---------------------------------------------------------------------------
// parseRetryAfter (direct)
// ---------------------------------------------------------------------------

describe('parseRetryAfter', () => {
  const now = (): number => 1_700_000_000_000;

  it('uses the fallback when the header is null or empty', () => {
    expect(parseRetryAfter(null, now, 1234)).toBe(1234);
    expect(parseRetryAfter('   ', now, 5)).toBe(5);
  });

  it('interprets a bare integer as delta-seconds', () => {
    expect(parseRetryAfter('3', now, 0)).toBe(3_000);
  });

  it('interprets a decimal as fractional seconds (rounded up to ms)', () => {
    expect(parseRetryAfter('1.5', now, 0)).toBe(1_500);
  });

  it('parses an HTTP-date and returns the positive delta in ms', () => {
    const when = new Date(now() + 2_500).toUTCString();
    const ms = parseRetryAfter(when, now, 0);
    expect(ms).toBeGreaterThanOrEqual(0);
    expect(ms).toBeLessThanOrEqual(2_500);
  });

  it('clamps past-dated HTTP-date to 0 ms', () => {
    const when = new Date(now() - 10_000).toUTCString();
    expect(parseRetryAfter(when, now, 0)).toBe(0);
  });

  it('falls back when the header is neither a number nor a parseable date', () => {
    expect(parseRetryAfter('not-a-date', now, 99)).toBe(99);
  });
});
