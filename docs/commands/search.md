# `spotify search`

Search the Spotify catalog.

Back to [command index](./README.md).

---

## `spotify search query <q>`

Run a catalog search. A type filter is required — the API does not default it.

**Args**:

- `<q>` — the search query string. Supports Spotify search operators (`artist:`, `album:`, `year:YYYY`, `tag:new`, `tag:hipster`, …).

**Options**:

- `--type <types>` — **required.** Comma-separated subset of `album`, `artist`, `playlist`, `track`, `show`, `episode`, `audiobook`.
- `--market <code>` — ISO 3166-1 alpha-2 market code.
- `--limit <n>` — items per page per type (0-50, default 20). Command-local override of the global flag.
- `--offset <n>` — page offset (0-1000, default 0).
- `--include-external <value>` — set to `audio` to surface externally hosted content.

**Required scope**: public endpoint.

**API endpoint**: [`GET /v1/search`](../api/search.md#search-for-item)

**Example**:

```bash
spotify search query "year:2024 tag:new" --type album,track --limit 10 --market US
```

Sample response keys (one per requested type): `albums`, `artists`, `playlists`, `tracks`, `shows`, `episodes`, `audiobooks`. Each value is a `Paging` object.
