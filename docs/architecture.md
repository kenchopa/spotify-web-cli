# Architecture

**Status**: contracts landed (Task 3 — `design-architecture`).
**Snapshot**: `docs/api/` pinned 2026-04-17, 77 live endpoints across 13 groups.

This document pairs with `specs/spotify-web-api-cli.md` (full plan) and
`docs/api/README.md` (authoritative endpoint inventory). Everything here is a
contract every downstream builder implements against.

---

## 1. Layers

```
CLI (commander v12)            src/bin/spotify.ts, src/cli.ts
   │
   ▼
Command modules                src/commands/<group>.ts
   │   (arg parsing, --format routing, exit codes)
   ▼
Resource modules               src/resources/<group>.ts
   │   (typed 1:1 functions per endpoint; no singletons — takes injected HttpClient)
   ▼
HTTP client                    src/client/http.ts
   │   (fetch wrapper, 401→refresh, 429→Retry-After, 5xx backoff, typed errors)
   ▼
Auth module                    src/auth/*
       (PKCE loopback flow, client credentials, token store, auto-refresh)
```

### Module seams

| Layer       | Public surface                                                                                                    | Consumed by                      |
| ----------- | ----------------------------------------------------------------------------------------------------------------- | -------------------------------- |
| `auth`      | `login`, `logout`, `status`, `createUserTokenProvider`, `createAppTokenProvider`                                  | CLI, resource tests, HTTP client |
| `client`    | `createHttpClient`, `HttpClient`, `HttpRequest`, `TokenProvider`, typed errors, `paginate`, `collect`, `types.ts` | Resources, tests                 |
| `resources` | One function per documented endpoint. `(client, input) => Promise<output>`                                        | Commands, tests, library users   |
| `commands`  | `register<Group>Commands(program)` functions                                                                      | CLI assembly (`src/cli.ts`)      |
| `output`    | `render(data, format, options)` + formatters                                                                      | Commands                         |

**Dependency direction**: CLI → commands → resources → client. Resources
never import commands; client never imports resources. Auth sits parallel to
the client and is injected as a `TokenProvider`.

---

## 2. Request / response flow

1. Commander parses `argv`, validates flags, and calls the resource function
   with a strongly-typed `Input`.
2. Resource calls `client.<verb>(path, body, { query, pathParams, contentType })`.
3. HTTP client interpolates path params, serializes query, adds
   `Authorization: Bearer <token>` (unless `noAuth` is set).
4. On `401`: call `tokenProvider.refresh()` once and retry.
5. On `429`: sleep for `Retry-After` seconds (header) then retry (no attempt
   counter consumed).
6. On `5xx` / transport error: exponential backoff, max `maxRetries` (default 3).
7. On `2xx`: parse JSON (or return `null` for `204`) and hand back to the
   resource, which hands back to the command, which renders via the `--format`
   pipeline and exits `0`.

---

## 3. Error taxonomy

Every error class extends `Error` and is defined in `src/client/errors.ts`.
Commander exit-code mapping is enforced by the global error handler in
`src/cli.ts`.

| Error class              | Trigger                                | HTTP      | Exit code |
| ------------------------ | -------------------------------------- | --------- | --------- |
| `SpotifyAuthError`       | Missing/invalid token, OAuth failure   | 401 / 403 | `2`       |
| `SpotifyRateLimitError`  | Rate limit exhausted after Retry-After | `429`     | `3`       |
| `SpotifyNotFoundError`   | Resource not found                     | `404`     | `4`       |
| `SpotifyBadRequestError` | Validation / malformed input           | `400`     | `5`       |
| `SpotifyApiError`        | All other non-2xx (typically 5xx)      | 5xx       | `1`       |
| Any other `Error`        | Unknown / unexpected                   | —         | `1`       |

A successful command exits `0`.

---

## 4. Shared CLI flags

These flags are registered at the program level (`src/cli.ts`) and apply to
every sub-command. Individual commands declare their own command-local flags
(`--ids`, `--market`, etc.) on top.

| Flag                          | Default                       | Notes                                              |
| ----------------------------- | ----------------------------- | -------------------------------------------------- |
| `--format <json\|table\|csv>` | `table` (tty) / `json` (pipe) | Output formatter pick                              |
| `--limit <n>`                 | endpoint-specific             | Overrides command's limit where supported          |
| `--offset <n>`                | endpoint-specific             | Overrides command's offset where supported         |
| `--market <code>`             | unset                         | ISO 3166-1 alpha-2; also readable from env         |
| `--app-auth`                  | false                         | Use Client-Credentials token instead of user token |
| `--verbose`                   | false                         | Increase log level to `debug`                      |

---

## 5. Environment variables

| Variable                 | Purpose                          | Default                          |
| ------------------------ | -------------------------------- | -------------------------------- |
| `SPOTIFY_CLIENT_ID`      | Required — Spotify App client ID | —                                |
| `SPOTIFY_CLIENT_SECRET`  | Required only for `--app-auth`   | —                                |
| `SPOTIFY_REDIRECT_URI`   | PKCE loopback redirect           | `http://127.0.0.1:8888/callback` |
| `SPOTIFY_CLI_LOG_LEVEL`  | `error`, `warn`, `info`, `debug` | `info`                           |
| `SPOTIFY_CLI_CONFIG_DIR` | Override token store directory   | `~/.config/spotify-web-cli`      |

The first `spotify <anything>` call with no stored token prints a one-liner
`Run 'spotify auth login' first.` and exits `2`.

---

## 6. Token storage

- Path: `$SPOTIFY_CLI_CONFIG_DIR/tokens.json` (default `~/.config/spotify-web-cli/tokens.json`).
- Directory mode: `0700`.
- File mode: `0600`.
- Contents: single JSON object matching `StoredTokens` (`accessToken`,
  `refreshToken?`, `expiresAt`, `scope?`, `mode`).
- Write strategy: atomic (`tokens.json.tmp` → `rename`).
- Auto-refresh threshold: `expiresAt - now() < 60 s` triggers a refresh on the
  next `getAccessToken()` call. Refresh uses `POST /api/token` with
  `grant_type=refresh_token`; if Spotify returns a rotated `refresh_token`,
  the new one is persisted.

No tokens are ever written to logs, at any level. This is enforced by the
security review (`docs/security-review.md`).

---

## 7. Scope strategy

- Every resource function declares its required OAuth scopes in JSDoc
  alongside the `@see` doc link.
- Every commander sub-command embeds its required scope(s) in its
  `.description()` so `spotify <group> --help` surfaces them.
- `spotify auth login` defaults to the **union** of every scope used across
  the CLI surface. Users who want a narrow grant pass `--scopes <csv>`.
- The `--app-auth` flag (Client-Credentials flow) skips scopes entirely and
  restricts the call to endpoints that do not require a user token — the CLI
  refuses to run user-only commands under `--app-auth` and prints a hint.

---

## 8. Pagination

- Offset-based (`Paging<T>`): `src/client/pagination.ts` exports `paginate()`
  returning an `AsyncIterableIterator<T>`. Commands that expose `--all` (e.g.
  `spotify playlists items <id> --all`) iterate until exhausted.
- Cursor-based (`CursorPaging<T>`): recently-played, followed-artists. No
  generic helper — callers supply their own `after`/`before`.

---

## 9. Testing patterns

- **Resource tests**: mock an `HttpClient` (the interface is small — a plain
  object literal works). No global fetch mocking needed.
- **HTTP client tests**: inject a fake `fetch` via `HttpClientOptions.fetch`.
  Cover 401→refresh→200, 429+Retry-After, 5xx backoff, pagination across N
  pages.
- **Auth tests**: inject a fake loopback (`openBrowser` + custom `fetch`) so
  tests never touch the real Spotify OAuth server.
- **Command tests**: build a commander program, call
  `program.parseAsync(['node','spotify',...])`, and assert that the mocked
  resource was called with the expected input and that stdout matches the
  expected formatter output.

---

## 10. Design tradeoffs & open questions

### Tradeoffs

- **No singleton `HttpClient`**: every resource function takes `(client, input)`
  explicitly. Slightly more verbose at call sites, but makes mocking trivial
  and eliminates a whole class of module-load-order bugs.
- **Namespace re-exports** in `src/index.ts` (`export * as albums from …`).
  This keeps function names short (`albums.getAlbum`) without colliding
  across groups that share verbs like `getSeveral*`.
- **`Market` as a branded string**. The TypeScript compiler cannot validate
  ISO 3166-1 values at the type level, so branding gives us a documented
  seam for the CLI-side validator without forcing every caller into a
  massive string-union type.
- **`SimplifiedAlbumObject.available_markets` is optional** because Spotify
  omits it when the caller passes `market=...`. Same reasoning for
  `SimplifiedTrackObject.available_markets`.
- **`TrackObject.preview_url` typed as `string | null` (not removed)** even
  though it's deprecated — Spotify still emits the field, just always `null`
  for new tracks. Removing it would break JSON-passthrough consumers.
- **Categories group scaffolded even though it's not in the 77-row inventory**
  table. The group file `docs/api/categories.md` documents two endpoints that
  are still live but deprecation-flagged. We surface them as
  `spotify categories {list,get}` so the CLI parity check in validator step
  12 passes. If the lead decides to drop them, remove the file and the
  `registerCategoriesCommands` call in `src/cli.ts`.

### Open questions

1. **`playlists upload-cover` encoding**: docs say the body must be
   base64-encoded JPEG bytes with `Content-Type: image/jpeg`. The CLI will
   read the file and base64-encode it before POSTing. `builder-resources-c`
   owns the implementation — confirm whether Spotify wants raw base64 text in
   the body or a literal JPEG buffer. (Current docs are ambiguous; existing
   client libraries send base64 text.)
2. **Transfer-playback device array length**: the API accepts `device_ids[]`
   but only uses the first element. We type it as `readonly [string]` to
   surface the constraint at compile time. If Spotify ever supports multiple
   devices, widen to `readonly string[]`.
3. **`search.limit` range**: docs page shows `0-10, default 5` but the live
   schema accepts `0-50, default 20`. We type as `number` and let the CLI do
   a conservative `0-50` validation per Spotify's historical behaviour.
4. **`Users.getUsersTopItems` return union**: typed as
   `Paging<ArtistObject> | Paging<TrackObject>` — consumers need to narrow
   on `type`. Could be split into two overloads; deferred to
   `builder-resources-d` since the payload shape is identical.
5. **Categories deprecation**: lead to decide whether to ship the
   `categories` CLI group at all — see `docs/api/README.md` §B.
6. **Playlist "followers/contains" (`/v1/playlists/{id}/followers/contains`)**:
   marked deprecated in `users.md` and NOT in the 77-row inventory. Currently
   NOT scaffolded. Flag for re-inclusion if downstream needs it.
