# `spotify categories`

Browse Spotify's catalog categories (e.g. Pop, Workout, Dinner).

> **Deprecation note**: both endpoints below carry a "Deprecated" badge on developer.spotify.com as of the snapshot date. They remain live and callable, but they are explicitly excluded from the 77-row CLI coverage inventory in [`docs/api/README.md`](../api/README.md). The CLI still wraps them for parity with `docs/api/categories.md`; the lead will decide whether to retire them if/when Spotify ships a replacement.

Because this group is not part of the 77-row inventory, it does not appear in the coverage matrix in [`README.md`](./README.md).

Back to [command index](./README.md).

---

## `spotify categories list`

List browseable Spotify categories.

**Args**: none.

**Options**:

- `--locale <locale>` — language/country tag (for example `en_US`, `es_MX`). Defaults to American English.
- `--limit <n>` — items per page (1-50, default 20).
- `--offset <n>` — page offset (default 0).

**Required scope**: public endpoint.

**API endpoint**: [`GET /v1/browse/categories`](../api/categories.md#get-several-browse-categories)

**Example**:

```bash
spotify categories list --locale en_US --limit 20
```

Sample response shape: `{ categories: Paging<CategoryObject> }`.

---

## `spotify categories get <id>`

Get a single browse category by ID.

**Args**:

- `<id>` — Spotify category ID (e.g. `dinner`, `party`).

**Options**:

- `--locale <locale>` — language/country tag.

**Required scope**: public endpoint.

**API endpoint**: [`GET /v1/browse/categories/{category_id}`](../api/categories.md#get-single-browse-category)

**Example**:

```bash
spotify categories get dinner --locale en_US
```
