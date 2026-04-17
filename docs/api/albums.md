# Albums

Snapshot date: **2026-04-17**
Source: https://developer.spotify.com/documentation/web-api/reference/#/operations/albums

All paths are prefixed with `https://api.spotify.com`.

---

### Get Album
- **Method**: `GET`
- **Path**: `/v1/albums/{id}`
- **OAuth**: app or user token
- **Required scopes**: — (none)
- **Path params**: `id` (string, Spotify album ID)
- **Query params**: `market` (optional, ISO 3166-1 alpha-2)
- **Request body**: —
- **Response**: `AlbumObject` — top-level fields: `album_type`, `total_tracks`, `available_markets`, `external_urls`, `href`, `id`, `images`, `name`, `release_date`, `release_date_precision`, `restrictions`, `type`, `uri`, `artists`, `tracks` (paged `SimplifiedTrackObject`), `copyrights`, `external_ids`, `genres`, `label`, `popularity`.
- **Example**:
  `GET /v1/albums/4aawyAB9vmqN3uQ7FjRGTy?market=US`
- **Source**: https://developer.spotify.com/documentation/web-api/reference/get-an-album

---

### Get Several Albums
- **Method**: `GET`
- **Path**: `/v1/albums`
- **OAuth**: app or user token
- **Required scopes**: —
- **Path params**: —
- **Query params**: `ids` (required, comma-separated, max 20), `market` (optional)
- **Request body**: —
- **Response**: `{ albums: AlbumObject[] }` — null entries for unknown/unavailable IDs.
- **Example**:
  `GET /v1/albums?ids=382ObEPsp2rxGrnsizN5TX,1A2GTWGtFfWp7KSQTwWOyo,2noRn2Aes5aoNVsU6iWThc&market=US`
- **Source**: https://developer.spotify.com/documentation/web-api/reference/get-multiple-albums

---

### Get Album Tracks
- **Method**: `GET`
- **Path**: `/v1/albums/{id}/tracks`
- **OAuth**: app or user token
- **Required scopes**: —
- **Path params**: `id` (string)
- **Query params**: `market` (optional), `limit` (1–50, default 20), `offset` (default 0)
- **Request body**: —
- **Response**: `Paging<SimplifiedTrackObject>` — `href`, `limit`, `next`, `offset`, `previous`, `total`, `items[]`.
- **Example**:
  `GET /v1/albums/4aawyAB9vmqN3uQ7FjRGTy/tracks?market=US&limit=20&offset=0`
- **Source**: https://developer.spotify.com/documentation/web-api/reference/get-an-albums-tracks

---

### Get User's Saved Albums
- **Method**: `GET`
- **Path**: `/v1/me/albums`
- **OAuth**: user token
- **Required scopes**: `user-library-read`
- **Path params**: —
- **Query params**: `limit` (1–50, default 20), `offset` (default 0), `market` (optional)
- **Request body**: —
- **Response**: `Paging<SavedAlbumObject>` — each item has `added_at` (ISO 8601) + `album: AlbumObject`.
- **Example**:
  `GET /v1/me/albums?limit=20&offset=0&market=US`
- **Source**: https://developer.spotify.com/documentation/web-api/reference/get-users-saved-albums

---

### Save Albums for Current User
- **Method**: `PUT`
- **Path**: `/v1/me/albums`
- **OAuth**: user token
- **Required scopes**: `user-library-modify`
- **Path params**: —
- **Query params**: `ids` (required, comma-separated, max 20)
- **Request body**: Alternative form — JSON `{ "ids": string[] }` (max 50). Query-string IDs take precedence over body IDs.
- **Response**: `200 OK`, empty body.
- **Example**:
  `PUT /v1/me/albums?ids=382ObEPsp2rxGrnsizN5TX,1A2GTWGtFfWp7KSQTwWOyo`
- **Source**: https://developer.spotify.com/documentation/web-api/reference/save-albums-user

---

### Remove User's Saved Albums
- **Method**: `DELETE`
- **Path**: `/v1/me/albums`
- **OAuth**: user token
- **Required scopes**: `user-library-modify`
- **Path params**: —
- **Query params**: `ids` (required, comma-separated, max 20)
- **Request body**: Optional JSON `{ "ids": string[] }` (max 50). Query-string IDs take precedence.
- **Response**: `200 OK`, empty body.
- **Example**:
  `DELETE /v1/me/albums?ids=382ObEPsp2rxGrnsizN5TX,1A2GTWGtFfWp7KSQTwWOyo`
- **Source**: https://developer.spotify.com/documentation/web-api/reference/remove-albums-user

---

### Check User's Saved Albums
- **Method**: `GET`
- **Path**: `/v1/me/albums/contains`
- **OAuth**: user token
- **Required scopes**: `user-library-read`
- **Path params**: —
- **Query params**: `ids` (required, comma-separated, max 20)
- **Request body**: —
- **Response**: `boolean[]` — same order as `ids`.
- **Example**:
  `GET /v1/me/albums/contains?ids=382ObEPsp2rxGrnsizN5TX,1A2GTWGtFfWp7KSQTwWOyo`
- **Source**: https://developer.spotify.com/documentation/web-api/reference/check-users-saved-albums

---

### Get New Releases
- **Method**: `GET`
- **Path**: `/v1/browse/new-releases`
- **OAuth**: app or user token
- **Required scopes**: —
- **Path params**: —
- **Query params**: `limit` (1–50, default 20), `offset` (default 0)
- **Request body**: —
- **Response**: `{ albums: Paging<SimplifiedAlbumObject> }`.
- **Example**:
  `GET /v1/browse/new-releases?limit=20&offset=0`
- **Source**: https://developer.spotify.com/documentation/web-api/reference/get-new-releases
