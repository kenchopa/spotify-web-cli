# `spotify` CLI — command reference

A 1:1 command-line wrapper around the Spotify Web API. Every non-deprecated endpoint in [`docs/api/`](../api/README.md) has exactly one `spotify <group> <sub-command>`.

Snapshot date: **2026-04-17**.

## Install

This package is not yet published to npm. Build from a checkout and link it on your PATH:

```sh
git clone <repo>
cd spotify-web-cli
nvm use        # picks Node 24 from .nvmrc
npm install
npm run build
npm link
```

Requires **Node.js 24+** (pinned via `.nvmrc` / `.node-version`).

> A package named `spotify-web-cli` already exists on the public npm registry under different ownership — it is **not** this project. If this CLI is ever published, it will be under a different name.

## Setup

1. Register a Spotify Developer App at <https://developer.spotify.com/dashboard>. Note the **Client ID** and register a redirect URI of `http://127.0.0.1:8888/callback` (loopback, per RFC 8252).
2. Export the minimum env (and optionally a client secret for `--app-auth`):

   ```sh
   export SPOTIFY_CLIENT_ID=xxxxxxxxxxxxxxxxxxxxxxxx
   # optional — only needed with --app-auth
   export SPOTIFY_CLIENT_SECRET=yyyyyyyyyyyyyyyyyyyyyy
   # optional — defaults to http://127.0.0.1:8888/callback
   export SPOTIFY_REDIRECT_URI=http://127.0.0.1:8888/callback
   ```

3. Run the one-time PKCE login. It opens your browser.

   ```sh
   spotify auth login
   ```

4. Verify with:

   ```sh
   spotify auth whoami
   ```

## Global flags

Defined on the root `spotify` command and inherited by every sub-command:

- `--format <format>` — output format. One of `json` (default), `table`, `csv`.
- `--limit <n>` — items per page for list endpoints.
- `--offset <n>` — page offset for list endpoints.
- `--market <code>` — ISO 3166-1 alpha-2 market code. Individual sub-commands may also expose `--market` locally.
- `--app-auth` — use Client Credentials (app-only) instead of the stored user token. Public endpoints only.
- `--client-id <id>` — Spotify client ID. Defaults to `$SPOTIFY_CLIENT_ID`.
- `--client-secret <secret>` — only used with `--app-auth`. Defaults to `$SPOTIFY_CLIENT_SECRET`.
- `--redirect-uri <uri>` — OAuth redirect URI. Defaults to `$SPOTIFY_REDIRECT_URI` or `http://127.0.0.1:8888/callback`.
- `--verbose` — set `SPOTIFY_CLI_LOG_LEVEL=debug` for the current invocation.
- `-v, --version` — print the CLI version and exit.

Sub-commands that extend or narrow global flags (for example `spotify search query --type`, `spotify player play --context-uri`, `spotify playlists items --fields`) document them in their own section under the matching group markdown.

## Environment variables

| Name                    | Default                          | Purpose                                                                                      |
| ----------------------- | -------------------------------- | -------------------------------------------------------------------------------------------- |
| `SPOTIFY_CLIENT_ID`     | —                                | App client ID (required for every command that calls the API).                               |
| `SPOTIFY_CLIENT_SECRET` | —                                | App client secret. Only used with `--app-auth`.                                              |
| `SPOTIFY_REDIRECT_URI`  | `http://127.0.0.1:8888/callback` | Redirect URI used by `spotify auth login`. Must match the URI registered on the app exactly. |
| `SPOTIFY_CLI_LOG_LEVEL` | `info`                           | `info`, `debug`, `warn`, or `error`. `--verbose` forces `debug`.                             |

## Exit codes

| Code | Meaning                                                                                                                                    |
| ---- | ------------------------------------------------------------------------------------------------------------------------------------------ |
| `0`  | Success.                                                                                                                                   |
| `1`  | Generic / unknown error.                                                                                                                   |
| `2`  | Authentication error (missing token, invalid scope, PKCE failure). `spotify auth login` also exits `2` when the user is not authenticated. |
| `3`  | Rate-limited (HTTP 429). Re-run after the `Retry-After` window.                                                                            |
| `4`  | Not found (HTTP 404).                                                                                                                      |
| `5`  | Bad request (HTTP 400, including validation errors).                                                                                       |

## Command groups

| Group                | File                             | Purpose                                                                   |
| -------------------- | -------------------------------- | ------------------------------------------------------------------------- |
| `spotify auth`       | [auth.md](./auth.md)             | OAuth login, logout, status, whoami.                                      |
| `spotify albums`     | [albums.md](./albums.md)         | Album catalog + saved library + new releases.                             |
| `spotify artists`    | [artists.md](./artists.md)       | Artist catalog, discographies, top tracks.                                |
| `spotify audiobooks` | [audiobooks.md](./audiobooks.md) | Audiobook catalog, chapters, saved library.                               |
| `spotify categories` | [categories.md](./categories.md) | Browse categories (deprecated upstream; excluded from the 77-row matrix). |
| `spotify chapters`   | [chapters.md](./chapters.md)     | Stand-alone audiobook chapter lookups.                                    |
| `spotify episodes`   | [episodes.md](./episodes.md)     | Podcast episode catalog + saved library.                                  |
| `spotify markets`    | [markets.md](./markets.md)       | Available market listing.                                                 |
| `spotify player`     | [player.md](./player.md)         | Playback state + controls (Premium required for writes).                  |
| `spotify playlists`  | [playlists.md](./playlists.md)   | Playlist read / modify / create / covers.                                 |
| `spotify search`     | [search.md](./search.md)         | Catalog search.                                                           |
| `spotify shows`      | [shows.md](./shows.md)           | Podcast show catalog + saved library.                                     |
| `spotify tracks`     | [tracks.md](./tracks.md)         | Track catalog + saved library (Liked Songs).                              |
| `spotify users`      | [users.md](./users.md)           | User profiles, top items, follow relationships.                           |

## Manual smoke test — `spotify auth login` end-to-end

The auth flow cannot be automated in CI (it requires a human browser grant). Follow these steps on a local machine after every auth-layer change:

1. Pick a clean shell and export `SPOTIFY_CLIENT_ID` for an app that has `http://127.0.0.1:8888/callback` registered.
2. Run `spotify auth logout` to clear any existing token. Expect `{ "ok": true }`.
3. Run `spotify auth status`. Expect `{ "authenticated": false, … }`.
4. Run `spotify auth login`.
   - The browser should open on `https://accounts.spotify.com/authorize?...`.
   - Approve the grant for the expected scopes.
   - The browser should redirect to `http://127.0.0.1:8888/callback?code=...&state=...` and show a "You can close this tab" style confirmation.
   - The terminal should print `{ "ok": true, "scopes": [...] }`.
5. Run `spotify auth status`. Expect `authenticated: true` with a future `expires_at`.
6. Run `spotify auth whoami`. Expect the profile JSON from `/v1/me` merged with the status response.
7. Pick one resource command that requires a user token, e.g. `spotify users me`. Expect a 200-level response.
8. Wait >60 minutes (or revoke the access token via the Spotify dashboard) and run `spotify users me` again. The CLI should refresh silently and return the profile — verifies refresh-token rotation.
9. Run `spotify auth logout` again and re-run any non-`auth` command. Expected output on stderr: `Run 'spotify auth login' first.` with exit code `2`.

Keep this checklist in sync with `docs/api/auth.md` — re-snapshot the auth doc if Spotify changes the flow.

## Coverage matrix (77 endpoints × CLI commands)

Every row in [`docs/api/README.md`](../api/README.md) § "Full inventory" appears below. The `spotify auth` group (local token store / OAuth flow) and `spotify categories` (deprecated upstream) are intentionally excluded from the 77-row matrix; they are documented in [`auth.md`](./auth.md) and [`categories.md`](./categories.md).

A row is `✓✓✓` when:

- **implemented** — the resource function is defined in `src/resources/<group>.ts` (no `throw new Error('not implemented')`).
- **tested** — the function name is referenced in the matching `src/resources/<group>.test.ts`.
- **documented** — the CLI sub-command has a dedicated section in [`docs/commands/<group>.md`](./).

Verified 2026-04-17.

| api_method | api_path                              | cli_command                         | implemented | tested | documented |
| ---------- | ------------------------------------- | ----------------------------------- | ----------- | ------ | ---------- |
| GET        | /v1/albums/{id}                       | `spotify albums get`                | ✓           | ✓      | ✓          |
| GET        | /v1/albums                            | `spotify albums get-several`        | ✓           | ✓      | ✓          |
| GET        | /v1/albums/{id}/tracks                | `spotify albums tracks`             | ✓           | ✓      | ✓          |
| GET        | /v1/me/albums                         | `spotify albums saved`              | ✓           | ✓      | ✓          |
| PUT        | /v1/me/albums                         | `spotify albums save`               | ✓           | ✓      | ✓          |
| DELETE     | /v1/me/albums                         | `spotify albums unsave`             | ✓           | ✓      | ✓          |
| GET        | /v1/me/albums/contains                | `spotify albums saved-contains`     | ✓           | ✓      | ✓          |
| GET        | /v1/browse/new-releases               | `spotify albums new-releases`       | ✓           | ✓      | ✓          |
| GET        | /v1/artists/{id}                      | `spotify artists get`               | ✓           | ✓      | ✓          |
| GET        | /v1/artists                           | `spotify artists get-several`       | ✓           | ✓      | ✓          |
| GET        | /v1/artists/{id}/albums               | `spotify artists albums`            | ✓           | ✓      | ✓          |
| GET        | /v1/artists/{id}/top-tracks           | `spotify artists top-tracks`        | ✓           | ✓      | ✓          |
| GET        | /v1/audiobooks/{id}                   | `spotify audiobooks get`            | ✓           | ✓      | ✓          |
| GET        | /v1/audiobooks                        | `spotify audiobooks get-several`    | ✓           | ✓      | ✓          |
| GET        | /v1/audiobooks/{id}/chapters          | `spotify audiobooks chapters`       | ✓           | ✓      | ✓          |
| GET        | /v1/me/audiobooks                     | `spotify audiobooks saved`          | ✓           | ✓      | ✓          |
| PUT        | /v1/me/audiobooks                     | `spotify audiobooks save`           | ✓           | ✓      | ✓          |
| DELETE     | /v1/me/audiobooks                     | `spotify audiobooks unsave`         | ✓           | ✓      | ✓          |
| GET        | /v1/me/audiobooks/contains            | `spotify audiobooks saved-contains` | ✓           | ✓      | ✓          |
| GET        | /v1/chapters/{id}                     | `spotify chapters get`              | ✓           | ✓      | ✓          |
| GET        | /v1/chapters                          | `spotify chapters get-several`      | ✓           | ✓      | ✓          |
| GET        | /v1/episodes/{id}                     | `spotify episodes get`              | ✓           | ✓      | ✓          |
| GET        | /v1/episodes                          | `spotify episodes get-several`      | ✓           | ✓      | ✓          |
| GET        | /v1/me/episodes                       | `spotify episodes saved`            | ✓           | ✓      | ✓          |
| PUT        | /v1/me/episodes                       | `spotify episodes save`             | ✓           | ✓      | ✓          |
| DELETE     | /v1/me/episodes                       | `spotify episodes unsave`           | ✓           | ✓      | ✓          |
| GET        | /v1/me/episodes/contains              | `spotify episodes saved-contains`   | ✓           | ✓      | ✓          |
| GET        | /v1/markets                           | `spotify markets list`              | ✓           | ✓      | ✓          |
| GET        | /v1/me/player                         | `spotify player state`              | ✓           | ✓      | ✓          |
| PUT        | /v1/me/player                         | `spotify player transfer`           | ✓           | ✓      | ✓          |
| GET        | /v1/me/player/devices                 | `spotify player devices`            | ✓           | ✓      | ✓          |
| GET        | /v1/me/player/currently-playing       | `spotify player now-playing`        | ✓           | ✓      | ✓          |
| PUT        | /v1/me/player/play                    | `spotify player play`               | ✓           | ✓      | ✓          |
| PUT        | /v1/me/player/pause                   | `spotify player pause`              | ✓           | ✓      | ✓          |
| POST       | /v1/me/player/next                    | `spotify player next`               | ✓           | ✓      | ✓          |
| POST       | /v1/me/player/previous                | `spotify player previous`           | ✓           | ✓      | ✓          |
| PUT        | /v1/me/player/seek                    | `spotify player seek`               | ✓           | ✓      | ✓          |
| PUT        | /v1/me/player/repeat                  | `spotify player repeat`             | ✓           | ✓      | ✓          |
| PUT        | /v1/me/player/volume                  | `spotify player volume`             | ✓           | ✓      | ✓          |
| PUT        | /v1/me/player/shuffle                 | `spotify player shuffle`            | ✓           | ✓      | ✓          |
| GET        | /v1/me/player/recently-played         | `spotify player recently-played`    | ✓           | ✓      | ✓          |
| GET        | /v1/me/player/queue                   | `spotify player queue`              | ✓           | ✓      | ✓          |
| POST       | /v1/me/player/queue                   | `spotify player queue-add`          | ✓           | ✓      | ✓          |
| GET        | /v1/playlists/{playlist_id}           | `spotify playlists get`             | ✓           | ✓      | ✓          |
| PUT        | /v1/playlists/{playlist_id}           | `spotify playlists update`          | ✓           | ✓      | ✓          |
| GET        | /v1/playlists/{playlist_id}/tracks    | `spotify playlists items`           | ✓           | ✓      | ✓          |
| PUT        | /v1/playlists/{playlist_id}/tracks    | `spotify playlists replace-items`   | ✓           | ✓      | ✓          |
| POST       | /v1/playlists/{playlist_id}/tracks    | `spotify playlists add-items`       | ✓           | ✓      | ✓          |
| DELETE     | /v1/playlists/{playlist_id}/tracks    | `spotify playlists remove-items`    | ✓           | ✓      | ✓          |
| GET        | /v1/me/playlists                      | `spotify playlists mine`            | ✓           | ✓      | ✓          |
| GET        | /v1/users/{user_id}/playlists         | `spotify playlists by-user`         | ✓           | ✓      | ✓          |
| POST       | /v1/users/{user_id}/playlists         | `spotify playlists create`          | ✓           | ✓      | ✓          |
| GET        | /v1/playlists/{playlist_id}/images    | `spotify playlists cover`           | ✓           | ✓      | ✓          |
| PUT        | /v1/playlists/{playlist_id}/images    | `spotify playlists upload-cover`    | ✓           | ✓      | ✓          |
| GET        | /v1/search                            | `spotify search query`              | ✓           | ✓      | ✓          |
| GET        | /v1/shows/{id}                        | `spotify shows get`                 | ✓           | ✓      | ✓          |
| GET        | /v1/shows                             | `spotify shows get-several`         | ✓           | ✓      | ✓          |
| GET        | /v1/shows/{id}/episodes               | `spotify shows episodes`            | ✓           | ✓      | ✓          |
| GET        | /v1/me/shows                          | `spotify shows saved`               | ✓           | ✓      | ✓          |
| PUT        | /v1/me/shows                          | `spotify shows save`                | ✓           | ✓      | ✓          |
| DELETE     | /v1/me/shows                          | `spotify shows unsave`              | ✓           | ✓      | ✓          |
| GET        | /v1/me/shows/contains                 | `spotify shows saved-contains`      | ✓           | ✓      | ✓          |
| GET        | /v1/tracks/{id}                       | `spotify tracks get`                | ✓           | ✓      | ✓          |
| GET        | /v1/tracks                            | `spotify tracks get-several`        | ✓           | ✓      | ✓          |
| GET        | /v1/me/tracks                         | `spotify tracks saved`              | ✓           | ✓      | ✓          |
| PUT        | /v1/me/tracks                         | `spotify tracks save`               | ✓           | ✓      | ✓          |
| DELETE     | /v1/me/tracks                         | `spotify tracks unsave`             | ✓           | ✓      | ✓          |
| GET        | /v1/me/tracks/contains                | `spotify tracks saved-contains`     | ✓           | ✓      | ✓          |
| GET        | /v1/me                                | `spotify users me`                  | ✓           | ✓      | ✓          |
| GET        | /v1/me/top/{type}                     | `spotify users top`                 | ✓           | ✓      | ✓          |
| GET        | /v1/users/{user_id}                   | `spotify users get`                 | ✓           | ✓      | ✓          |
| PUT        | /v1/playlists/{playlist_id}/followers | `spotify users follow-playlist`     | ✓           | ✓      | ✓          |
| DELETE     | /v1/playlists/{playlist_id}/followers | `spotify users unfollow-playlist`   | ✓           | ✓      | ✓          |
| GET        | /v1/me/following                      | `spotify users following`           | ✓           | ✓      | ✓          |
| PUT        | /v1/me/following                      | `spotify users follow`              | ✓           | ✓      | ✓          |
| DELETE     | /v1/me/following                      | `spotify users unfollow`            | ✓           | ✓      | ✓          |
| GET        | /v1/me/following/contains             | `spotify users following-contains`  | ✓           | ✓      | ✓          |

> **Coverage**: 77/77 endpoints implemented, tested, and documented as of 2026-04-17.
