# `spotify episodes`

Work with Spotify podcast episodes — catalog lookups and the saved library.

Reads include resume-position data, which is why the read endpoints require `user-read-playback-position`.

Back to [command index](./README.md).

---

## `spotify episodes get <id>`

Retrieve a single episode by Spotify ID.

**Args**:

- `<id>` — Spotify episode ID.

**Options**:

- `--market <code>` — ISO 3166-1 alpha-2 market code.

**Required scope**: `user-read-playback-position`.

**API endpoint**: [`GET /v1/episodes/{id}`](../api/episodes.md#get-episode)

**Example**:

```bash
spotify episodes get 512ojhOuo1ktJprKbVcKyQ --market US
```

---

## `spotify episodes get-several`

Retrieve up to 50 episodes in a single call.

**Args**: none.

**Options**:

- `--ids <ids>` — **required.** Comma-separated Spotify episode IDs (max 50).
- `--market <code>` — ISO 3166-1 alpha-2 market code.

**Required scope**: `user-read-playback-position`.

**API endpoint**: [`GET /v1/episodes`](../api/episodes.md#get-several-episodes)

**Example**:

```bash
spotify episodes get-several --ids 512ojhOuo1ktJprKbVcKyQ,77o6BIVlYM3msb4MMIL1jH
```

---

## `spotify episodes saved`

List the current user's saved episodes.

**Args**: none.

**Options**:

- `--market <code>` — ISO 3166-1 alpha-2 market code.
- `--limit <n>` — items per page (1-50, default 20).
- `--offset <n>` — page offset (default 0).

**Required scopes**: `user-library-read`, `user-read-playback-position`.

**API endpoint**: [`GET /v1/me/episodes`](../api/episodes.md#get-users-saved-episodes)

**Example**:

```bash
spotify episodes saved --limit 50
```

---

## `spotify episodes save`

Save episodes to the current user's library.

**Args**: none.

**Options**:

- `--ids <ids>` — **required.** Comma-separated Spotify episode IDs (max 50).

**Required scope**: `user-library-modify`.

**API endpoint**: [`PUT /v1/me/episodes`](../api/episodes.md#save-episodes-for-current-user)

**Example**:

```bash
spotify episodes save --ids 512ojhOuo1ktJprKbVcKyQ
```

---

## `spotify episodes unsave`

Remove episodes from the current user's library.

**Args**: none.

**Options**:

- `--ids <ids>` — **required.** Comma-separated Spotify episode IDs (max 50).

**Required scope**: `user-library-modify`.

**API endpoint**: [`DELETE /v1/me/episodes`](../api/episodes.md#remove-users-saved-episodes)

**Example**:

```bash
spotify episodes unsave --ids 512ojhOuo1ktJprKbVcKyQ
```

---

## `spotify episodes saved-contains`

Check whether episodes are saved to the current user's library. Result array mirrors input order.

**Args**: none.

**Options**:

- `--ids <ids>` — **required.** Comma-separated Spotify episode IDs (max 50).

**Required scope**: `user-library-read`.

**API endpoint**: [`GET /v1/me/episodes/contains`](../api/episodes.md#check-users-saved-episodes)

**Example**:

```bash
spotify episodes saved-contains --ids 512ojhOuo1ktJprKbVcKyQ,77o6BIVlYM3msb4MMIL1jH
```
