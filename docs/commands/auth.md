# `spotify auth`

Manage Spotify user authentication. The CLI uses the Authorization Code + PKCE flow; tokens are persisted on disk under the OS config directory.

No command in this group hits the Spotify Web API resource endpoints — they drive the OAuth exchange and manage the local token store. They are therefore not counted in the 77-row coverage matrix.

Back to [command index](./README.md).

---

## `spotify auth login`

Complete the Authorization Code + PKCE flow and store the resulting tokens on disk.

The CLI starts a loopback HTTP listener on the redirect URI, opens the Spotify authorize page in the default browser, exchanges the returned code for a token pair, and writes them to the token file.

**Args**: none.

**Options**:

- `--scopes <csv>` — comma-separated OAuth scopes. When omitted, the CLI requests the union of every scope any sub-command needs (see `docs/api/auth.md` for the list).

**Required env / flags**:

- `SPOTIFY_CLIENT_ID` (or `--client-id`) — **required.**
- `SPOTIFY_REDIRECT_URI` (or `--redirect-uri`) — optional; defaults to `http://127.0.0.1:8888/callback`.

**API reference**: [Authorization Code with PKCE](../api/auth.md#flow-1--authorization-code-with-pkce)

**Example**:

```bash
export SPOTIFY_CLIENT_ID=xxxxxxxxxxxxxxxxxxxxxxxx
spotify auth login
```

Sample response on success:

```json
{ "ok": true, "scopes": ["user-read-private", "user-read-email", "…"] }
```

---

## `spotify auth logout`

Delete the persisted token record from disk.

**Args**: none.

**Options**: none.

**Required scope**: —.

**Example**:

```bash
spotify auth logout
```

Response: `{ "ok": true }`.

---

## `spotify auth status`

Report whether the CLI has a usable token and when it expires. Does not hit the Spotify API.

**Args**: none.

**Options**: none.

**Required scope**: —.

**Example**:

```bash
spotify auth status
```

Sample response:

```json
{
  "authenticated": true,
  "expires_at": "2026-04-17T17:23:00.000Z",
  "scopes": ["user-read-private", "user-read-email", "…"]
}
```

---

## `spotify auth whoami`

Print auth status and, when authenticated, the profile returned by `GET /v1/me`.

**Args**: none.

**Options**: none (uses the global `--format` / client flags).

**Required scopes**: `user-read-private`, `user-read-email` (only when authenticated).

**API endpoint**: [`GET /v1/me`](../api/users.md#get-current-users-profile)

**Example**:

```bash
spotify auth whoami
```
