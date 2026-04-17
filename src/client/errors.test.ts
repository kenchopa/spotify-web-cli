import { describe, expect, it } from 'vitest';

import {
  SpotifyApiError,
  SpotifyAuthError,
  SpotifyBadRequestError,
  SpotifyNotFoundError,
  SpotifyRateLimitError,
} from './errors.js';
import { type HttpRequest } from './http.js';

const BEARER_TOKEN = 'super-secret-bearer-token-abc123';

function makeRequest(overrides: Partial<HttpRequest> = {}): HttpRequest {
  return {
    method: 'GET',
    path: '/albums/{id}',
    ...overrides,
  };
}

describe('SpotifyApiError', () => {
  it('formats message with method, path, status, and nested body message', () => {
    const req = makeRequest();
    const err = new SpotifyApiError(
      404,
      { error: { message: 'not found' } },
      req,
    );
    expect(err).toBeInstanceOf(Error);
    expect(err).toBeInstanceOf(SpotifyApiError);
    expect(err.name).toBe('SpotifyApiError');
    expect(err.status).toBe(404);
    expect(err.message).toContain('GET');
    expect(err.message).toContain('/albums/{id}');
    expect(err.message).toContain('404');
    expect(err.message).toContain('not found');
    expect(err.request).toBe(req);
    expect(err.body).toEqual({ error: { message: 'not found' } });
  });

  it('never surfaces a bearer token from the request headers in its message', () => {
    // The HttpRequest shape intentionally does not carry headers, but the
    // source code must not read Authorization headers even if attached via
    // a loose cast from callers. Build a request with a smuggled-in header
    // field and verify the rendered message never contains the token.
    const req = makeRequest();
    (req as unknown as { headers: Record<string, string> }).headers = {
      Authorization: `Bearer ${BEARER_TOKEN}`,
    };

    const err = new SpotifyApiError(
      500,
      { error: { message: 'internal error' } },
      req,
    );

    expect(err.message).not.toContain(BEARER_TOKEN);
    expect(err.toString()).not.toContain(BEARER_TOKEN);
  });

  it('accepts a plain string body and includes it in the message', () => {
    const req = makeRequest({ method: 'POST', path: '/users' });
    const err = new SpotifyApiError(500, 'Gateway crash', req);
    expect(err.message).toContain('POST');
    expect(err.message).toContain('/users');
    expect(err.message).toContain('500');
    expect(err.message).toContain('Gateway crash');
  });

  it('accepts auth-style { error, error_description } bodies', () => {
    const req = makeRequest({ method: 'POST', path: '/api/token' });
    const err = new SpotifyApiError(
      400,
      { error: 'invalid_grant', error_description: 'Token expired' },
      req,
    );
    expect(err.message).toContain('invalid_grant');
    expect(err.message).toContain('Token expired');
  });

  it('falls back to status-only message when body provides no readable text', () => {
    const req = makeRequest();
    const err = new SpotifyApiError(502, undefined, req);
    expect(err.message).toContain('502');
  });

  it('uses an explicit override message when provided', () => {
    const req = makeRequest();
    const err = new SpotifyApiError(500, null, req, 'custom override');
    expect(err.message).toBe('custom override');
  });

  it('ignores non-string/non-object bodies', () => {
    const req = makeRequest();
    const err = new SpotifyApiError(500, 42, req);
    // "42" must not appear in message (as an error text, not the status).
    expect(err.message).toContain('500');
    // The fallback "status-only" message ends after the status code.
    expect(err.message).toMatch(/failed: 500\s*$/);
  });

  it('renders empty-string body as no body tail', () => {
    const req = makeRequest();
    const err = new SpotifyApiError(500, '', req);
    expect(err.message).toMatch(/failed: 500\s*$/);
  });

  it('falls back to top-level message when error field is absent', () => {
    const req = makeRequest();
    const err = new SpotifyApiError(500, { message: 'top-level boom' }, req);
    expect(err.message).toContain('top-level boom');
  });

  it('uses auth-style error code-only when description is missing', () => {
    const req = makeRequest({ method: 'POST', path: '/api/token' });
    const err = new SpotifyApiError(400, { error: 'invalid_grant' }, req);
    expect(err.message).toContain('invalid_grant');
    // No `<code>: <description>` join when description absent.
    expect(err.message).not.toContain('invalid_grant:');
  });
});

describe('SpotifyAuthError', () => {
  it('is an Error subclass', () => {
    const err = new SpotifyAuthError('auth failed', 401, {
      error: 'invalid_token',
    });
    expect(err).toBeInstanceOf(Error);
    expect(err).toBeInstanceOf(SpotifyAuthError);
    expect(err.name).toBe('SpotifyAuthError');
    expect(err.message).toBe('auth failed');
    expect(err.status).toBe(401);
    expect(err.body).toEqual({ error: 'invalid_token' });
  });

  it('allows optional status/body', () => {
    const err = new SpotifyAuthError('no token');
    expect(err.status).toBeUndefined();
    expect(err.body).toBeUndefined();
  });
});

describe('SpotifyRateLimitError', () => {
  it('stores retryAfterMs and extends SpotifyApiError', () => {
    const req = makeRequest();
    const err = new SpotifyRateLimitError(2500, { error: { message: 'slow down' } }, req);
    expect(err).toBeInstanceOf(SpotifyApiError);
    expect(err).toBeInstanceOf(SpotifyRateLimitError);
    expect(err.name).toBe('SpotifyRateLimitError');
    expect(err.retryAfterMs).toBe(2500);
    expect(err.status).toBe(429);
    expect(err.message).toContain('429');
    expect(err.message).toContain('slow down');
  });
});

describe('SpotifyNotFoundError', () => {
  it('extends SpotifyApiError with status 404', () => {
    const req = makeRequest();
    const err = new SpotifyNotFoundError({ error: { message: 'missing' } }, req);
    expect(err).toBeInstanceOf(SpotifyApiError);
    expect(err).toBeInstanceOf(SpotifyNotFoundError);
    expect(err.name).toBe('SpotifyNotFoundError');
    expect(err.status).toBe(404);
    expect(err.message).toContain('404');
    expect(err.message).toContain('missing');
  });
});

describe('SpotifyBadRequestError', () => {
  it('extends SpotifyApiError with status 400', () => {
    const req = makeRequest({ method: 'PUT' });
    const err = new SpotifyBadRequestError({ error: { message: 'bad input' } }, req);
    expect(err).toBeInstanceOf(SpotifyApiError);
    expect(err).toBeInstanceOf(SpotifyBadRequestError);
    expect(err.name).toBe('SpotifyBadRequestError');
    expect(err.status).toBe(400);
    expect(err.message).toContain('400');
    expect(err.message).toContain('bad input');
  });
});
