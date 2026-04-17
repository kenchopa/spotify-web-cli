# Tracks

Snapshot date: **2026-04-17**
Source: https://developer.spotify.com/documentation/web-api/reference/#/operations/tracks

All paths are prefixed with `https://api.spotify.com`.

**Deprecation note**: Several track-related endpoints (`/v1/audio-features*`, `/v1/audio-analysis/{id}`, `/v1/recommendations`) remain listed here for completeness but are flagged deprecated by Spotify. The CLI will NOT expose commands for them — see `README.md`.

---

### Get Track
- **Method**: `GET`
- **Path**: `/v1/tracks/{id}`
- **OAuth**: app or user token
- **Required scopes**: —
- **Path params**: `id` (string, Spotify track ID)
- **Query params**: `market` (optional)
- **Request body**: —
- **Response**: `TrackObject` — `album`, `artists`, `available_markets`, `disc_number`, `duration_ms`, `explicit`, `external_ids`, `external_urls`, `href`, `id`, `is_playable`, `linked_from`, `restrictions`, `name`, `popularity`, `preview_url` (**deprecated field — always `null` going forward**), `track_number`, `type`, `uri`, `is_local`.
- **Example**:
  `GET /v1/tracks/11dFghVXANMlKmJXsNCbNl?market=US`
- **Source**: https://developer.spotify.com/documentation/web-api/reference/get-track

---

### Get Several Tracks
- **Method**: `GET`
- **Path**: `/v1/tracks`
- **OAuth**: app or user token
- **Required scopes**: —
- **Path params**: —
- **Query params**: `ids` (required, comma-separated, max 50), `market` (optional)
- **Request body**: —
- **Response**: `{ tracks: TrackObject[] }`.
- **Example**:
  `GET /v1/tracks?ids=7ouMYWpwJ422jRcDASZB7P,4VqPOruhp5EdPBeR92t6lQ,2takcwOaAZWiXQijPHIx7B&market=US`
- **Source**: https://developer.spotify.com/documentation/web-api/reference/get-several-tracks

---

### Get User's Saved Tracks
- **Method**: `GET`
- **Path**: `/v1/me/tracks`
- **OAuth**: user token
- **Required scopes**: `user-library-read`
- **Path params**: —
- **Query params**: `market` (optional), `limit` (1–50, default 20), `offset` (default 0)
- **Request body**: —
- **Response**: `Paging<SavedTrackObject>` — each item `{ added_at, track: TrackObject }`.
- **Example**:
  `GET /v1/me/tracks?limit=20&offset=0&market=US`
- **Source**: https://developer.spotify.com/documentation/web-api/reference/get-users-saved-tracks

---

### Save Tracks for Current User
- **Method**: `PUT`
- **Path**: `/v1/me/tracks`
- **OAuth**: user token
- **Required scopes**: `user-library-modify`
- **Path params**: —
- **Query params**: `ids` (optional, comma-separated, max 50 — docs present this as an alternative)
- **Request body**: JSON — either `{ "ids": string[] }` (max 50) or `{ "timestamped_ids": [{ "id": string, "added_at": ISO8601 }] }` (max 50).
- **Response**: `200 OK`, empty body.
- **Example**:
  `PUT /v1/me/tracks  body={"ids":["7ouMYWpwJ422jRcDASZB7P","4VqPOruhp5EdPBeR92t6lQ"]}`
- **Source**: https://developer.spotify.com/documentation/web-api/reference/save-tracks-user

---

### Remove User's Saved Tracks
- **Method**: `DELETE`
- **Path**: `/v1/me/tracks`
- **OAuth**: user token
- **Required scopes**: `user-library-modify`
- **Path params**: —
- **Query params**: `ids` (required, comma-separated, max 50)
- **Request body**: Optional JSON `{ "ids": string[] }` (max 50). Query-string IDs take precedence.
- **Response**: `200 OK`, empty body.
- **Example**:
  `DELETE /v1/me/tracks?ids=7ouMYWpwJ422jRcDASZB7P,4VqPOruhp5EdPBeR92t6lQ`
- **Source**: https://developer.spotify.com/documentation/web-api/reference/remove-tracks-user

---

### Check User's Saved Tracks
- **Method**: `GET`
- **Path**: `/v1/me/tracks/contains`
- **OAuth**: user token
- **Required scopes**: `user-library-read`
- **Path params**: —
- **Query params**: `ids` (required, comma-separated, max 50)
- **Request body**: —
- **Response**: `boolean[]`.
- **Example**:
  `GET /v1/me/tracks/contains?ids=7ouMYWpwJ422jRcDASZB7P,4VqPOruhp5EdPBeR92t6lQ`
- **Source**: https://developer.spotify.com/documentation/web-api/reference/check-users-saved-tracks

---

### (DEPRECATED) Get Track's Audio Features
- **Method**: `GET`
- **Path**: `/v1/audio-features/{id}`
- **Status**: Deprecated — do NOT implement as a CLI command.
- **Required scopes**: —
- **Source**: https://developer.spotify.com/documentation/web-api/reference/get-audio-features

### (DEPRECATED) Get Several Tracks' Audio Features
- **Method**: `GET`
- **Path**: `/v1/audio-features`
- **Status**: Deprecated — do NOT implement.
- **Source**: https://developer.spotify.com/documentation/web-api/reference/get-several-audio-features

### (DEPRECATED) Get Track's Audio Analysis
- **Method**: `GET`
- **Path**: `/v1/audio-analysis/{id}`
- **Status**: Deprecated — do NOT implement.
- **Source**: https://developer.spotify.com/documentation/web-api/reference/get-audio-analysis

### (DEPRECATED) Get Recommendations
- **Method**: `GET`
- **Path**: `/v1/recommendations`
- **Status**: Still reachable, but deprecated guidance and explicit "no ML training" notice; do NOT implement.
- **Source**: https://developer.spotify.com/documentation/web-api/reference/get-recommendations
