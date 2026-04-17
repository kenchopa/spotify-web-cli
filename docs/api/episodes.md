# Episodes

Snapshot date: **2026-04-17**
Source: https://developer.spotify.com/documentation/web-api/reference/#/operations/episodes

All paths are prefixed with `https://api.spotify.com`.

---

### Get Episode
- **Method**: `GET`
- **Path**: `/v1/episodes/{id}`
- **OAuth**: user token
- **Required scopes**: `user-read-playback-position` (required by docs for `resume_point`)
- **Path params**: `id` (string, Spotify episode ID)
- **Query params**: `market` (optional)
- **Request body**: —
- **Response**: `EpisodeObject` — `audio_preview_url`, `description`, `html_description`, `duration_ms`, `explicit`, `external_urls`, `href`, `id`, `images`, `is_externally_hosted`, `is_playable`, `languages`, `name`, `release_date`, `release_date_precision`, `resume_point`, `type`, `uri`, `restrictions`, `show`. (`language` is deprecated; use `languages`.)
- **Example**:
  `GET /v1/episodes/512ojhOuo1ktJprKbVcKyQ?market=US`
- **Source**: https://developer.spotify.com/documentation/web-api/reference/get-an-episode

---

### Get Several Episodes
- **Method**: `GET`
- **Path**: `/v1/episodes`
- **OAuth**: user token
- **Required scopes**: `user-read-playback-position`
- **Path params**: —
- **Query params**: `ids` (required, comma-separated, max 50), `market` (optional)
- **Request body**: —
- **Response**: `{ episodes: EpisodeObject[] }`.
- **Example**:
  `GET /v1/episodes?ids=77o6BIVlYM3msb4MMIL1jH,0Q86acNRm6V9GYx55SXKwf&market=US`
- **Source**: https://developer.spotify.com/documentation/web-api/reference/get-multiple-episodes

---

### Get User's Saved Episodes
- **Method**: `GET`
- **Path**: `/v1/me/episodes`
- **OAuth**: user token
- **Required scopes**: `user-library-read`, `user-read-playback-position`
- **Path params**: —
- **Query params**: `market` (optional), `limit` (1–50, default 20), `offset` (default 0)
- **Request body**: —
- **Response**: `Paging<SavedEpisodeObject>`.
- **Example**:
  `GET /v1/me/episodes?limit=20&offset=0&market=US`
- **Source**: https://developer.spotify.com/documentation/web-api/reference/get-users-saved-episodes

---

### Save Episodes for Current User
- **Method**: `PUT`
- **Path**: `/v1/me/episodes`
- **OAuth**: user token
- **Required scopes**: `user-library-modify`
- **Path params**: —
- **Query params**: `ids` (required, comma-separated, max 50)
- **Request body**: Alternative form — JSON `{ "ids": string[] }` (max 50). Query-string IDs take precedence.
- **Response**: `200 OK`, empty body.
- **Example**:
  `PUT /v1/me/episodes?ids=77o6BIVlYM3msb4MMIL1jH,0Q86acNRm6V9GYx55SXKwf`
- **Source**: https://developer.spotify.com/documentation/web-api/reference/save-episodes-user

---

### Remove User's Saved Episodes
- **Method**: `DELETE`
- **Path**: `/v1/me/episodes`
- **OAuth**: user token
- **Required scopes**: `user-library-modify`
- **Path params**: —
- **Query params**: `ids` (required, comma-separated, max 50)
- **Request body**: Optional JSON `{ "ids": string[] }` (max 50). Query-string IDs take precedence.
- **Response**: `200 OK`, empty body.
- **Example**:
  `DELETE /v1/me/episodes?ids=77o6BIVlYM3msb4MMIL1jH,0Q86acNRm6V9GYx55SXKwf`
- **Source**: https://developer.spotify.com/documentation/web-api/reference/remove-episodes-user

---

### Check User's Saved Episodes
- **Method**: `GET`
- **Path**: `/v1/me/episodes/contains`
- **OAuth**: user token
- **Required scopes**: `user-library-read`
- **Path params**: —
- **Query params**: `ids` (required, comma-separated, max 50)
- **Request body**: —
- **Response**: `boolean[]`.
- **Example**:
  `GET /v1/me/episodes/contains?ids=77o6BIVlYM3msb4MMIL1jH,0Q86acNRm6V9GYx55SXKwf`
- **Source**: https://developer.spotify.com/documentation/web-api/reference/check-users-saved-episodes
