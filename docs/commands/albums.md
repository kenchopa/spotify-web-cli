# `spotify albums`

Work with Spotify albums — catalog lookups, saved-library management, and new releases.

All sub-commands write results to stdout through the global `--format` renderer (JSON by default).

Back to [command index](./README.md).

---

## `spotify albums get <id>`

Retrieve a single album by Spotify ID.

**Args**:

- `<id>` — Spotify album ID (22-char base62).

**Options**:

- `--market <code>` — ISO 3166-1 alpha-2 market code. Overrides the global `--market`.

**Required scope**: public endpoint (works with `--app-auth` or a user token).

**API endpoint**: [`GET /v1/albums/{id}`](../api/albums.md#get-album)

**Example**:

```bash
spotify albums get 4aawyAB9vmqN3uQ7FjRGTy --market US
```

Sample (truncated) response:

```json
{
  "id": "4aawyAB9vmqN3uQ7FjRGTy",
  "name": "Global Warming",
  "album_type": "album",
  "total_tracks": 15,
  "artists": [{ "id": "0TnOYISbd1XYRBk9myaseg", "name": "Pitbull" }]
}
```

---

## `spotify albums get-several`

Retrieve up to 20 albums in a single call. Entries are `null` for unknown/unavailable IDs.

**Args**: none.

**Options**:

- `--ids <ids>` — **required.** Comma-separated list of Spotify album IDs (max 20).
- `--market <code>` — ISO 3166-1 alpha-2 market code.

**Required scope**: public endpoint.

**API endpoint**: [`GET /v1/albums`](../api/albums.md#get-several-albums)

**Example**:

```bash
spotify albums get-several --ids 382ObEPsp2rxGrnsizN5TX,1A2GTWGtFfWp7KSQTwWOyo --market US
```

---

## `spotify albums tracks <id>`

List the tracks on a single album.

**Args**:

- `<id>` — Spotify album ID.

**Options**:

- `--market <code>` — ISO 3166-1 alpha-2 market code.
- `--limit <n>` — items per page (1-50, default 20).
- `--offset <n>` — zero-based page offset (default 0).

**Required scope**: public endpoint.

**API endpoint**: [`GET /v1/albums/{id}/tracks`](../api/albums.md#get-album-tracks)

**Example**:

```bash
spotify albums tracks 4aawyAB9vmqN3uQ7FjRGTy --limit 10
```

Sample response shape: `Paging<SimplifiedTrackObject>`.

---

## `spotify albums saved`

List the current user's saved albums (Your Library → Albums).

**Args**: none.

**Options**:

- `--limit <n>` — items per page (1-50, default 20).
- `--offset <n>` — page offset (default 0).
- `--market <code>` — ISO 3166-1 alpha-2 market code.

**Required scope**: `user-library-read`.

**API endpoint**: [`GET /v1/me/albums`](../api/albums.md#get-users-saved-albums)

**Example**:

```bash
spotify albums saved --limit 50
```

---

## `spotify albums save`

Save one or more albums to the current user's library.

**Args**: none.

**Options**:

- `--ids <ids>` — **required.** Comma-separated Spotify album IDs (max 20).

**Required scope**: `user-library-modify`.

**API endpoint**: [`PUT /v1/me/albums`](../api/albums.md#save-albums-for-current-user)

**Example**:

```bash
spotify albums save --ids 382ObEPsp2rxGrnsizN5TX,1A2GTWGtFfWp7KSQTwWOyo
```

On success prints `{ "ok": true }`.

---

## `spotify albums unsave`

Remove one or more albums from the current user's library.

**Args**: none.

**Options**:

- `--ids <ids>` — **required.** Comma-separated Spotify album IDs (max 20).

**Required scope**: `user-library-modify`.

**API endpoint**: [`DELETE /v1/me/albums`](../api/albums.md#remove-users-saved-albums)

**Example**:

```bash
spotify albums unsave --ids 382ObEPsp2rxGrnsizN5TX
```

---

## `spotify albums saved-contains`

Check whether a list of albums is already saved to the current user's library. Result array preserves input order.

**Args**: none.

**Options**:

- `--ids <ids>` — **required.** Comma-separated Spotify album IDs (max 20).

**Required scope**: `user-library-read`.

**API endpoint**: [`GET /v1/me/albums/contains`](../api/albums.md#check-users-saved-albums)

**Example**:

```bash
spotify albums saved-contains --ids 382ObEPsp2rxGrnsizN5TX,1A2GTWGtFfWp7KSQTwWOyo
```

Sample response: `[true, false]`.

---

## `spotify albums new-releases`

List Spotify-featured new album releases (catalog browse).

**Args**: none.

**Options**:

- `--limit <n>` — items per page (1-50, default 20).
- `--offset <n>` — page offset (default 0).

**Required scope**: public endpoint.

**API endpoint**: [`GET /v1/browse/new-releases`](../api/albums.md#get-new-releases)

**Example**:

```bash
spotify albums new-releases --limit 20
```
