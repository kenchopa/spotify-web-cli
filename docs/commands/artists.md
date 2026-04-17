# `spotify artists`

Work with Spotify artists — catalog lookups, album discographies, and top tracks.

Back to [command index](./README.md).

---

## `spotify artists get <id>`

Retrieve a single artist by Spotify ID.

**Args**:

- `<id>` — Spotify artist ID (22-char base62).

**Options**: none (uses global flags only).

**Required scope**: public endpoint.

**API endpoint**: [`GET /v1/artists/{id}`](../api/artists.md#get-artist)

**Example**:

```bash
spotify artists get 0TnOYISbd1XYRBk9myaseg
```

Sample response fields: `id`, `name`, `genres[]`, `followers.total`, `popularity`, `images[]`.

---

## `spotify artists get-several`

Retrieve up to 50 artists in a single call.

**Args**: none.

**Options**:

- `--ids <ids>` — **required.** Comma-separated Spotify artist IDs (max 50).

**Required scope**: public endpoint.

**API endpoint**: [`GET /v1/artists`](../api/artists.md#get-several-artists)

**Example**:

```bash
spotify artists get-several --ids 0TnOYISbd1XYRBk9myaseg,3TVXtAsR1Inumwj472S9r4
```

---

## `spotify artists albums <id>`

List an artist's album discography.

**Args**:

- `<id>` — Spotify artist ID.

**Options**:

- `--include-groups <groups>` — comma-separated subset of `album`, `single`, `appears_on`, `compilation`.
- `--market <code>` — ISO 3166-1 alpha-2 market code.
- `--limit <n>` — items per page (1-50, default 20).
- `--offset <n>` — page offset (default 0).

**Required scope**: public endpoint.

**API endpoint**: [`GET /v1/artists/{id}/albums`](../api/artists.md#get-artists-albums)

**Example**:

```bash
spotify artists albums 0TnOYISbd1XYRBk9myaseg --include-groups album,single --market US
```

Sample response shape: `Paging<SimplifiedAlbumObject>`.

---

## `spotify artists top-tracks <id>`

List an artist's top tracks. A market is strongly recommended — Spotify uses it to pick the chart region.

**Args**:

- `<id>` — Spotify artist ID.

**Options**:

- `--market <code>` — ISO 3166-1 alpha-2 market code (strongly recommended).

**Required scope**: public endpoint.

**API endpoint**: [`GET /v1/artists/{id}/top-tracks`](../api/artists.md#get-artists-top-tracks)

**Example**:

```bash
spotify artists top-tracks 0TnOYISbd1XYRBk9myaseg --market US
```

Sample response shape: `{ tracks: TrackObject[] }` (typically 10 items).
