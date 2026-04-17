# Playlists

Snapshot date: **2026-04-17**
Source: https://developer.spotify.com/documentation/web-api/reference/#/operations/playlists

All paths are prefixed with `https://api.spotify.com`.

---

### Get Playlist
- **Method**: `GET`
- **Path**: `/v1/playlists/{playlist_id}`
- **OAuth**: user token (for private playlists) or app token (for public)
- **Required scopes**: none for public playlists; `playlist-read-private` to read a private playlist the user owns; `playlist-read-collaborative` for collaborative playlists the user is a member of.
- **Path params**: `playlist_id` (string)
- **Query params**: `market` (optional), `fields` (optional, dot-path filter e.g. `items(track(name,uri))`), `additional_types` (optional, comma-separated)
- **Request body**: —
- **Response**: `PlaylistObject` — `collaborative`, `description`, `external_urls`, `followers`, `href`, `id`, `images`, `name`, `owner`, `public`, `snapshot_id`, `tracks` (paged `PlaylistTrackObject`), `type`, `uri`.
- **Example**:
  `GET /v1/playlists/3cEYpjA9oz9GiPac4AsH4n?market=US&fields=name,owner(display_name),tracks.items(track(name,uri))`
- **Source**: https://developer.spotify.com/documentation/web-api/reference/get-playlist

---

### Change Playlist Details
- **Method**: `PUT`
- **Path**: `/v1/playlists/{playlist_id}`
- **OAuth**: user token
- **Required scopes**: `playlist-modify-public` (for public playlists), `playlist-modify-private` (for private playlists)
- **Path params**: `playlist_id` (string)
- **Query params**: —
- **Request body**: JSON (all optional):
  - `name` (string)
  - `public` (boolean)
  - `collaborative` (boolean — requires `public=false`)
  - `description` (string)
- **Response**: `200 OK`, empty body.
- **Example**:
  `PUT /v1/playlists/3cEYpjA9oz9GiPac4AsH4n  body={"name":"New title","description":"desc"}`
- **Source**: https://developer.spotify.com/documentation/web-api/reference/change-playlist-details

---

### Get Playlist Items
- **Method**: `GET`
- **Path**: `/v1/playlists/{playlist_id}/tracks`
- **OAuth**: user token
- **Required scopes**: `playlist-read-private` (for private), none for public.
- **Path params**: `playlist_id` (string)
- **Query params**: `market` (optional), `fields` (optional), `limit` (1–50, default 20), `offset` (default 0), `additional_types` (optional — `track`, `episode`)
- **Request body**: —
- **Response**: `Paging<PlaylistTrackObject>`.
- **Note on path**: The reference page sometimes renders `/v1/playlists/{id}/items`, but the canonical API path is `/v1/playlists/{id}/tracks`. Both currently route to the same handler; the `/tracks` form is the long-standing one.
- **Example**:
  `GET /v1/playlists/3cEYpjA9oz9GiPac4AsH4n/tracks?limit=20&offset=0&market=US`
- **Source**: https://developer.spotify.com/documentation/web-api/reference/get-playlists-items

---

### Update Playlist Items (reorder / replace)
- **Method**: `PUT`
- **Path**: `/v1/playlists/{playlist_id}/tracks`
- **OAuth**: user token
- **Required scopes**: `playlist-modify-public`, `playlist-modify-private`
- **Path params**: `playlist_id` (string)
- **Query params**: `uris` (optional, comma-separated, max 100) — when present, replaces all playlist items.
- **Request body**: JSON — either replace mode `{ "uris": string[] }` OR reorder mode `{ "range_start": int, "insert_before": int, "range_length"?: int, "snapshot_id"?: string }`.
- **Response**: `{ snapshot_id: string }`.
- **Example**:
  `PUT /v1/playlists/3cEYpjA9oz9GiPac4AsH4n/tracks  body={"range_start":1,"insert_before":3,"range_length":2}`
- **Source**: https://developer.spotify.com/documentation/web-api/reference/reorder-or-replace-playlists-items

---

### Add Items to Playlist
- **Method**: `POST`
- **Path**: `/v1/playlists/{playlist_id}/tracks`
- **OAuth**: user token
- **Required scopes**: `playlist-modify-public`, `playlist-modify-private`
- **Path params**: `playlist_id` (string)
- **Query params**: `position` (optional, int, zero-based), `uris` (optional, comma-separated, max 100)
- **Request body**: JSON `{ "uris": string[], "position"?: int }` (max 100 URIs). Body takes precedence; use one or the other consistently.
- **Response**: `201 Created`, `{ snapshot_id: string }`.
- **Example**:
  `POST /v1/playlists/3cEYpjA9oz9GiPac4AsH4n/tracks  body={"uris":["spotify:track:4iV5W9uYEdYUVa79Axb7Rh"],"position":0}`
- **Source**: https://developer.spotify.com/documentation/web-api/reference/add-items-to-playlist

---

### Remove Playlist Items
- **Method**: `DELETE`
- **Path**: `/v1/playlists/{playlist_id}/tracks`
- **OAuth**: user token
- **Required scopes**: `playlist-modify-public`, `playlist-modify-private`
- **Path params**: `playlist_id` (string)
- **Query params**: —
- **Request body**: JSON `{ "tracks": [{ "uri": string }], "snapshot_id"?: string }` — up to 100 entries per call.
- **Response**: `{ snapshot_id: string }`.
- **Example**:
  `DELETE /v1/playlists/3cEYpjA9oz9GiPac4AsH4n/tracks  body={"tracks":[{"uri":"spotify:track:4iV5W9uYEdYUVa79Axb7Rh"}]}`
- **Source**: https://developer.spotify.com/documentation/web-api/reference/remove-items-playlist

---

### Get Current User's Playlists
- **Method**: `GET`
- **Path**: `/v1/me/playlists`
- **OAuth**: user token
- **Required scopes**: `playlist-read-private`
- **Path params**: —
- **Query params**: `limit` (1–50, default 20), `offset` (default 0, max 100000)
- **Request body**: —
- **Response**: `Paging<SimplifiedPlaylistObject>`.
- **Example**:
  `GET /v1/me/playlists?limit=20&offset=0`
- **Source**: https://developer.spotify.com/documentation/web-api/reference/get-a-list-of-current-users-playlists

---

### Get User's Playlists
- **Method**: `GET`
- **Path**: `/v1/users/{user_id}/playlists`
- **OAuth**: user token
- **Required scopes**: `playlist-read-private`, `playlist-read-collaborative`
- **Path params**: `user_id` (string, Spotify user ID)
- **Query params**: `limit` (1–50, default 20), `offset` (default 0, max 100000)
- **Request body**: —
- **Response**: `Paging<SimplifiedPlaylistObject>`.
- **Example**:
  `GET /v1/users/smedjan/playlists?limit=20&offset=0`
- **Source**: https://developer.spotify.com/documentation/web-api/reference/get-list-users-playlists

---

### Create Playlist
- **Method**: `POST`
- **Path**: `/v1/users/{user_id}/playlists`
- **OAuth**: user token
- **Required scopes**: `playlist-modify-public` (for `public=true`), `playlist-modify-private` (for `public=false`)
- **Path params**: `user_id` (string) — must be the authenticated user's own ID.
- **Query params**: —
- **Request body**: JSON `{ "name": string, "public"?: boolean, "collaborative"?: boolean, "description"?: string }`. `name` is required; `public` defaults to `true`; `collaborative` defaults to `false` and requires `public=false`.
- **Response**: `201 Created`, `PlaylistObject`.
- **Note**: The current docs page also advertises `POST /v1/me/playlists` as an alias. Prefer `/v1/users/{user_id}/playlists` because it's the long-standing canonical path and unambiguously identifies the owner.
- **Example**:
  `POST /v1/users/smedjan/playlists  body={"name":"My Playlist","public":false,"description":"Created by CLI"}`
- **Sources**:
  - https://developer.spotify.com/documentation/web-api/reference/create-playlist
  - https://developer.spotify.com/documentation/web-api/reference/create-playlist-for-user

---

### Get Featured Playlists
- **Method**: `GET`
- **Path**: `/v1/browse/featured-playlists`
- **OAuth**: app or user token
- **Required scopes**: —
- **Path params**: —
- **Query params**: `locale` (optional), `limit` (1–50, default 20), `offset` (default 0)
- **Request body**: —
- **Response**: `{ message: string, playlists: Paging<SimplifiedPlaylistObject> }`.
- **Status**: flagged as deprecated on the docs page. See `README.md` → "Deprecated endpoints".
- **Example**:
  `GET /v1/browse/featured-playlists?locale=en_US&limit=20&offset=0`
- **Source**: https://developer.spotify.com/documentation/web-api/reference/get-featured-playlists

---

### Get Category's Playlists
- **Method**: `GET`
- **Path**: `/v1/browse/categories/{category_id}/playlists`
- **OAuth**: app or user token
- **Required scopes**: —
- **Path params**: `category_id` (string, e.g. `dinner`)
- **Query params**: `limit` (1–50, default 20), `offset` (default 0)
- **Request body**: —
- **Response**: `{ message: string, playlists: Paging<SimplifiedPlaylistObject> }`.
- **Status**: flagged as deprecated on the docs page. See `README.md` → "Deprecated endpoints".
- **Example**:
  `GET /v1/browse/categories/dinner/playlists?limit=20&offset=0`
- **Source**: https://developer.spotify.com/documentation/web-api/reference/get-a-categories-playlists

---

### Get Playlist Cover Image
- **Method**: `GET`
- **Path**: `/v1/playlists/{playlist_id}/images`
- **OAuth**: user token (or app token for public playlists)
- **Required scopes**: —
- **Path params**: `playlist_id` (string)
- **Query params**: —
- **Request body**: —
- **Response**: `ImageObject[]` — each `{ url, height, width }`.
- **Example**:
  `GET /v1/playlists/3cEYpjA9oz9GiPac4AsH4n/images`
- **Source**: https://developer.spotify.com/documentation/web-api/reference/get-playlist-cover

---

### Add Custom Playlist Cover Image
- **Method**: `PUT`
- **Path**: `/v1/playlists/{playlist_id}/images`
- **OAuth**: user token
- **Required scopes**: `ugc-image-upload`, `playlist-modify-public`, `playlist-modify-private`
- **Path params**: `playlist_id` (string)
- **Query params**: —
- **Request body**: Base64-encoded JPEG bytes. `Content-Type: image/jpeg`. Max 256 KB payload.
- **Response**: `202 Accepted`, empty body.
- **Example**:
  `PUT /v1/playlists/3cEYpjA9oz9GiPac4AsH4n/images  headers={Content-Type: image/jpeg}  body=<base64 JPEG>`
- **Source**: https://developer.spotify.com/documentation/web-api/reference/upload-custom-playlist-cover
