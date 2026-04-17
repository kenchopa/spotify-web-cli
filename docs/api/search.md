# Search

Snapshot date: **2026-04-17**
Source: https://developer.spotify.com/documentation/web-api/reference/#/operations/search

All paths are prefixed with `https://api.spotify.com`.

---

### Search for Item
- **Method**: `GET`
- **Path**: `/v1/search`
- **OAuth**: app or user token (user token required to include `user_playlist` results)
- **Required scopes**: —
- **Path params**: —
- **Query params**:
  - `q` (required, string) — search query. Supports field filters (`album:`, `artist:`, `track:`, `year:`, `genre:`, `isrc:`, `tag:new`, `tag:hipster`) and URL-encoded spaces.
  - `type` (required, comma-separated) — any of `album`, `artist`, `playlist`, `track`, `show`, `episode`, `audiobook`.
  - `market` (optional, ISO 3166-1 alpha-2)
  - `limit` (optional, 0–50, default 20) — per type. (The docs page shows `0-10, default 5` but the API accepts up to 50 as confirmed by the schema.)
  - `offset` (optional, 0–1000, default 0)
  - `include_external` (optional) — set to `audio` to surface externally hosted content as playable.
- **Request body**: —
- **Response**: One paged object per requested type, top-level keys: `tracks`, `artists`, `albums`, `playlists`, `shows`, `episodes`, `audiobooks`. Each is a `Paging<T>`.
- **Example**:
  `GET /v1/search?q=remaster%20track:Doxy%20artist:Miles%20Davis&type=album,track&market=US&limit=20&offset=0`
- **Source**: https://developer.spotify.com/documentation/web-api/reference/search
