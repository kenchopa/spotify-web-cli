# Audiobooks

Snapshot date: **2026-04-17**
Source: https://developer.spotify.com/documentation/web-api/reference/#/operations/audiobooks

All paths are prefixed with `https://api.spotify.com`.
Audiobook content is available only in US, UK, Canada, Ireland, New Zealand, and Australia.

---

### Get Audiobook
- **Method**: `GET`
- **Path**: `/v1/audiobooks/{id}`
- **OAuth**: app or user token
- **Required scopes**: —
- **Path params**: `id` (string, Spotify audiobook ID)
- **Query params**: `market` (optional)
- **Request body**: —
- **Response**: `AudiobookObject` — `authors`, `available_markets`, `copyrights`, `description`, `html_description`, `edition`, `explicit`, `external_urls`, `href`, `id`, `images`, `languages`, `media_type`, `name`, `narrators`, `publisher`, `type`, `uri`, `total_chapters`, `chapters` (paged `SimplifiedChapterObject`).
- **Example**:
  `GET /v1/audiobooks/7iHfbu1YPACw6oZPAFJtqe?market=US`
- **Source**: https://developer.spotify.com/documentation/web-api/reference/get-an-audiobook

---

### Get Several Audiobooks
- **Method**: `GET`
- **Path**: `/v1/audiobooks`
- **OAuth**: app or user token
- **Required scopes**: —
- **Path params**: —
- **Query params**: `ids` (required, comma-separated, max 50), `market` (optional)
- **Request body**: —
- **Response**: `{ audiobooks: AudiobookObject[] }`.
- **Example**:
  `GET /v1/audiobooks?ids=18yVqkdbdRvS24c0Ilj2ci,1HGw3J3NxZO1TP1BTtVhpZ&market=US`
- **Source**: https://developer.spotify.com/documentation/web-api/reference/get-multiple-audiobooks

---

### Get Audiobook Chapters
- **Method**: `GET`
- **Path**: `/v1/audiobooks/{id}/chapters`
- **OAuth**: app or user token
- **Required scopes**: —
- **Path params**: `id` (string)
- **Query params**: `market` (optional), `limit` (1–50, default 20), `offset` (default 0)
- **Request body**: —
- **Response**: `Paging<SimplifiedChapterObject>`.
- **Example**:
  `GET /v1/audiobooks/7iHfbu1YPACw6oZPAFJtqe/chapters?market=US&limit=20&offset=0`
- **Source**: https://developer.spotify.com/documentation/web-api/reference/get-audiobook-chapters

---

### Get User's Saved Audiobooks
- **Method**: `GET`
- **Path**: `/v1/me/audiobooks`
- **OAuth**: user token
- **Required scopes**: `user-library-read`
- **Path params**: —
- **Query params**: `limit` (1–50, default 20), `offset` (default 0)
- **Request body**: —
- **Response**: `Paging<SimplifiedAudiobookObject>`.
- **Example**:
  `GET /v1/me/audiobooks?limit=20&offset=0`
- **Source**: https://developer.spotify.com/documentation/web-api/reference/get-users-saved-audiobooks

---

### Save Audiobooks for Current User
- **Method**: `PUT`
- **Path**: `/v1/me/audiobooks`
- **OAuth**: user token
- **Required scopes**: `user-library-modify`
- **Path params**: —
- **Query params**: `ids` (required, comma-separated, max 50)
- **Request body**: —
- **Response**: `200 OK`, empty body.
- **Example**:
  `PUT /v1/me/audiobooks?ids=18yVqkdbdRvS24c0Ilj2ci,1HGw3J3NxZO1TP1BTtVhpZ`
- **Source**: https://developer.spotify.com/documentation/web-api/reference/save-audiobooks-user

---

### Remove User's Saved Audiobooks
- **Method**: `DELETE`
- **Path**: `/v1/me/audiobooks`
- **OAuth**: user token
- **Required scopes**: `user-library-modify`
- **Path params**: —
- **Query params**: `ids` (required, comma-separated, max 50)
- **Request body**: —
- **Response**: `200 OK`, empty body.
- **Example**:
  `DELETE /v1/me/audiobooks?ids=18yVqkdbdRvS24c0Ilj2ci,1HGw3J3NxZO1TP1BTtVhpZ`
- **Source**: https://developer.spotify.com/documentation/web-api/reference/remove-audiobooks-user

---

### Check User's Saved Audiobooks
- **Method**: `GET`
- **Path**: `/v1/me/audiobooks/contains`
- **OAuth**: user token
- **Required scopes**: `user-library-read`
- **Path params**: —
- **Query params**: `ids` (required, comma-separated, max 50)
- **Request body**: —
- **Response**: `boolean[]`.
- **Example**:
  `GET /v1/me/audiobooks/contains?ids=18yVqkdbdRvS24c0Ilj2ci,1HGw3J3NxZO1TP1BTtVhpZ`
- **Source**: https://developer.spotify.com/documentation/web-api/reference/check-users-saved-audiobooks
