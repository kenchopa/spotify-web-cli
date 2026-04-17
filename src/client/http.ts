/**
 * Typed HTTP client for the Spotify Web API.
 *
 * Handles: URL templating, query serialization (Spotify's `,`-joined arrays),
 * bearer-token injection, single-shot 401→refresh retry, 429 Retry-After
 * waits, and 5xx exponential backoff with jitter. All transport errors are
 * mapped to typed {@link SpotifyApiError} subclasses.
 *
 * @module client/http
 */

import { randomInt } from 'node:crypto';

import {
  SpotifyApiError,
  SpotifyAuthError,
  SpotifyBadRequestError,
  SpotifyNotFoundError,
  SpotifyRateLimitError,
} from './errors.js';
import pkg from '../../package.json' with { type: 'json' };

const PACKAGE_VERSION: string =
  typeof (pkg as { version?: unknown }).version === 'string'
    ? (pkg as { version: string }).version
    : '0.0.0';

const DEFAULT_BASE_URL = 'https://api.spotify.com/v1';
const DEFAULT_MAX_RETRIES = 3;
const BACKOFF_BASE_MS = 500;
const BACKOFF_CAP_MS = 8_000;

/**
 * Pluggable access-token source.
 *
 * The HTTP client calls {@link TokenProvider.getAccessToken} before every
 * request, and {@link TokenProvider.refresh} when the server returns `401`.
 * Auth-module factories (`createUserTokenProvider`, `createAppTokenProvider`)
 * return concrete implementations.
 */
export interface TokenProvider {
  /** Return a currently-valid access token, refreshing transparently if needed. */
  getAccessToken(): Promise<string>;
  /** Force a refresh-token exchange and return the new access token. */
  refresh(): Promise<string>;
}

export interface HttpClientOptions {
  /** Default: `https://api.spotify.com/v1`. */
  baseUrl?: string;
  tokenProvider: TokenProvider;
  /** Injected for tests. Defaults to `globalThis.fetch`. */
  fetch?: typeof globalThis.fetch;
  /** Default: `3`. Applies to 5xx and 429 responses. */
  maxRetries?: number;
  userAgent?: string;
  /** Injected for tests — defaults to `(ms) => new Promise(r => setTimeout(r, ms))`. */
  sleep?: (ms: number) => Promise<void>;
  /** Injected for tests — wall-clock source (ms). Defaults to `Date.now`. */
  now?: () => number;
}

export type HttpMethod = 'GET' | 'POST' | 'PUT' | 'DELETE';

export type QueryPrimitive = string | number | boolean;
export type QueryValue =
  | QueryPrimitive
  | readonly QueryPrimitive[]
  | undefined;

export type ContentType =
  | 'application/json'
  | 'image/jpeg'
  | 'application/x-www-form-urlencoded';

export interface HttpRequest {
  method: HttpMethod;
  /** Template path, e.g. `/albums/{id}`. Leading slash required. */
  path: string;
  /** Substitutes `{name}` placeholders in `path`. URL-encoded automatically. */
  pathParams?: Record<string, string>;
  /** Flattened onto the query string. `undefined` values are omitted. */
  query?: Record<string, QueryValue>;
  body?: unknown;
  /** Defaults to `application/json` when `body` is set. */
  contentType?: ContentType;
  /**
   * If `true`, skip auth token injection — used by the auth module when
   * calling `POST https://accounts.spotify.com/api/token`.
   */
  noAuth?: boolean;
  /** Optional abort signal propagated to `fetch` and retry waits. */
  signal?: AbortSignal;
}

export interface HttpClient {
  /** Issue an arbitrary request and return the typed JSON body. */
  request<T>(req: HttpRequest): Promise<T>;

  /** Convenience wrapper for `GET`. */
  get<T>(
    path: string,
    opts?: Omit<HttpRequest, 'method' | 'path'>,
  ): Promise<T>;

  /** Convenience wrapper for `POST`. Serializes `body` as JSON by default. */
  post<T>(
    path: string,
    body?: unknown,
    opts?: Omit<HttpRequest, 'method' | 'path' | 'body'>,
  ): Promise<T>;

  /** Convenience wrapper for `PUT`. Serializes `body` as JSON by default. */
  put<T>(
    path: string,
    body?: unknown,
    opts?: Omit<HttpRequest, 'method' | 'path' | 'body'>,
  ): Promise<T>;

  /** Convenience wrapper for `DELETE`. */
  delete<T>(
    path: string,
    opts?: Omit<HttpRequest, 'method' | 'path'>,
  ): Promise<T>;
}

// ---------------------------------------------------------------------------
// Internal helpers
// ---------------------------------------------------------------------------

function defaultSleep(ms: number): Promise<void> {
  if (ms <= 0) {
    return Promise.resolve();
  }
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function substitutePathParams(
  path: string,
  params: Record<string, string> | undefined,
): string {
  if (!params) {
    return path;
  }
  return path.replace(/\{([^}]+)\}/g, (_match, name: string) => {
    const value = params[name];
    if (value === undefined) {
      throw new Error(`Missing path parameter: ${name}`);
    }
    return encodeURIComponent(value);
  });
}

function appendQuery(url: URL, query: Record<string, QueryValue> | undefined): void {
  if (!query) {
    return;
  }
  for (const [key, value] of Object.entries(query)) {
    if (value === undefined) continue;
    if (Array.isArray(value)) {
      // Spotify convention: comma-joined lists (e.g. `ids=a,b,c`).
      const items = value as readonly QueryPrimitive[];
      url.searchParams.set(key, items.map((item) => String(item)).join(','));
    } else {
      url.searchParams.set(key, String(value));
    }
  }
}

type FetchBody = string | Uint8Array | URLSearchParams;

interface PreparedBody {
  body: FetchBody | undefined;
  contentType: ContentType | undefined;
}

function prepareBody(req: HttpRequest): PreparedBody {
  if (req.body === undefined || req.body === null) {
    return { body: undefined, contentType: undefined };
  }
  const contentType: ContentType = req.contentType ?? 'application/json';
  switch (contentType) {
    case 'application/json':
      return {
        body: JSON.stringify(req.body),
        contentType,
      };
    case 'image/jpeg': {
      if (req.body instanceof Uint8Array) {
        return { body: req.body, contentType };
      }
      if (typeof req.body === 'string') {
        return { body: req.body, contentType };
      }
      throw new Error(
        'image/jpeg body must be a Uint8Array/Buffer or base64 string',
      );
    }
    case 'application/x-www-form-urlencoded': {
      if (req.body instanceof URLSearchParams) {
        return { body: req.body, contentType };
      }
      if (typeof req.body === 'object' && !Array.isArray(req.body)) {
        const params = new URLSearchParams();
        for (const [key, value] of Object.entries(
          req.body as Record<string, unknown>,
        )) {
          if (value === undefined || value === null) continue;
          if (
            typeof value === 'string' ||
            typeof value === 'number' ||
            typeof value === 'boolean'
          ) {
            params.set(key, String(value));
          } else {
            throw new Error(
              `Form body field "${key}" must be string|number|boolean`,
            );
          }
        }
        return { body: params, contentType };
      }
      throw new Error(
        'application/x-www-form-urlencoded body must be URLSearchParams or a flat object',
      );
    }
    default: {
      // Exhaustiveness guard for future ContentType values.
      const exhaustive: never = contentType;
      throw new Error(`Unsupported content type: ${String(exhaustive)}`);
    }
  }
}

async function readResponseBody(response: Response): Promise<unknown> {
  const text = await response.text();
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return text;
  }
}

/**
 * Parse a `Retry-After` header. Accepts a delta-seconds integer/decimal or an
 * HTTP-date. Returns milliseconds (>= 0). Falls back to a default when the
 * value is unusable.
 */
export function parseRetryAfter(
  header: string | null,
  now: () => number,
  fallbackMs: number,
): number {
  if (header === null || header.trim().length === 0) {
    return fallbackMs;
  }
  const trimmed = header.trim();
  // Bare integer/decimal → seconds.
  if (/^\d+(?:\.\d+)?$/.test(trimmed)) {
    const seconds = Number.parseFloat(trimmed);
    if (!Number.isFinite(seconds) || seconds < 0) return fallbackMs;
    return Math.ceil(seconds * 1000);
  }
  const timestamp = Date.parse(trimmed);
  if (Number.isNaN(timestamp)) {
    return fallbackMs;
  }
  const delta = timestamp - now();
  return delta > 0 ? delta : 0;
}

function computeBackoffMs(attempt: number): number {
  // attempt is 1-indexed (1st retry → 500ms base).
  const exp = Math.min(BACKOFF_CAP_MS, BACKOFF_BASE_MS * 2 ** (attempt - 1));
  // Full-jitter: uniform in [0, exp].
  const max = Math.max(1, Math.floor(exp));
  return randomInt(0, max + 1);
}

function mapNonRetryableError(
  status: number,
  body: unknown,
  request: HttpRequest,
): SpotifyApiError {
  if (status === 400) return new SpotifyBadRequestError(body, request);
  if (status === 404) return new SpotifyNotFoundError(body, request);
  return new SpotifyApiError(status, body, request);
}

// ---------------------------------------------------------------------------
// Public factory
// ---------------------------------------------------------------------------

/**
 * Build a concrete {@link HttpClient}.
 */
export function createHttpClient(options: HttpClientOptions): HttpClient {
  const baseUrl = (options.baseUrl ?? DEFAULT_BASE_URL).replace(/\/+$/u, '');
  const tokenProvider = options.tokenProvider;
  const fetchImpl = options.fetch ?? globalThis.fetch.bind(globalThis);
  const maxRetries = options.maxRetries ?? DEFAULT_MAX_RETRIES;
  const userAgent = options.userAgent ?? `spotify-cli/${PACKAGE_VERSION}`;
  const sleep = options.sleep ?? defaultSleep;
  const now: () => number = options.now ?? ((): number => Date.now());

  function buildUrl(req: HttpRequest): URL {
    const substituted = substitutePathParams(req.path, req.pathParams);
    const url = new URL(baseUrl + substituted);
    appendQuery(url, req.query);
    return url;
  }

  async function performFetch(
    req: HttpRequest,
    accessToken: string | undefined,
  ): Promise<Response> {
    const url = buildUrl(req);
    const prepared = prepareBody(req);
    const headers = new Headers();
    headers.set('Accept', 'application/json');
    headers.set('User-Agent', userAgent);
    if (prepared.contentType) {
      headers.set('Content-Type', prepared.contentType);
    }
    if (!req.noAuth && accessToken !== undefined) {
      headers.set('Authorization', `Bearer ${accessToken}`);
    }
    const init: RequestInit = {
      method: req.method,
      headers,
    };
    if (prepared.body !== undefined) {
      init.body = prepared.body;
    }
    if (req.signal) {
      init.signal = req.signal;
    }
    const debug = process.env.SPOTIFY_CLI_LOG_LEVEL === 'debug';
    const started = debug ? now() : 0;
    const response = await fetchImpl(url, init);
    if (debug) {
      // NEVER log Authorization, refresh_token, client_secret, or request
      // bodies — just the method, URL, status code, and elapsed time. The
      // URL is safe (Spotify does not put secrets in path/query), but body
      // and headers are explicitly omitted.
      const elapsed = Math.max(0, now() - started);
      const line = `spotify[http]: ${req.method} ${url.toString()} -> ${String(response.status)} (${String(elapsed)}ms)\n`;
      process.stderr.write(line);
    }
    return response;
  }

  async function request<T>(req: HttpRequest): Promise<T> {
    let refreshed = false;
    let retries = 0;
    for (;;) {
      req.signal?.throwIfAborted();
      const accessToken = req.noAuth
        ? undefined
        : await tokenProvider.getAccessToken();
      const response = await performFetch(req, accessToken);
      const status = response.status;

      if (status >= 200 && status < 300) {
        if (status === 204) {
          return undefined as T;
        }
        const body = await readResponseBody(response);
        return body as T;
      }

      const body = await readResponseBody(response);

      if (status === 401) {
        if (req.noAuth || refreshed) {
          throw new SpotifyAuthError(
            `Authentication failed for ${req.method} ${req.path}`,
            401,
            body,
          );
        }
        refreshed = true;
        try {
          await tokenProvider.refresh();
        } catch (cause) {
          const err = new SpotifyAuthError(
            `Token refresh failed for ${req.method} ${req.path}`,
            401,
            body,
          );
          (err as { cause?: unknown }).cause = cause;
          throw err;
        }
        continue;
      }

      if (status === 429) {
        const retryAfterMs = parseRetryAfter(
          response.headers.get('Retry-After'),
          now,
          computeBackoffMs(retries + 1),
        );
        if (retries >= maxRetries) {
          throw new SpotifyRateLimitError(retryAfterMs, body, req);
        }
        retries += 1;
        await sleep(retryAfterMs);
        continue;
      }

      if (status >= 500 && status < 600) {
        if (retries >= maxRetries) {
          throw new SpotifyApiError(status, body, req);
        }
        retries += 1;
        await sleep(computeBackoffMs(retries));
        continue;
      }

      throw mapNonRetryableError(status, body, req);
    }
  }

  return {
    request,
    get<T>(path: string, opts?: Omit<HttpRequest, 'method' | 'path'>): Promise<T> {
      return request<T>({ ...(opts ?? {}), method: 'GET', path });
    },
    post<T>(
      path: string,
      body?: unknown,
      opts?: Omit<HttpRequest, 'method' | 'path' | 'body'>,
    ): Promise<T> {
      const base: HttpRequest = { ...(opts ?? {}), method: 'POST', path };
      if (body !== undefined) {
        base.body = body;
      }
      return request<T>(base);
    },
    put<T>(
      path: string,
      body?: unknown,
      opts?: Omit<HttpRequest, 'method' | 'path' | 'body'>,
    ): Promise<T> {
      const base: HttpRequest = { ...(opts ?? {}), method: 'PUT', path };
      if (body !== undefined) {
        base.body = body;
      }
      return request<T>(base);
    },
    delete<T>(path: string, opts?: Omit<HttpRequest, 'method' | 'path'>): Promise<T> {
      return request<T>({ ...(opts ?? {}), method: 'DELETE', path });
    },
  };
}
