# Spotify Web API — Authorization

Snapshot date: **2026-04-17**
Sources:
- https://developer.spotify.com/documentation/web-api/concepts/authorization
- https://developer.spotify.com/documentation/web-api/tutorials/code-pkce-flow
- https://developer.spotify.com/documentation/web-api/tutorials/client-credentials-flow
- https://developer.spotify.com/documentation/web-api/concepts/scopes

The CLI uses two OAuth 2.0 flows:

1. **Authorization Code with PKCE** — for the `spotify auth login` user flow (desktop CLI, no client secret).
2. **Client Credentials** — for `spotify auth login --app-only` to access public catalog endpoints without a user.

---

## Endpoints

| Purpose | Method | URL |
|---------|--------|-----|
| Authorize (redirect target) | `GET` | `https://accounts.spotify.com/authorize` |
| Token exchange / refresh | `POST` | `https://accounts.spotify.com/api/token` |

There is no distinct refresh URL — refresh uses the same `/api/token` endpoint with `grant_type=refresh_token`.

All `POST` requests to `/api/token` use `Content-Type: application/x-www-form-urlencoded`.

---

## Flow 1 — Authorization Code with PKCE

### Step 1 — Build authorize URL

Generate a code verifier (43–128 chars, `[A-Z] / [a-z] / [0-9] / - . _ ~`) and a state (random, ≥ 16 bytes), then compute:

```
code_challenge = BASE64URL( SHA256( code_verifier ) )
```

Redirect the user to:

```
https://accounts.spotify.com/authorize
  ?client_id=<CLIENT_ID>
  &response_type=code
  &redirect_uri=http://127.0.0.1:8888/callback
  &state=<STATE>
  &scope=<SPACE_SEPARATED_SCOPES>
  &code_challenge_method=S256
  &code_challenge=<CODE_CHALLENGE>
```

| Parameter | Required | Notes |
|-----------|----------|-------|
| `client_id` | yes | From the Spotify developer dashboard |
| `response_type` | yes | Must be `code` |
| `redirect_uri` | yes | Must match the URI registered on the app exactly (case-sensitive) |
| `state` | yes (per RFC 6749) | Opaque CSRF token; compared on callback |
| `scope` | optional | Space-separated; omit for public-only read access |
| `code_challenge_method` | yes | Must be `S256` |
| `code_challenge` | yes | `BASE64URL(SHA256(code_verifier))` with no padding |

### Step 2 — Exchange code for tokens

`POST https://accounts.spotify.com/api/token` with body:

| Parameter | Required | Notes |
|-----------|----------|-------|
| `grant_type` | yes | `authorization_code` |
| `code` | yes | From the callback query string |
| `redirect_uri` | yes | Must match the URI used in Step 1 |
| `client_id` | yes | Same as Step 1 |
| `code_verifier` | yes | The raw verifier generated in Step 1 |

Response (JSON):

```
{
  "access_token":  "BQDi...",
  "token_type":    "Bearer",
  "scope":         "user-read-email user-read-private ...",
  "expires_in":    3600,
  "refresh_token": "AQC..."
}
```

### Step 3 — Refresh the access token

`POST https://accounts.spotify.com/api/token` with body:

| Parameter | Required | Notes |
|-----------|----------|-------|
| `grant_type` | yes | `refresh_token` |
| `refresh_token` | yes | From the previous response |
| `client_id` | yes | Same app as the original grant |

Refresh response (JSON):

```
{
  "access_token":  "BQDi...",
  "token_type":    "Bearer",
  "scope":         "...",
  "expires_in":    3600,
  "refresh_token": "AQC..."   // may be rotated
}
```

**Refresh token rotation**: Spotify may (and in practice does) return a new `refresh_token` on refresh. The CLI MUST overwrite the stored refresh token with the returned value when present; if absent, keep the existing one. Never assume the refresh token is immutable.

### Redirect URI guidance

- Register `http://127.0.0.1:8888/callback` (loopback, per RFC 8252) on the app.
- Do **not** use `localhost` — use the literal IP `127.0.0.1`.
- If port `8888` is in use, the CLI should fall back to an ephemeral loopback port and surface a clear error instructing the user to register the new port.
- `http://` (not `https://`) is accepted only for the `127.0.0.1` / `::1` loopback interfaces.

### State parameter requirements

- Generate a cryptographically random value per authorization attempt (recommended ≥ 16 bytes, base64url-encoded).
- Store it alongside the pending auth session (memory-only — do not persist).
- On callback, compare the returned `state` byte-for-byte; reject and abort if mismatched.

---

## Flow 2 — Client Credentials

For app-only access to public catalog endpoints (no user context, no user scopes, no refresh token).

`POST https://accounts.spotify.com/api/token`

Headers:

```
Authorization: Basic BASE64( client_id + ":" + client_secret )
Content-Type:  application/x-www-form-urlencoded
```

Body:

```
grant_type=client_credentials
```

Response (JSON):

```
{
  "access_token": "BQDi...",
  "token_type":   "Bearer",
  "expires_in":   3600
}
```

No `refresh_token` is issued. When the token expires, request a new one the same way.

---

## OAuth Scopes

Full list, scraped from https://developer.spotify.com/documentation/web-api/concepts/scopes.

### Images

| Scope | Description |
|-------|-------------|
| `ugc-image-upload` | Write access to user-provided images. |

### Spotify Connect

| Scope | Description |
|-------|-------------|
| `user-read-playback-state` | Read access to a user's player state. |
| `user-modify-playback-state` | Write access to a user's playback state. |
| `user-read-currently-playing` | Read access to a user's currently playing content. |

### Playback

| Scope | Description |
|-------|-------------|
| `app-remote-control` | Remote control playback of Spotify. Currently available to Spotify iOS and Android SDKs only. |
| `streaming` | Control playback of a Spotify track. Currently available to the Web Playback SDK only. |

### Playlists

| Scope | Description |
|-------|-------------|
| `playlist-read-private` | Read access to user's private playlists. |
| `playlist-read-collaborative` | Include collaborative playlists when requesting a user's playlists. |
| `playlist-modify-private` | Write access to a user's private playlists. |
| `playlist-modify-public` | Write access to a user's public playlists. |

### Follow

| Scope | Description |
|-------|-------------|
| `user-follow-modify` | Write/delete access to the list of artists and other users that the user follows. |
| `user-follow-read` | Read access to the list of artists and other users that the user follows. |

### Listening History

| Scope | Description |
|-------|-------------|
| `user-read-playback-position` | Read access to a user's playback position in a content. |
| `user-top-read` | Read access to a user's top artists and tracks. |
| `user-read-recently-played` | Read access to a user's recently played tracks. |

### Library

| Scope | Description |
|-------|-------------|
| `user-library-modify` | Write/delete access to a user's "Your Music" library. |
| `user-library-read` | Read access to a user's library. |

### Users

| Scope | Description |
|-------|-------------|
| `user-read-email` | Read access to user's email address. |
| `user-read-private` | Read access to user's subscription details (type of user account). |
| `user-personalized` | Get personalized content for the user. |

### Open Access (partner-only, not used by this CLI)

| Scope | Description |
|-------|-------------|
| `user-soa-link` | Link a partner user account to a Spotify user account. |
| `user-soa-unlink` | Unlink a partner user account from a Spotify account. |
| `soa-manage-entitlements` | Modify entitlements for linked users. |
| `soa-manage-partner` | Update partner information. |
| `soa-create-partner` | Create new partners (platform partners only). |

---

## Recommended CLI default scope set

Default scopes requested by `spotify auth login` (covers the full CLI surface documented in the other `docs/api/*.md` files):

```
ugc-image-upload
user-read-playback-state
user-modify-playback-state
user-read-currently-playing
playlist-read-private
playlist-read-collaborative
playlist-modify-private
playlist-modify-public
user-follow-modify
user-follow-read
user-read-playback-position
user-top-read
user-read-recently-played
user-library-modify
user-library-read
user-read-email
user-read-private
```

`app-remote-control` and `streaming` are intentionally excluded — they are SDK-only scopes.
