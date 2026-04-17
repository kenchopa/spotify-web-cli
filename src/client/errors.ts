/**
 * Typed error classes returned by the HTTP client.
 *
 * All classes extend `Error`. Messages are formatted so they never leak
 * bearer tokens or other Authorization header values.
 *
 * @module client/errors
 */

import { type HttpRequest } from './http.js';

interface SpotifyErrorShape {
  error?: string | { message?: string };
  error_description?: string;
  message?: string;
}

/**
 * Extract a human-readable message from a parsed Spotify error body.
 *
 * Spotify's conventional error shape is `{ error: { status, message } }`.
 * Auth endpoints occasionally return `{ error, error_description }` instead.
 * Any other payload collapses to the raw string (or undefined).
 */
function extractBodyMessage(body: unknown): string | undefined {
  if (body === null || body === undefined) {
    return undefined;
  }
  if (typeof body === 'string') {
    return body.length === 0 ? undefined : body;
  }
  if (typeof body !== 'object') {
    return undefined;
  }
  const record = body as SpotifyErrorShape;
  const errorField = record.error;
  if (typeof errorField === 'string') {
    const description = record.error_description;
    return typeof description === 'string' && description.length > 0
      ? `${errorField}: ${description}`
      : errorField;
  }
  if (errorField !== undefined) {
    const nestedMessage = errorField.message;
    if (typeof nestedMessage === 'string') {
      return nestedMessage;
    }
  }
  const topMessage = record.message;
  if (typeof topMessage === 'string') {
    return topMessage;
  }
  return undefined;
}

/**
 * Build a safe (no-secrets) error message for a non-2xx response.
 *
 * Only the verb, request path, status, and body error text are included.
 * Authorization headers are intentionally never read here.
 */
function formatApiMessage(
  status: number,
  body: unknown,
  request: HttpRequest,
): string {
  const bodyMessage = extractBodyMessage(body);
  const tail = bodyMessage === undefined ? '' : ` ${bodyMessage}`;
  return `${request.method} ${request.path} failed: ${String(status)}${tail}`;
}

/**
 * Base class for any non-2xx Spotify API response. Carries the HTTP status,
 * the parsed JSON body (when available), and the originating request so
 * upstream code can log or retry.
 *
 * Message format: `"<METHOD> <path> failed: <status> <body error message>"`.
 */
export class SpotifyApiError extends Error {
  readonly status: number;
  readonly body: unknown;
  readonly request: HttpRequest;

  constructor(
    status: number,
    body: unknown,
    request: HttpRequest,
    message?: string,
  ) {
    super(message ?? formatApiMessage(status, body, request));
    this.name = 'SpotifyApiError';
    this.status = status;
    this.body = body;
    this.request = request;
  }
}

/**
 * Raised when authentication fails — missing token, invalid refresh token,
 * revoked scope, or any OAuth-server error. Mapped to exit code `2` by the
 * CLI global error handler.
 */
export class SpotifyAuthError extends Error {
  readonly status: number | undefined;
  readonly body: unknown;

  constructor(message: string, status?: number, body?: unknown) {
    super(message);
    this.name = 'SpotifyAuthError';
    this.status = status;
    this.body = body;
  }
}

/**
 * Raised when the server returns `429 Too Many Requests` and the client has
 * exhausted its retry budget. `retryAfterMs` reflects the last observed
 * `Retry-After` value in milliseconds.
 */
export class SpotifyRateLimitError extends SpotifyApiError {
  readonly retryAfterMs: number;

  constructor(
    retryAfterMs: number,
    body: unknown,
    request: HttpRequest,
    message?: string,
  ) {
    super(429, body, request, message ?? formatApiMessage(429, body, request));
    this.name = 'SpotifyRateLimitError';
    this.retryAfterMs = retryAfterMs;
  }
}

/**
 * Raised on `404 Not Found`. Mapped to exit code `4`.
 */
export class SpotifyNotFoundError extends SpotifyApiError {
  constructor(body: unknown, request: HttpRequest, message?: string) {
    super(404, body, request, message ?? formatApiMessage(404, body, request));
    this.name = 'SpotifyNotFoundError';
  }
}

/**
 * Raised on `400 Bad Request`. Mapped to exit code `5`.
 */
export class SpotifyBadRequestError extends SpotifyApiError {
  constructor(body: unknown, request: HttpRequest, message?: string) {
    super(400, body, request, message ?? formatApiMessage(400, body, request));
    this.name = 'SpotifyBadRequestError';
  }
}
