# `spotify tracks`

Work with Spotify tracks — catalog lookups and the saved-library (Your Music → Liked Songs).

> `TrackObject.preview_url` is deprecated upstream. The CLI passes through whatever Spotify returns; treat the field as nullable.

Back to [command index](./README.md).

---

## `spotify tracks get <id>`

Retrieve a single track by Spotify ID.

**Args**:

- `<id>` — Spotify track ID.

**Options**:

- `--market <code>` — ISO 3166-1 alpha-2 market code.

**Required scope**: public endpoint.

**API endpoint**: [`GET /v1/tracks/{id}`](../api/tracks.md#get-track)

**Example**:

```bash
spotify tracks get 11dFghVXANMlKmJXsNCbNl --market US
```

---

## `spotify tracks get-several`

Retrieve up to 50 tracks in a single call.

**Args**: none.

**Options**:

- `--ids <ids>` — **required.** Comma-separated Spotify track IDs (max 50).
- `--market <code>` — ISO 3166-1 alpha-2 market code.

**Required scope**: public endpoint.

**API endpoint**: [`GET /v1/tracks`](../api/tracks.md#get-several-tracks)

**Example**:

```bash
spotify tracks get-several --ids 11dFghVXANMlKmJXsNCbNl,4iV5W9uYEdYUVa79Axb7Rh
```

---

## `spotify tracks saved`

List the current user's saved tracks (Liked Songs).

**Args**: none.

**Options**:

- `--market <code>` — ISO 3166-1 alpha-2 market code.
- `--limit <n>` — items per page (1-50, default 20).
- `--offset <n>` — page offset (default 0).

**Required scope**: `user-library-read`.

**API endpoint**: [`GET /v1/me/tracks`](../api/tracks.md#get-users-saved-tracks)

**Example**:

```bash
spotify tracks saved --limit 50
```

---

## `spotify tracks save`

Save tracks to the current user's library.

**Args**: none.

**Options**:

- `--ids <ids>` — **required.** Comma-separated Spotify track IDs (max 50).

**Required scope**: `user-library-modify`.

**API endpoint**: [`PUT /v1/me/tracks`](../api/tracks.md#save-tracks-for-current-user)

**Example**:

```bash
spotify tracks save --ids 11dFghVXANMlKmJXsNCbNl,4iV5W9uYEdYUVa79Axb7Rh
```

---

## `spotify tracks unsave`

Remove tracks from the current user's library.

**Args**: none.

**Options**:

- `--ids <ids>` — **required.** Comma-separated Spotify track IDs (max 50).

**Required scope**: `user-library-modify`.

**API endpoint**: [`DELETE /v1/me/tracks`](../api/tracks.md#remove-users-saved-tracks)

**Example**:

```bash
spotify tracks unsave --ids 11dFghVXANMlKmJXsNCbNl
```

---

## `spotify tracks saved-contains`

Check whether tracks are saved to the current user's library. Result array mirrors input order.

**Args**: none.

**Options**:

- `--ids <ids>` — **required.** Comma-separated Spotify track IDs (max 50).

**Required scope**: `user-library-read`.

**API endpoint**: [`GET /v1/me/tracks/contains`](../api/tracks.md#check-users-saved-tracks)

**Example**:

```bash
spotify tracks saved-contains --ids 11dFghVXANMlKmJXsNCbNl,4iV5W9uYEdYUVa79Axb7Rh
```
