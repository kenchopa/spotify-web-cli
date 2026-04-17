# Security Review — Auth + HTTP Client

**Date**: 2026-04-17
**Auditor**: sec-reviewer (Task 14)
**Scope**: `src/auth/{pkce,loopback-server,oauth,client-credentials,token-store,index}.ts`, `src/client/{http,errors}.ts`
**Mode**: Read-only

## Executive summary

The authentication stack is solid: PKCE primitives use `node:crypto.randomBytes` and `subtle.digest('SHA-256', …)` correctly, the token file is written atomically with `0o600` mode inside a `0o700` directory, the loopback server binds to `127.0.0.1` only with single-shot finish guarding, refresh-token rotation is preserved, and no call site logs tokens or secrets. No critical or high findings block validation. Three low-severity and two informational findings are recorded for hardening follow-up.

## Findings table

| Severity | ID | Title | File:line | Recommendation |
|---|---|---|---|---|
| LOW | SR-01 | State comparison is not constant-time | `src/auth/loopback-server.ts:102` | Use `crypto.timingSafeEqual` on equal-length buffers |
| LOW | SR-02 | PKCE verifier default gives exactly 43 effective bytes of entropy, but slicing reduces tail bits | `src/auth/pkce.ts:38-40` | Optional — document the effective bit-strength; current default (64 chars) is well above RFC floor |
| LOW | SR-03 | `SpotifyApiError.request` retains the raw `HttpRequest` including any `body` | `src/client/errors.ts:94` | Document that consumers must not `util.inspect`/`JSON.stringify` the error without redaction; consider a custom `toJSON()` that strips `request.body` |
| INFO | SR-04 | `SpotifyAuthError.body` holds the raw parsed token-endpoint response on failure | `src/auth/oauth.ts:136`, `src/auth/client-credentials.ts:108` | Acceptable: Spotify only returns `error`/`error_description` here, but flag for logging hygiene when the error is dumped |
| INFO | SR-05 | No explicit `Cache-Control`/`Pragma: no-cache` on loopback callback response | `src/auth/loopback-server.ts:118-120` | Low-risk, one-shot server; consider setting `Cache-Control: no-store` to prevent browser-cached code reuse |

No CRITICAL or HIGH findings. Verdict: **APPROVED** (with low/info hardening suggestions).

---

## Findings detail

### SR-01 — State comparison is not constant-time (LOW)

**Description.** The OAuth `state` parameter returned by Spotify is compared against the expected state with strict equality (`!==`). A non-constant-time compare leaks byte-wise timing, which is theoretically exploitable to guess a state one character at a time. The risk is extremely low on a local loopback server (attacker would need to time responses across the loopback interface in the short callback window), but RFC 6819 §5.3.5 recommends constant-time comparison and we have `node:crypto.timingSafeEqual` available.

**Evidence.** `src/auth/loopback-server.ts:102-108`

```ts
if (state !== expectedState) {
  res.statusCode = 400;
  res.setHeader('content-type', 'text/plain; charset=utf-8');
  res.end('state mismatch');
  finish(new SpotifyAuthError('state mismatch'));
  return;
}
```

**Recommendation.** Use a constant-time compare. Keep the length precheck first so `timingSafeEqual` never throws on length mismatch.

**Suggested fix (pseudo-patch).**

```ts
import { timingSafeEqual } from 'node:crypto';

function statesEqual(a: string, b: string): boolean {
  const ab = Buffer.from(a, 'utf8');
  const bb = Buffer.from(b, 'utf8');
  if (ab.length !== bb.length) return false;
  return timingSafeEqual(ab, bb);
}

// then:
if (!statesEqual(state ?? '', expectedState)) { … }
```

---

### SR-02 — PKCE verifier slice removes a few tail bits (LOW / info)

**Description.** `generateCodeVerifier(length)` allocates `Math.ceil((length*6)/8) + 4` random bytes, base64url-encodes them, then slices to `length` characters. The slice is correct and always produces `length` base64url chars, but note that only the first `length * 6` bits of the underlying entropy survive. With the default `length = 64` that is 384 bits — well above RFC 7636's 256-bit floor — so this is not a real weakness, just worth recording.

**Evidence.** `src/auth/pkce.ts:29-41`

**Recommendation.** None required. Optionally document the effective bit-strength in the JSDoc of `generateCodeVerifier` ("64 chars ≈ 384 bits of entropy"). Do NOT reduce the default.

---

### SR-03 — Error objects retain the originating request body (LOW)

**Description.** `SpotifyApiError` stores the full `HttpRequest` on `err.request`. The request body can contain sensitive material (e.g., form payloads with `refresh_token` or `code_verifier` if a caller ever routes token-endpoint calls through the HTTP client with `noAuth: true`). Today the auth module does NOT use the HTTP client for `/api/token` (it calls `fetch` directly and raises `SpotifyAuthError` — see `src/auth/oauth.ts:199` and `src/auth/client-credentials.ts:81`), so the concrete risk is zero. However, the class is a public export and future callers could end up stringifying errors with the body attached.

**Evidence.** `src/client/errors.ts:79-96`

```ts
export class SpotifyApiError extends Error {
  readonly status: number;
  readonly body: unknown;
  readonly request: HttpRequest;
  // …
  this.request = request;
}
```

**Recommendation.** Add a `toJSON()` that drops `request.body` (and any smuggled `headers`) from serialization. Keep the property accessible for programmatic use, but make the default dump safe.

**Suggested fix (pseudo-patch).**

```ts
toJSON(): object {
  const { method, path, pathParams, query, contentType, noAuth } = this.request;
  return {
    name: this.name,
    message: this.message,
    status: this.status,
    body: this.body,
    request: { method, path, pathParams, query, contentType, noAuth },
  };
}
```

---

### SR-04 — Raw token-endpoint JSON retained on `SpotifyAuthError.body` (INFO)

**Description.** On non-2xx responses from `/api/token`, both `oauth.ts:postToken` and `client-credentials.ts:fetchToken` attach the parsed JSON body to the thrown `SpotifyAuthError`. Spotify's error shape is `{ error, error_description }`, which is safe to surface. Noted so that any future debug dumper redacts or whitelists fields before logging.

**Evidence.** `src/auth/oauth.ts:126-137`, `src/auth/client-credentials.ts:98-109`

**Recommendation.** Document that `SpotifyAuthError.body` is for programmatic use only; log `err.message` (which is already safe) in user-facing paths. No code change required.

---

### SR-05 — Loopback callback HTML lacks `Cache-Control: no-store` (INFO)

**Description.** The success response sent to the user's browser is HTML without cache-control headers. A misbehaving browser could theoretically cache the URL (including `code` and `state`), though modern browsers do not cache query-string GETs by default. The code is single-use on Spotify's side and expires quickly, so impact is very low.

**Evidence.** `src/auth/loopback-server.ts:118-120`

**Recommendation.** Add `Cache-Control: no-store` and optionally `Referrer-Policy: no-referrer` to the callback response.

**Suggested fix.**

```ts
res.setHeader('Cache-Control', 'no-store');
res.setHeader('Referrer-Policy', 'no-referrer');
```

---

## Passed checks

- **Token file permissions.** `save()` opens the tempfile with mode `0o600`, re-chmods after write, then `rename(2)`s atomically into place. The parent directory is created with `0o700` and re-chmodded on each save, defeating permissive umasks. Tests assert `stat.mode & 0o777 === 0o600` and `=== 0o700` (`src/auth/token-store.test.ts:165-184`). (`src/auth/token-store.ts:28-85`)
- **No token / secret leakage in logs.** `rg -n 'console\.|logger|debug\(|log\('` across `src/` yields only a single match inside a *test* assertion that verifies the absence of the client secret on console output. No production source file invokes any logger on the auth or HTTP paths. Tokens/secrets never appear in any `console.*` or `logger.*` call.
- **PKCE verifier format.** Base64url (no padding) enforced by `toBase64Url` (`src/auth/pkce.ts:18-21`); length validated to 43–128 (`pkce.ts:30-34`); sourced from `randomBytes`.
- **PKCE challenge S256.** Uses `subtle.digest('SHA-256', Buffer.from(verifier, 'ascii'))` then base64url with no padding. Authorize URL sets `code_challenge_method=S256` (`src/auth/oauth.ts:92`).
- **State entropy.** `generateState()` defaults to 16 random bytes = 128 bits, meeting the RFC 6749 §10.12 floor. Sent in authorize URL (`oauth.ts:94`) and validated on callback (`loopback-server.ts:102`). Mismatch rejects with `SpotifyAuthError('state mismatch')`.
- **Redirect URI handling.** No wildcard/trailing-slash tolerance. Authorize URL and `/api/token` both use the exact same `redirectUri` string (`oauth.ts:91` and `oauth.ts:195`), and the loopback only listens at `/callback` (exact match at `loopback-server.ts:84`). Default `http://127.0.0.1:8888/callback` matches the Spotify-registered URI.
- **Refresh-token rotation.** `refreshToken: response.refresh_token ?? current.refreshToken` preserves the old token when Spotify omits a new one, and replaces when included (`src/auth/oauth.ts:285`). Covered by tests `oauth.test.ts:424` (preserve) and `oauth.test.ts:459` (rotate).
- **Loopback server hygiene.** Binds `'127.0.0.1'` literal (never `0.0.0.0` or `localhost`), `settled` flag prevents double-finish, `cleanup()` closes the server and clears the timeout, `EADDRINUSE` surfaces a helpful `SpotifyAuthError`, subsequent requests after settle get `410 gone`. (`src/auth/loopback-server.ts:68-167`)
- **HTTP client Bearer injection.** `Authorization: Bearer <token>` only when `!req.noAuth && accessToken !== undefined` (`src/client/http.ts:330-332`). `noAuth` flows skip both `getAccessToken()` and the header.
- **Error message sanitization.** `formatApiMessage` composes the message from `method`, `path`, `status`, and a whitelisted body message (`error.message` / `error: description` / top-level `message`). It never reads request headers. Dedicated test at `src/client/errors.test.ts:42-60` confirms a smuggled `Authorization: Bearer …` header is not surfaced in `err.message` or `err.toString()`.
- **Basic auth for client-credentials.** Correct `Basic base64(clientId:clientSecret)` (`src/auth/client-credentials.ts:71`). Catch block deliberately avoids echoing the header or secret (`client-credentials.ts:90-96`). Dedicated tests at `client-credentials.test.ts:229-297` assert the secret never appears in thrown errors or in `console.{log,warn,error}` output.
- **Malformed JSON safety.** `readResponseBody` in the HTTP client falls back to the raw text when `JSON.parse` fails (`src/client/http.ts:242-247`), so a non-JSON error response does not crash the client. Token endpoints use `response.json().catch(() => null)` plus `isTokenEndpointResponse` validation before trusting fields (`oauth.ts:126-143`).
- **Single-shot callback.** `settled` guard rejects a second valid callback with a `410 gone` text response and takes no further action (`loopback-server.ts:72-76`, `132-135`).
- **Atomic write.** `tokens.json.tmp` → `chmod` → `rename` pattern used unconditionally (`token-store.ts:73-85`).

## Open questions

- Should `SpotifyAuthError` gain a `toJSON()` to strip `body` by default for ergonomic logging in CLI global error handlers? (Covered by SR-04; product call.)
- Is `timingSafeEqual` worth the extra code for loopback `state` comparison given the attacker model is effectively limited to a local process on the user's machine? (Covered by SR-01; defensive hardening vs. simplicity.)
- Should the CLI ever log `err.request` or `err.body` at `--verbose`? If so, SR-03's `toJSON()` recommendation becomes load-bearing.
