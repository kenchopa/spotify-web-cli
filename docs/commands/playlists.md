# `spotify playlists`

Work with Spotify playlists — read, modify, create, and manage cover images.

Back to [command index](./README.md).

---

## `spotify playlists get <playlist_id>`

Retrieve a playlist by ID.

**Args**:

- `<playlist_id>` — Spotify playlist ID.

**Options**:

- `--market <code>` — ISO 3166-1 alpha-2 market code.
- `--fields <fields>` — dot-path field filter (e.g. `items(track(name,uri))`).
- `--additional-types <types>` — comma-separated: `track`, `episode`.

**Required scope**: public endpoint for public playlists; `playlist-read-private` for private playlists.

**API endpoint**: [`GET /v1/playlists/{playlist_id}`](../api/playlists.md#get-playlist)

**Example**:

```bash
spotify playlists get 3cEYpjA9oz9GiPac4AsH4n --fields "name,owner,tracks.total"
```

---

## `spotify playlists update <playlist_id>`

Update a playlist's metadata (name, description, public/collaborative flags).

**Args**:

- `<playlist_id>` — Spotify playlist ID.

**Options**:

- `--name <name>` — new playlist name.
- `--public <boolean>` — `true` or `false`.
- `--collaborative <boolean>` — `true` or `false` (requires `--public false`).
- `--description <text>` — new description.

**Required scopes**: `playlist-modify-public`, `playlist-modify-private`.

**API endpoint**: [`PUT /v1/playlists/{playlist_id}`](../api/playlists.md#change-playlist-details)

**Example**:

```bash
spotify playlists update 3cEYpjA9oz9GiPac4AsH4n --name "Road Trip 2026" --public false
```

---

## `spotify playlists items <playlist_id>`

List the items (tracks or episodes) in a playlist.

**Args**:

- `<playlist_id>` — Spotify playlist ID.

**Options**:

- `--market <code>` — ISO 3166-1 alpha-2 market code.
- `--fields <fields>` — dot-path field filter.
- `--limit <n>` — items per page (1-50, default 20). Command-local override of the global flag.
- `--offset <n>` — page offset (default 0).
- `--additional-types <types>` — comma-separated: `track`, `episode`.

**Required scope**: `playlist-read-private` (required for private playlists).

**API endpoint**: [`GET /v1/playlists/{playlist_id}/tracks`](../api/playlists.md#get-playlist-items)

**Example**:

```bash
spotify playlists items 3cEYpjA9oz9GiPac4AsH4n --limit 50 --fields "items(track(name,uri))"
```

---

## `spotify playlists replace-items <playlist_id>`

Reorder or replace the items in a playlist.

Use either `--uris` (replace mode) **or** `--range-start`/`--insert-before` (reorder mode) — never both.

**Args**:

- `<playlist_id>` — Spotify playlist ID.

**Options**:

- `--uris <uris>` — comma-separated URIs to replace items with (max 100).
- `--range-start <n>` — reorder: zero-based start index.
- `--insert-before <n>` — reorder: zero-based insert-before index.
- `--range-length <n>` — reorder: number of items in range (default 1).
- `--snapshot-id <id>` — optimistic-concurrency snapshot ID.

**Required scopes**: `playlist-modify-public`, `playlist-modify-private`.

**API endpoint**: [`PUT /v1/playlists/{playlist_id}/tracks`](../api/playlists.md#update-playlist-items-reorder--replace)

**Example** (reorder):

```bash
spotify playlists replace-items 3cEYpjA9oz9GiPac4AsH4n \
  --range-start 1 --insert-before 3 --range-length 2
```

Returns `{ "snapshot_id": "..." }`.

---

## `spotify playlists add-items <playlist_id>`

Append (or insert at a position) items to a playlist.

**Args**:

- `<playlist_id>` — Spotify playlist ID.

**Options**:

- `--uris <uris>` — **required.** Comma-separated track/episode URIs (max 100).
- `--position <n>` — zero-based insertion position. Append when omitted.

**Required scopes**: `playlist-modify-public`, `playlist-modify-private`.

**API endpoint**: [`POST /v1/playlists/{playlist_id}/tracks`](../api/playlists.md#add-items-to-playlist)

**Example**:

```bash
spotify playlists add-items 3cEYpjA9oz9GiPac4AsH4n \
  --uris spotify:track:11dFghVXANMlKmJXsNCbNl,spotify:track:4iV5W9uYEdYUVa79Axb7Rh
```

Returns `{ "snapshot_id": "..." }`.

---

## `spotify playlists remove-items <playlist_id>`

Remove items from a playlist by URI.

**Args**:

- `<playlist_id>` — Spotify playlist ID.

**Options**:

- `--uris <uris>` — **required.** Comma-separated URIs to remove (max 100).
- `--snapshot-id <id>` — optimistic-concurrency snapshot ID.

**Required scopes**: `playlist-modify-public`, `playlist-modify-private`.

**API endpoint**: [`DELETE /v1/playlists/{playlist_id}/tracks`](../api/playlists.md#remove-playlist-items)

**Example**:

```bash
spotify playlists remove-items 3cEYpjA9oz9GiPac4AsH4n \
  --uris spotify:track:11dFghVXANMlKmJXsNCbNl
```

Returns `{ "snapshot_id": "..." }`.

---

## `spotify playlists mine`

List the current user's playlists (owned + followed).

**Args**: none.

**Options**:

- `--limit <n>` — items per page (1-50, default 20).
- `--offset <n>` — page offset (default 0, max 100000).

**Required scope**: `playlist-read-private`.

**API endpoint**: [`GET /v1/me/playlists`](../api/playlists.md#get-current-users-playlists)

**Example**:

```bash
spotify playlists mine --limit 50
```

---

## `spotify playlists by-user <user_id>`

List another user's public playlists.

**Args**:

- `<user_id>` — Spotify user ID.

**Options**:

- `--limit <n>` — items per page (1-50, default 20).
- `--offset <n>` — page offset (default 0, max 100000).

**Required scopes**: `playlist-read-private`, `playlist-read-collaborative`.

**API endpoint**: [`GET /v1/users/{user_id}/playlists`](../api/playlists.md#get-users-playlists)

**Example**:

```bash
spotify playlists by-user smedjan --limit 20
```

---

## `spotify playlists create <user_id>`

Create a new playlist in a user's library (usually the authenticated user).

**Args**:

- `<user_id>` — Spotify user ID that will own the new playlist.

**Options**:

- `--name <name>` — **required.** Playlist name.
- `--public <boolean>` — public flag (default `true`).
- `--collaborative <boolean>` — collaborative flag (requires `--public false`).
- `--description <text>` — playlist description.

**Required scopes**: `playlist-modify-public` (or `playlist-modify-private` for private playlists).

**API endpoint**: [`POST /v1/users/{user_id}/playlists`](../api/playlists.md#create-playlist)

**Example**:

```bash
spotify playlists create smedjan --name "Summer Mix" --public false --description "Chill vibes"
```

Returns the newly created `PlaylistObject`.

---

## `spotify playlists cover <playlist_id>`

Get the cover image set for a playlist.

**Args**:

- `<playlist_id>` — Spotify playlist ID.

**Options**: none.

**Required scope**: public endpoint (private playlists require a user token).

**API endpoint**: [`GET /v1/playlists/{playlist_id}/images`](../api/playlists.md#get-playlist-cover-image)

**Example**:

```bash
spotify playlists cover 3cEYpjA9oz9GiPac4AsH4n
```

Sample response: `[{ "url": "https://...", "height": 640, "width": 640 }]`.

---

## `spotify playlists upload-cover <playlist_id> <file>`

Upload a custom JPEG cover image. The CLI reads the file, base64-encodes it, and sends the payload. Max 256 KB (post-encoding).

**Args**:

- `<playlist_id>` — Spotify playlist ID.
- `<file>` — path to a local JPEG file.

**Options**: none.

**Required scopes**: `ugc-image-upload`, `playlist-modify-public`, `playlist-modify-private`.

**API endpoint**: [`PUT /v1/playlists/{playlist_id}/images`](../api/playlists.md#add-custom-playlist-cover-image)

**Example**:

```bash
spotify playlists upload-cover 3cEYpjA9oz9GiPac4AsH4n ./cover.jpg
```
