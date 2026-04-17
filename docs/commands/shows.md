# `spotify shows`

Work with Spotify shows (podcasts) — catalog, episodes, saved library.

Reads include resume-position data, so the read endpoints require `user-read-playback-position`.

Back to [command index](./README.md).

---

## `spotify shows get <id>`

Retrieve a single show by Spotify ID.

**Args**:

- `<id>` — Spotify show ID.

**Options**:

- `--market <code>` — ISO 3166-1 alpha-2 market code.

**Required scope**: `user-read-playback-position`.

**API endpoint**: [`GET /v1/shows/{id}`](../api/shows.md#get-show)

**Example**:

```bash
spotify shows get 38bS44xjbVVZ3No3ByF1dJ --market US
```

---

## `spotify shows get-several`

Retrieve up to 50 shows in a single call.

**Args**: none.

**Options**:

- `--ids <ids>` — **required.** Comma-separated Spotify show IDs (max 50).
- `--market <code>` — ISO 3166-1 alpha-2 market code.

**Required scope**: public endpoint.

**API endpoint**: [`GET /v1/shows`](../api/shows.md#get-several-shows)

**Example**:

```bash
spotify shows get-several --ids 38bS44xjbVVZ3No3ByF1dJ,5as3aKmN2k11yfDDDSrvaZ
```

---

## `spotify shows episodes <id>`

List a show's episodes.

**Args**:

- `<id>` — Spotify show ID.

**Options**:

- `--market <code>` — ISO 3166-1 alpha-2 market code.
- `--limit <n>` — items per page (1-50, default 20).
- `--offset <n>` — page offset (default 0).

**Required scope**: `user-read-playback-position`.

**API endpoint**: [`GET /v1/shows/{id}/episodes`](../api/shows.md#get-show-episodes)

**Example**:

```bash
spotify shows episodes 38bS44xjbVVZ3No3ByF1dJ --limit 20
```

Sample response shape: `Paging<SimplifiedEpisodeObject>`.

---

## `spotify shows saved`

List the current user's saved shows.

**Args**: none.

**Options**:

- `--limit <n>` — items per page (1-50, default 20).
- `--offset <n>` — page offset (default 0).

**Required scope**: `user-library-read`.

**API endpoint**: [`GET /v1/me/shows`](../api/shows.md#get-users-saved-shows)

**Example**:

```bash
spotify shows saved
```

---

## `spotify shows save`

Save shows to the current user's library.

**Args**: none.

**Options**:

- `--ids <ids>` — **required.** Comma-separated Spotify show IDs (max 50).

**Required scope**: `user-library-modify`.

**API endpoint**: [`PUT /v1/me/shows`](../api/shows.md#save-shows-for-current-user)

**Example**:

```bash
spotify shows save --ids 38bS44xjbVVZ3No3ByF1dJ
```

---

## `spotify shows unsave`

Remove shows from the current user's library.

**Args**: none.

**Options**:

- `--ids <ids>` — **required.** Comma-separated Spotify show IDs (max 50).
- `--market <code>` — ISO 3166-1 alpha-2 market code.

**Required scope**: `user-library-modify`.

**API endpoint**: [`DELETE /v1/me/shows`](../api/shows.md#remove-users-saved-shows)

**Example**:

```bash
spotify shows unsave --ids 38bS44xjbVVZ3No3ByF1dJ
```

---

## `spotify shows saved-contains`

Check whether shows are saved to the current user's library. Result array mirrors input order.

**Args**: none.

**Options**:

- `--ids <ids>` — **required.** Comma-separated Spotify show IDs (max 50).

**Required scope**: `user-library-read`.

**API endpoint**: [`GET /v1/me/shows/contains`](../api/shows.md#check-users-saved-shows)

**Example**:

```bash
spotify shows saved-contains --ids 38bS44xjbVVZ3No3ByF1dJ,5as3aKmN2k11yfDDDSrvaZ
```
