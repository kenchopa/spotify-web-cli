# `spotify chapters`

Work with Spotify audiobook chapters (stand-alone chapter lookups).

Back to [command index](./README.md).

---

## `spotify chapters get <id>`

Retrieve a single chapter by Spotify ID.

**Args**:

- `<id>` — Spotify chapter ID.

**Options**:

- `--market <code>` — ISO 3166-1 alpha-2 market code.

**Required scope**: public endpoint.

**API endpoint**: [`GET /v1/chapters/{id}`](../api/chapters.md#get-chapter)

**Example**:

```bash
spotify chapters get 0D5wENdkdwbqlrHoaJ9g29 --market US
```

---

## `spotify chapters get-several`

Retrieve up to 50 chapters in a single call.

**Args**: none.

**Options**:

- `--ids <ids>` — **required.** Comma-separated Spotify chapter IDs (max 50).
- `--market <code>` — ISO 3166-1 alpha-2 market code.

**Required scope**: public endpoint.

**API endpoint**: [`GET /v1/chapters`](../api/chapters.md#get-several-chapters)

**Example**:

```bash
spotify chapters get-several --ids 0D5wENdkdwbqlrHoaJ9g29,0IiMG0WLHy6tO7CC4zTroP
```
