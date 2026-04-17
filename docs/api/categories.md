# Categories

Snapshot date: **2026-04-17**
Source: https://developer.spotify.com/documentation/web-api/reference/#/operations/categories

All paths are prefixed with `https://api.spotify.com`.

**Deprecation note**: the Spotify docs show a deprecation badge on both endpoints in this group. They remain live and callable as of the snapshot date; flagged in `README.md` for the lead to decide whether to ship.

---

### Get Several Browse Categories
- **Method**: `GET`
- **Path**: `/v1/browse/categories`
- **OAuth**: app or user token
- **Required scopes**: —
- **Path params**: —
- **Query params**:
  - `locale` (optional) — e.g. `es_MX` (ISO 639-1 `_` ISO 3166-1 alpha-2). Defaults to American English.
  - `limit` (1–50, default 20)
  - `offset` (default 0)
- **Request body**: —
- **Response**: `{ categories: Paging<CategoryObject> }` — each `CategoryObject` has `href`, `icons[]`, `id`, `name`.
- **Example**:
  `GET /v1/browse/categories?locale=en_US&limit=20&offset=0`
- **Source**: https://developer.spotify.com/documentation/web-api/reference/get-categories

---

### Get Single Browse Category
- **Method**: `GET`
- **Path**: `/v1/browse/categories/{category_id}`
- **OAuth**: app or user token
- **Required scopes**: —
- **Path params**: `category_id` (string, e.g. `dinner`)
- **Query params**: `locale` (optional)
- **Request body**: —
- **Response**: `CategoryObject` — `href`, `icons[]`, `id`, `name`.
- **Example**:
  `GET /v1/browse/categories/dinner?locale=en_US`
- **Source**: https://developer.spotify.com/documentation/web-api/reference/get-a-category
