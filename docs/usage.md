# Using `spotify`

A task-oriented guide to the CLI. For the exhaustive per-command reference see [`docs/commands/`](./commands/README.md); for the underlying Spotify API see [`docs/api/`](./api/README.md).

---

## What you get

The `spotify` binary wraps every non-deprecated endpoint of the Spotify Web API as a sub-command. Each sub-command prints JSON by default (pipeable into `jq`, `grep`, or any scripting tool) and can switch to a human table or CSV with `--format`.

```
spotify <group> <sub-command> [args] [options]
```

14 top-level groups:

```
albums   artists   audiobooks   categories   chapters   episodes
markets  player    playlists    search       shows      tracks
users    auth
```

---

## First run (5 minutes)

**1. Install Node 24 and build from checkout.** The package is not on npm.

```sh
git clone <repo>
cd spotify-web-cli
nvm use            # picks Node 24 from .nvmrc
npm install
npm run build
npm link           # puts `spotify` on your PATH
```

**2. Register a Spotify developer app** at <https://developer.spotify.com/dashboard>.

- Under **Redirect URIs**, add this exact string — then click **Save**:

  ```
  http://127.0.0.1:8888/callback
  ```

  Spotify does a byte-for-byte match. Common ways to get this wrong:
  - `localhost` instead of `127.0.0.1` — Spotify **rejects `localhost` redirect URIs** for new apps (loopback IPs only, per RFC 8252).
  - trailing slash (`…/callback/` is not the same as `…/callback`)
  - wrong scheme (`https://` instead of `http://`)
  - wrong port (`3000`, `8080` — the CLI defaults to `8888`)

- Copy your **Client ID**. If you plan to use `--app-auth` for public endpoints, also copy your **Client Secret**.

**3. Set env vars** (any shell rc or `.envrc` works):

```sh
export SPOTIFY_CLIENT_ID=xxxxxxxxxxxxxxxxxxxxxxxx
# Optional — only needed for --app-auth:
export SPOTIFY_CLIENT_SECRET=yyyyyyyyyyyyyyyyyyyyyy
# Optional — defaults to http://127.0.0.1:8888/callback:
# export SPOTIFY_REDIRECT_URI=http://127.0.0.1:8888/callback
```

**4. Log in** (opens your browser once; PKCE flow, no secret needed):

```sh
spotify auth login
```

**5. Verify:**

```sh
spotify auth whoami
```

You should see your Spotify profile JSON plus a token-expiry line. If you see `Run 'spotify auth login' first.`, step 4 didn't complete.

---

## How `auth login` works (and what the redirect URI does)

PKCE (Proof Key for Code Exchange) is the OAuth flow for clients that can't safely store a client secret — CLIs, mobile apps, SPAs. Here's what `spotify auth login` does end-to-end:

1. Generates a random `code_verifier`, derives a SHA-256 `code_challenge` from it, and picks a random `state` string.
2. Starts a one-shot HTTP server on **`127.0.0.1:8888`** (loopback — not reachable from the internet).
3. Opens your browser to `accounts.spotify.com/authorize?...&redirect_uri=http://127.0.0.1:8888/callback&state=<state>&code_challenge=<challenge>&...`.
4. You click **Agree** in Spotify's UI.
5. Spotify's server redirects your browser back to `http://127.0.0.1:8888/callback?code=<auth-code>&state=<state>`.
6. The local server receives the request, checks that `state` matches (defence against CSRF), captures the `code`, and shuts down.
7. The CLI POSTs `code` + `code_verifier` to `accounts.spotify.com/api/token` and receives an `access_token` + `refresh_token`.
8. Tokens are written to `${XDG_CONFIG_HOME:-~/.config}/spotify-web-cli/tokens.json` with mode `0600`.

**The redirect URI is the contract between steps 3 and 5.** Spotify refuses to forward the user back to any URI that isn't on the whitelist you configured in the dashboard. If there's any mismatch — even a trailing slash — you'll see `INVALID_CLIENT: Invalid redirect URI` or `redirect_uri: Not matching configuration` and the flow never reaches the callback.

If you need a different port (e.g. `8888` is already in use), register the alternative on the dashboard AND tell the CLI:

```sh
export SPOTIFY_REDIRECT_URI=http://127.0.0.1:9999/callback
# or: spotify auth login --redirect-uri http://127.0.0.1:9999/callback
```

Both sides must agree exactly.

---

## Two authentication modes

The CLI can talk to Spotify two ways. Use whichever matches the endpoint.

| Mode           | How to request it            | Works for                                                          | Requires                        |
| -------------- | ---------------------------- | ------------------------------------------------------------------ | ------------------------------- |
| **User token** | default (after `auth login`) | everything: your library, playlists, playback, public catalog      | browser login once (PKCE)       |
| **App token**  | `--app-auth` on any command  | public catalog only: albums, artists, tracks, search, new-releases | `SPOTIFY_CLIENT_ID` + `_SECRET` |

The `markets` group is special-cased: it bypasses the login check and runs with app-auth automatically as long as a client secret is available. Everything else prompts `Run 'spotify auth login' first.` if you aren't logged in and didn't pass `--app-auth`.

```sh
# User token (default)
spotify tracks saved --limit 5

# App token (public endpoints only)
spotify albums get 4aawyAB9vmqN3uQ7FjRGTy --app-auth
```

---

## Output formats

`--format` is a global flag. Default is `json`; `table` and `csv` are also built in.

```sh
spotify tracks saved --limit 3                 # JSON (default)
spotify tracks saved --limit 3 --format table  # human-readable table
spotify tracks saved --limit 3 --format csv    # RFC 4180 CSV
```

JSON output is the raw Spotify response shape (unwrapped at the top level). Table and CSV auto-unwrap paginated collections (`{items, total, ...}`) and present the items directly, with a `showing X of Y` footer for paging.

Pipe JSON into `jq` for ad-hoc filtering:

```sh
spotify tracks saved --limit 50 | jq '.items[].track.name'
spotify search query "daft punk" --type artist --limit 1 | jq '.artists.items[0].id'
```

---

## Recipe cookbook

### Find something by name

Search requires `--type` (comma-separated for multi-type).

```sh
spotify search query "get lucky" --type track --limit 3
spotify search query "daft punk" --type artist --limit 1
spotify search query "discover weekly" --type playlist,album --limit 5
```

### Get your own profile

```sh
spotify users me              # same payload as `auth whoami` minus token status
spotify auth whoami           # profile + auth/expiry info
```

### Browse the catalog

```sh
spotify albums new-releases --limit 20 --market US
spotify albums get 4aawyAB9vmqN3uQ7FjRGTy --market US
spotify artists get 4tZwfgrHOc3mvqYlEYSvVi
spotify artists top-tracks 4tZwfgrHOc3mvqYlEYSvVi --market US
spotify artists albums 4tZwfgrHOc3mvqYlEYSvVi --include-groups album,single --limit 10
spotify tracks get 0eGsygTp906u18L0Oimnem --market US
```

### Batch lookups (up to 50 IDs)

```sh
spotify tracks get-several --ids 0eGsygTp906u18L0Oimnem,7wGoVu4Dady5GV0Sv4UIsx
spotify albums get-several --ids 4aawyAB9vmqN3uQ7FjRGTy,1A2GTWGtFfWp7KSQTwWOyo
spotify artists get-several --ids 4tZwfgrHOc3mvqYlEYSvVi,1dfeR4HaWDbWqFHLkxsg1d
```

### Manage your saved library

```sh
# Read
spotify tracks saved --limit 50 --offset 0
spotify albums saved --limit 50
spotify shows saved --limit 50
spotify episodes saved --limit 20

# Write
spotify tracks save   --ids 0eGsygTp906u18L0Oimnem,7wGoVu4Dady5GV0Sv4UIsx
spotify tracks unsave --ids 0eGsygTp906u18L0Oimnem
spotify tracks saved-contains --ids 0eGsygTp906u18L0Oimnem,7wGoVu4Dady5GV0Sv4UIsx
```

Same pattern (`save`, `unsave`, `saved`, `saved-contains`) applies to `albums`, `shows`, `episodes`, and `audiobooks`.

### Your top artists/tracks

```sh
spotify users top artists --time-range medium_term --limit 10
spotify users top tracks  --time-range short_term  --limit 20
```

`--time-range` is `short_term` (~4 weeks), `medium_term` (~6 months, default), or `long_term` (all time).

### Control playback (Premium required for writes)

```sh
# Inspect
spotify player state
spotify player now-playing
spotify player devices                             # IDs to target with --device-id
spotify player queue

# Write
spotify player play                                # resume whatever's loaded
spotify player play --uris spotify:track:0eGsygTp906u18L0Oimnem,spotify:track:7wGoVu4Dady5GV0Sv4UIsx
spotify player play --context-uri spotify:album:4aawyAB9vmqN3uQ7FjRGTy --offset-position 2
spotify player pause
spotify player next
spotify player previous
spotify player seek    --position-ms 60000
spotify player volume  --volume-percent 50
spotify player shuffle --state true
spotify player repeat  --state context              # off | track | context
spotify player queue-add --uri spotify:track:0eGsygTp906u18L0Oimnem

# Move playback to a different device
spotify player transfer --device-id <id-from-`player devices`> --play
```

### Recently played

```sh
spotify player recently-played --limit 20
spotify player recently-played --before $(date -v-1d +%s000)   # items played before 1 day ago
```

### Playlists

```sh
# Read
spotify playlists mine --limit 50
spotify playlists by-user 1185703909 --limit 50
spotify playlists get 37i9dQZF1DXcBWIGoYBM5M
spotify playlists items 37i9dQZF1DXcBWIGoYBM5M --limit 50 --fields "items(track(name,uri))"

# Create + populate (requires your Spotify user ID — get it from `users me`)
USER_ID=$(spotify users me | jq -r .id)
PID=$(spotify playlists create "$USER_ID" --name "My CLI Mix" --description "Built from the terminal" --public false | jq -r .id)

spotify playlists add-items "$PID" --uris spotify:track:0eGsygTp906u18L0Oimnem,spotify:track:7wGoVu4Dady5GV0Sv4UIsx
spotify playlists update "$PID" --description "Updated via CLI"
spotify playlists remove-items "$PID" --uris spotify:track:0eGsygTp906u18L0Oimnem
```

### Custom playlist cover

Max 256 KB. Accepts a JPEG file on disk; the CLI base64-encodes it and `PUT`s with the right content-type.

```sh
spotify playlists upload-cover "$PID" ./cover.jpg
```

### Follow / unfollow

```sh
spotify users follow   --type artist --ids 4tZwfgrHOc3mvqYlEYSvVi
spotify users unfollow --type artist --ids 4tZwfgrHOc3mvqYlEYSvVi
spotify users following --type artist --limit 20
spotify users following-contains --type artist --ids 4tZwfgrHOc3mvqYlEYSvVi

spotify users follow-playlist 37i9dQZF1DXcBWIGoYBM5M
spotify users unfollow-playlist 37i9dQZF1DXcBWIGoYBM5M
```

### Podcasts and audiobooks

```sh
spotify shows get 38bS44xjbVVZ3No3ByF1dJ --market US
spotify shows episodes 38bS44xjbVVZ3No3ByF1dJ --limit 10
spotify episodes get 5AnJyxnytPL1RpW4mtjZg9 --market US

spotify audiobooks get 7iHfbu1YPACw6oZPAFJtqe --market US
spotify audiobooks chapters 7iHfbu1YPACw6oZPAFJtqe --limit 20
```

### Markets (public — works without login)

```sh
spotify markets list
```

---

## IDs and URIs — know the difference

Spotify identifies things two ways:

- **ID** — 22-char base62 string (`0eGsygTp906u18L0Oimnem`). Used as positional arg in most commands.
- **URI** — prefixed form (`spotify:track:0eGsygTp906u18L0Oimnem`). Used in `player play --uris`, `playlists add-items --uris`, and `player queue-add --uri`.

Easiest way to find either:

- Right-click any item in the Spotify desktop app → **Share** → **Copy Song/Album/Artist Link** (gives a URL); the trailing segment is the ID.
- Or search programmatically: `spotify search query "..." --type track --limit 1 | jq -r .tracks.items[0].uri`.

---

## Pagination

List endpoints accept the global `--limit` and `--offset` flags (or command-local ones of the same name). Max page size for most endpoints is 50.

```sh
spotify tracks saved --limit 50 --offset 0
spotify tracks saved --limit 50 --offset 50
```

A couple of endpoints use **cursor** pagination instead — they expose `--after` / `--before` rather than `--offset`:

- `spotify users following --type artist --after <last-artist-id>` — pages through followed artists.
- `spotify player recently-played --before <unix-ms>` / `--after <unix-ms>` — timestamp cursors.

---

## Shared flags (recap)

Set at the root; every sub-command sees them.

| Flag                           | Purpose                                                                          |
| ------------------------------ | -------------------------------------------------------------------------------- |
| `--format <json\|table\|csv>`  | Output format. Default `json`.                                                   |
| `--market <code>`              | ISO 3166-1 alpha-2 country (e.g. `US`, `NL`). Filters catalog by availability.   |
| `--limit <n>` / `--offset <n>` | Default pagination controls.                                                     |
| `--app-auth`                   | Use client-credentials instead of the user token.                                |
| `--client-id <id>`             | Overrides `$SPOTIFY_CLIENT_ID`.                                                  |
| `--client-secret <secret>`     | Overrides `$SPOTIFY_CLIENT_SECRET`. Required with `--app-auth`.                  |
| `--redirect-uri <uri>`         | Overrides `$SPOTIFY_REDIRECT_URI`.                                               |
| `--verbose`                    | Logs one `spotify[http]: METHOD URL -> STATUS (Nms)` line per request to stderr. |
| `-v`, `--version`              | Print CLI version and exit.                                                      |
| `-h`, `--help`                 | Print help (also works on every sub-command).                                    |

---

## Environment variables

| Name                     | Default                                         | Purpose                                                                         |
| ------------------------ | ----------------------------------------------- | ------------------------------------------------------------------------------- |
| `SPOTIFY_CLIENT_ID`      | —                                               | Your app's Client ID. Required for every real API call.                         |
| `SPOTIFY_CLIENT_SECRET`  | —                                               | Your app's Client Secret. Only read when using `--app-auth`.                    |
| `SPOTIFY_REDIRECT_URI`   | `http://127.0.0.1:8888/callback`                | Must match the URI registered on your Spotify app.                              |
| `SPOTIFY_CLI_LOG_LEVEL`  | unset                                           | Set to `debug` to see per-request lines on stderr (same effect as `--verbose`). |
| `SPOTIFY_CLI_CONFIG_DIR` | `${XDG_CONFIG_HOME:-~/.config}/spotify-web-cli` | Where `tokens.json` is stored (dir mode `0700`, file mode `0600`).              |

---

## Exit codes

| Code | Meaning                                                              |
| ---- | -------------------------------------------------------------------- |
| `0`  | Success.                                                             |
| `1`  | Generic error (unexpected failure, 5xx after retries, bad argument). |
| `2`  | Auth error — no token, expired refresh, scope missing, `401`/`403`.  |
| `3`  | Rate limit — `429`, backoff exhausted.                               |
| `4`  | Not found — `404`.                                                   |
| `5`  | Bad request — `400`.                                                 |

Useful in shell pipelines:

```sh
spotify tracks saved-contains --ids 0eGsygTp906u18L0Oimnem | jq '.[0]' || echo "lookup failed with $?"
```

---

## Troubleshooting

- **`Run 'spotify auth login' first.`** — You haven't completed the PKCE flow, or your token file was wiped. Run `spotify auth login`. The only groups that don't need a user token are `markets` (public) and commands you explicitly run with `--app-auth`.

- **`SpotifyAuthError: state mismatch` during login** — The redirect URL was tampered with (usually by an overzealous URL shortener or browser extension). Close all browser extensions on the login tab and retry.

- **`port 8888 in use`** — Something else is listening on the loopback port the PKCE flow needs. `lsof -iTCP:8888 -sTCP:LISTEN` to see what, kill it, and retry.

- **`Premium required`** on `player` writes — The Spotify Web API requires a Premium account for `play`, `pause`, `next`, `seek`, `transfer`, etc. Reads like `state`, `devices`, and `now-playing` work on Free.

- **No active device** on `player play` — Spotify won't start playback if no device is active. Open the Spotify app on a device first, or target one explicitly: `spotify player devices` → `spotify player transfer --device-id <id> --play`.

- **`429` rate limit** — The HTTP client respects `Retry-After` and retries up to 3× with backoff. If you still hit it, space out calls or batch them (`get-several` instead of a loop of `get`).

- **Token lives where?** — `${XDG_CONFIG_HOME:-~/.config}/spotify-web-cli/tokens.json`, mode `0600`. `spotify auth logout` removes it; `SPOTIFY_CLI_CONFIG_DIR` lets you move it.

- **`INVALID_CLIENT: Invalid redirect URI` / `redirect_uri: Not matching configuration`** — The URI the CLI sent doesn't exactly match any of the URIs whitelisted on the Spotify dashboard. Spotify does byte-for-byte matching — no normalization.

  Checklist (fix on the dashboard side, the CLI side, or both):

  | Check     | The default CLI sends | Gotcha                                                                                                     |
  | --------- | --------------------- | ---------------------------------------------------------------------------------------------------------- |
  | IP / host | `127.0.0.1`           | **Not `localhost`** — Spotify rejected `localhost` URIs starting April 2025. Use the numeric loopback IP.  |
  | Scheme    | `http://`             | Not `https://` — loopback URIs are allowed plain HTTP.                                                     |
  | Port      | `8888`                | Must match exactly. If the dashboard says `3000`, override with `SPOTIFY_REDIRECT_URI` / `--redirect-uri`. |
  | Path      | `/callback`           | No trailing slash (`/callback/` is a different URI).                                                       |
  | Saved?    | —                     | On the dashboard, verify you clicked **Save** after editing.                                               |

  Steps to fix:
  1. Open <https://developer.spotify.com/dashboard> → your app → **Settings** (or **Edit**).
  2. Under **Redirect URIs**, set or add exactly: `http://127.0.0.1:8888/callback`.
  3. Click **Save**.
  4. If you've overridden `SPOTIFY_REDIRECT_URI` in your shell, either unset it or make sure it matches what you just saved.
  5. Retry `spotify auth login`.

---

## Where to go next

- [`docs/commands/README.md`](./commands/README.md) — every sub-command's full option list with the API endpoint it maps to.
- [`docs/commands/<group>.md`](./commands/) — per-group deep dives (one file per resource group).
- [`docs/api/README.md`](./api/README.md) — the Spotify Web API snapshot this CLI was built against, including the 77-row endpoint inventory.
- [`docs/architecture.md`](./architecture.md) — internal module layout and error taxonomy.
- [`docs/security-review.md`](./security-review.md) — auth & token-storage security audit findings.
