# Users (Profile, Follow, Personalization)

Snapshot date: **2026-04-17**
Source: https://developer.spotify.com/documentation/web-api/reference/#/operations/users

All paths are prefixed with `https://api.spotify.com`.

This group combines Users' Profile endpoints, Follow endpoints, and Personalization endpoints (top items, recently played lives under [`player.md`](./player.md)).

---

### Get Current User's Profile
- **Method**: `GET`
- **Path**: `/v1/me`
- **OAuth**: user token
- **Required scopes**: `user-read-private` (subscription details), `user-read-email` (email only if requested)
- **Path params**: —
- **Query params**: —
- **Request body**: —
- **Response**: `PrivateUserObject` — `country` (deprecated), `display_name`, `email` (deprecated), `explicit_content` (`{ filter_enabled, filter_locked }`), `external_urls`, `followers` (deprecated), `href`, `id`, `images`, `product` (deprecated — premium/free/open), `type`, `uri`.
- **Example**:
  `GET /v1/me`
- **Source**: https://developer.spotify.com/documentation/web-api/reference/get-current-users-profile

---

### Get User's Top Items
- **Method**: `GET`
- **Path**: `/v1/me/top/{type}`
- **OAuth**: user token
- **Required scopes**: `user-top-read`
- **Path params**: `type` (required — `artists` | `tracks`)
- **Query params**:
  - `time_range` (optional — `long_term` (~1 year), `medium_term` (~6 months, default), `short_term` (~4 weeks))
  - `limit` (1–50, default 20)
  - `offset` (default 0)
- **Request body**: —
- **Response**: `Paging<ArtistObject | TrackObject>` depending on `type`.
- **Example**:
  `GET /v1/me/top/tracks?time_range=medium_term&limit=20&offset=0`
- **Source**: https://developer.spotify.com/documentation/web-api/reference/get-users-top-artists-and-tracks

---

### Get User's Profile
- **Method**: `GET`
- **Path**: `/v1/users/{user_id}`
- **OAuth**: app or user token
- **Required scopes**: —
- **Path params**: `user_id` (string, Spotify user ID)
- **Query params**: —
- **Request body**: —
- **Response**: `PublicUserObject` — `display_name`, `external_urls`, `followers` (deprecated), `href`, `id`, `images`, `type`, `uri`.
- **Example**:
  `GET /v1/users/smedjan`
- **Source**: https://developer.spotify.com/documentation/web-api/reference/get-users-profile

---

### Follow Playlist
- **Method**: `PUT`
- **Path**: `/v1/playlists/{playlist_id}/followers`
- **OAuth**: user token
- **Required scopes**: `playlist-modify-public` (for public follow), `playlist-modify-private` (for private follow)
- **Path params**: `playlist_id` (string)
- **Query params**: —
- **Request body**: JSON `{ "public"?: boolean }` — defaults to `true`.
- **Response**: `200 OK`, empty body.
- **Example**:
  `PUT /v1/playlists/3cEYpjA9oz9GiPac4AsH4n/followers  body={"public":false}`
- **Source**: https://developer.spotify.com/documentation/web-api/reference/follow-playlist

---

### Unfollow Playlist
- **Method**: `DELETE`
- **Path**: `/v1/playlists/{playlist_id}/followers`
- **OAuth**: user token
- **Required scopes**: `playlist-modify-public`, `playlist-modify-private`
- **Path params**: `playlist_id` (string)
- **Query params**: —
- **Request body**: —
- **Response**: `200 OK`, empty body.
- **Example**:
  `DELETE /v1/playlists/3cEYpjA9oz9GiPac4AsH4n/followers`
- **Source**: https://developer.spotify.com/documentation/web-api/reference/unfollow-playlist

---

### Get Followed Artists
- **Method**: `GET`
- **Path**: `/v1/me/following`
- **OAuth**: user token
- **Required scopes**: `user-follow-read`
- **Path params**: —
- **Query params**: `type` (required, currently only `artist`), `after` (optional, cursor — last artist ID of previous page), `limit` (1–50, default 20)
- **Request body**: —
- **Response**: `{ artists: CursorPaging<ArtistObject> }`.
- **Example**:
  `GET /v1/me/following?type=artist&limit=20&after=0I2XqVXqHScXjHhk6AYYRe`
- **Source**: https://developer.spotify.com/documentation/web-api/reference/get-followed

---

### Follow Artists or Users
- **Method**: `PUT`
- **Path**: `/v1/me/following`
- **OAuth**: user token
- **Required scopes**: `user-follow-modify`
- **Path params**: —
- **Query params**: `type` (required — `artist` | `user`), `ids` (required, comma-separated, max 50)
- **Request body**: Optional JSON `{ "ids": string[] }` (max 50). Query-string IDs take precedence.
- **Response**: `204 No Content`.
- **Example**:
  `PUT /v1/me/following?type=artist&ids=2CIMQHirSU0MQqyYHq0eOx,57dN52uHvrHOxijzpIgu3E`
- **Source**: https://developer.spotify.com/documentation/web-api/reference/follow-artists-users

---

### Unfollow Artists or Users
- **Method**: `DELETE`
- **Path**: `/v1/me/following`
- **OAuth**: user token
- **Required scopes**: `user-follow-modify`
- **Path params**: —
- **Query params**: `type` (required — `artist` | `user`), `ids` (required, comma-separated, max 50)
- **Request body**: Optional JSON `{ "ids": string[] }` (max 50). Query-string IDs take precedence.
- **Response**: `204 No Content`.
- **Example**:
  `DELETE /v1/me/following?type=artist&ids=74ASZWbe4lXaubB36ztrGX,08td7MxkoHQkXnWAYD8d6Q`
- **Source**: https://developer.spotify.com/documentation/web-api/reference/unfollow-artists-users

---

### Check If Current User Follows Artists or Users
- **Method**: `GET`
- **Path**: `/v1/me/following/contains`
- **OAuth**: user token
- **Required scopes**: `user-follow-read`
- **Path params**: —
- **Query params**: `type` (required — `artist` | `user`), `ids` (required, comma-separated, max 50)
- **Request body**: —
- **Response**: `boolean[]`.
- **Example**:
  `GET /v1/me/following/contains?type=artist&ids=74ASZWbe4lXaubB36ztrGX,08td7MxkoHQkXnWAYD8d6Q`
- **Source**: https://developer.spotify.com/documentation/web-api/reference/check-current-user-follows

---

### Check If Users Follow Playlist — DEPRECATED
- **Method**: `GET`
- **Path**: `/v1/playlists/{playlist_id}/followers/contains`
- **OAuth**: user token
- **Required scopes**: —
- **Path params**: `playlist_id` (string)
- **Query params**: `ids` (required — single Spotify user ID; the legacy multi-user form is gone)
- **Request body**: —
- **Response**: `boolean[]` of length 1.
- **Status**: Deprecated on the docs page. Included for completeness; see `README.md` for the CLI decision.
- **Example**:
  `GET /v1/playlists/3cEYpjA9oz9GiPac4AsH4n/followers/contains?ids=jmperezperez`
- **Source**: https://developer.spotify.com/documentation/web-api/reference/check-if-user-follows-playlist
