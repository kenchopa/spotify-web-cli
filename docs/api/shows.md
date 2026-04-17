# Shows

Snapshot date: **2026-04-17**
Source: https://developer.spotify.com/documentation/web-api/reference/#/operations/shows

All paths are prefixed with `https://api.spotify.com`.

---

### Get Show
- **Method**: `GET`
- **Path**: `/v1/shows/{id}`
- **OAuth**: user token
- **Required scopes**: `user-read-playback-position`
- **Path params**: `id` (string, Spotify show ID)
- **Query params**: `market` (optional)
- **Request body**: —
- **Response**: `ShowObject` — `available_markets`, `copyrights`, `description`, `html_description`, `explicit`, `external_urls`, `href`, `id`, `images`, `is_externally_hosted`, `languages`, `media_type`, `name`, `publisher`, `type`, `uri`, `total_episodes`, `episodes` (paged `SimplifiedEpisodeObject`).
- **Example**:
  `GET /v1/shows/38bS44xjbVVZ3No3ByF1dJ?market=US`
- **Source**: https://developer.spotify.com/documentation/web-api/reference/get-a-show

---

### Get Several Shows
- **Method**: `GET`
- **Path**: `/v1/shows`
- **OAuth**: app or user token
- **Required scopes**: —
- **Path params**: —
- **Query params**: `ids` (required, comma-separated, max 50), `market` (optional)
- **Request body**: —
- **Response**: `{ shows: SimplifiedShowObject[] }`.
- **Example**:
  `GET /v1/shows?ids=5CfCWKI5pZ28U0uOzXkDHe,5as3aKmN2k11yfDDDSrvaZ&market=US`
- **Source**: https://developer.spotify.com/documentation/web-api/reference/get-multiple-shows

---

### Get Show Episodes
- **Method**: `GET`
- **Path**: `/v1/shows/{id}/episodes`
- **OAuth**: user token
- **Required scopes**: `user-read-playback-position`
- **Path params**: `id` (string)
- **Query params**: `market` (optional), `limit` (1–50, default 20), `offset` (default 0)
- **Request body**: —
- **Response**: `Paging<SimplifiedEpisodeObject>`.
- **Example**:
  `GET /v1/shows/38bS44xjbVVZ3No3ByF1dJ/episodes?market=US&limit=20&offset=0`
- **Source**: https://developer.spotify.com/documentation/web-api/reference/get-a-shows-episodes

---

### Get User's Saved Shows
- **Method**: `GET`
- **Path**: `/v1/me/shows`
- **OAuth**: user token
- **Required scopes**: `user-library-read`
- **Path params**: —
- **Query params**: `limit` (1–50, default 20), `offset` (default 0)
- **Request body**: —
- **Response**: `Paging<SavedShowObject>`.
- **Example**:
  `GET /v1/me/shows?limit=20&offset=0`
- **Source**: https://developer.spotify.com/documentation/web-api/reference/get-users-saved-shows

---

### Save Shows for Current User
- **Method**: `PUT`
- **Path**: `/v1/me/shows`
- **OAuth**: user token
- **Required scopes**: `user-library-modify`
- **Path params**: —
- **Query params**: `ids` (required, comma-separated, max 50)
- **Request body**: —
- **Response**: `200 OK`, empty body.
- **Example**:
  `PUT /v1/me/shows?ids=5CfCWKI5pZ28U0uOzXkDHe,5as3aKmN2k11yfDDDSrvaZ`
- **Source**: https://developer.spotify.com/documentation/web-api/reference/save-shows-user

---

### Remove User's Saved Shows
- **Method**: `DELETE`
- **Path**: `/v1/me/shows`
- **OAuth**: user token
- **Required scopes**: `user-library-modify`
- **Path params**: —
- **Query params**: `ids` (required, comma-separated, max 50), `market` (optional)
- **Request body**: —
- **Response**: `200 OK`, empty body.
- **Example**:
  `DELETE /v1/me/shows?ids=5CfCWKI5pZ28U0uOzXkDHe,5as3aKmN2k11yfDDDSrvaZ`
- **Source**: https://developer.spotify.com/documentation/web-api/reference/remove-shows-user

---

### Check User's Saved Shows
- **Method**: `GET`
- **Path**: `/v1/me/shows/contains`
- **OAuth**: user token
- **Required scopes**: `user-library-read`
- **Path params**: —
- **Query params**: `ids` (required, comma-separated, max 50)
- **Request body**: —
- **Response**: `boolean[]`.
- **Example**:
  `GET /v1/me/shows/contains?ids=5CfCWKI5pZ28U0uOzXkDHe,5as3aKmN2k11yfDDDSrvaZ`
- **Source**: https://developer.spotify.com/documentation/web-api/reference/check-users-saved-shows
