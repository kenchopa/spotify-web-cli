# `spotify audiobooks`

Work with Spotify audiobooks — catalog, chapters, and the saved library.

Back to [command index](./README.md).

---

## `spotify audiobooks get <id>`

Retrieve a single audiobook by Spotify ID.

**Args**:

- `<id>` — Spotify audiobook ID.

**Options**:

- `--market <code>` — ISO 3166-1 alpha-2 market code.

**Required scope**: public endpoint.

**API endpoint**: [`GET /v1/audiobooks/{id}`](../api/audiobooks.md#get-audiobook)

**Example**:

```bash
spotify audiobooks get 7iHfbu1YPACw6oZPAFJtqe --market US
```

---

## `spotify audiobooks get-several`

Retrieve up to 50 audiobooks in a single call.

**Args**: none.

**Options**:

- `--ids <ids>` — **required.** Comma-separated Spotify audiobook IDs (max 50).
- `--market <code>` — ISO 3166-1 alpha-2 market code.

**Required scope**: public endpoint.

**API endpoint**: [`GET /v1/audiobooks`](../api/audiobooks.md#get-several-audiobooks)

**Example**:

```bash
spotify audiobooks get-several --ids 7iHfbu1YPACw6oZPAFJtqe,18yVqkdbdRvS24c0Ilj2ci
```

---

## `spotify audiobooks chapters <id>`

List the chapters of a single audiobook.

**Args**:

- `<id>` — Spotify audiobook ID.

**Options**:

- `--market <code>` — ISO 3166-1 alpha-2 market code.
- `--limit <n>` — items per page (1-50, default 20).
- `--offset <n>` — page offset (default 0).

**Required scope**: public endpoint.

**API endpoint**: [`GET /v1/audiobooks/{id}/chapters`](../api/audiobooks.md#get-audiobook-chapters)

**Example**:

```bash
spotify audiobooks chapters 7iHfbu1YPACw6oZPAFJtqe --limit 50
```

Sample response shape: `Paging<SimplifiedChapterObject>`.

---

## `spotify audiobooks saved`

List the current user's saved audiobooks.

**Args**: none.

**Options**:

- `--limit <n>` — items per page (1-50, default 20).
- `--offset <n>` — page offset (default 0).

**Required scope**: `user-library-read`.

**API endpoint**: [`GET /v1/me/audiobooks`](../api/audiobooks.md#get-users-saved-audiobooks)

**Example**:

```bash
spotify audiobooks saved
```

---

## `spotify audiobooks save`

Save audiobooks to the current user's library.

**Args**: none.

**Options**:

- `--ids <ids>` — **required.** Comma-separated Spotify audiobook IDs (max 50).

**Required scope**: `user-library-modify`.

**API endpoint**: [`PUT /v1/me/audiobooks`](../api/audiobooks.md#save-audiobooks-for-current-user)

**Example**:

```bash
spotify audiobooks save --ids 7iHfbu1YPACw6oZPAFJtqe
```

---

## `spotify audiobooks unsave`

Remove audiobooks from the current user's library.

**Args**: none.

**Options**:

- `--ids <ids>` — **required.** Comma-separated Spotify audiobook IDs (max 50).

**Required scope**: `user-library-modify`.

**API endpoint**: [`DELETE /v1/me/audiobooks`](../api/audiobooks.md#remove-users-saved-audiobooks)

**Example**:

```bash
spotify audiobooks unsave --ids 7iHfbu1YPACw6oZPAFJtqe
```

---

## `spotify audiobooks saved-contains`

Check whether audiobooks are saved to the current user's library. Result array mirrors input order.

**Args**: none.

**Options**:

- `--ids <ids>` — **required.** Comma-separated Spotify audiobook IDs (max 50).

**Required scope**: `user-library-read`.

**API endpoint**: [`GET /v1/me/audiobooks/contains`](../api/audiobooks.md#check-users-saved-audiobooks)

**Example**:

```bash
spotify audiobooks saved-contains --ids 7iHfbu1YPACw6oZPAFJtqe,18yVqkdbdRvS24c0Ilj2ci
```
