# Artists

Snapshot date: **2026-04-17**
Source: https://developer.spotify.com/documentation/web-api/reference/#/operations/artists

All paths are prefixed with `https://api.spotify.com`.

---

### Get Artist
- **Method**: `GET`
- **Path**: `/v1/artists/{id}`
- **OAuth**: app or user token
- **Required scopes**: —
- **Path params**: `id` (string, Spotify artist ID)
- **Query params**: —
- **Request body**: —
- **Response**: `ArtistObject` — `external_urls`, `followers`, `genres`, `href`, `id`, `images`, `name`, `popularity`, `type`, `uri`.
- **Example**:
  `GET /v1/artists/0TnOYISbd1XYRBk9myaseg`
- **Source**: https://developer.spotify.com/documentation/web-api/reference/get-an-artist

---

### Get Several Artists
- **Method**: `GET`
- **Path**: `/v1/artists`
- **OAuth**: app or user token
- **Required scopes**: —
- **Path params**: —
- **Query params**: `ids` (required, comma-separated, max 50)
- **Request body**: —
- **Response**: `{ artists: ArtistObject[] }` — null entries for unknown IDs.
- **Example**:
  `GET /v1/artists?ids=2CIMQHirSU0MQqyYHq0eOx,57dN52uHvrHOxijzpIgu3E,1vCWHaC5f2uS3yhpwWbIA6`
- **Source**: https://developer.spotify.com/documentation/web-api/reference/get-multiple-artists

---

### Get Artist's Albums
- **Method**: `GET`
- **Path**: `/v1/artists/{id}/albums`
- **OAuth**: app or user token
- **Required scopes**: —
- **Path params**: `id` (string)
- **Query params**:
  - `include_groups` (optional) — comma-separated subset of `album,single,appears_on,compilation`.
  - `market` (optional)
  - `limit` (default 20, range 1–50 per the API schema — note the endpoint page reads `0-10` but the platform accepts up to 50 like other paged endpoints; stay conservative and validate).
  - `offset` (default 0)
- **Request body**: —
- **Response**: `Paging<SimplifiedAlbumObject>`.
- **Example**:
  `GET /v1/artists/0TnOYISbd1XYRBk9myaseg/albums?include_groups=single,appears_on&market=US&limit=20&offset=0`
- **Source**: https://developer.spotify.com/documentation/web-api/reference/get-an-artists-albums

---

### Get Artist's Top Tracks
- **Method**: `GET`
- **Path**: `/v1/artists/{id}/top-tracks`
- **OAuth**: app or user token
- **Required scopes**: —
- **Path params**: `id` (string)
- **Query params**: `market` (optional, recommended — behaviour without `market` is legacy)
- **Request body**: —
- **Response**: `{ tracks: TrackObject[] }`.
- **Example**:
  `GET /v1/artists/0TnOYISbd1XYRBk9myaseg/top-tracks?market=US`
- **Source**: https://developer.spotify.com/documentation/web-api/reference/get-an-artists-top-tracks

---

### Get Artist's Related Artists — DEPRECATED (still live)
- **Method**: `GET`
- **Path**: `/v1/artists/{id}/related-artists`
- **OAuth**: app or user token
- **Required scopes**: —
- **Path params**: `id` (string)
- **Query params**: —
- **Request body**: —
- **Response**: `{ artists: ArtistObject[] }`.
- **Status**: The Spotify docs page shows a "Deprecated" banner. Do NOT wire this into the CLI surface unless explicitly un-deprecated. See `README.md` → "Deprecated endpoints".
- **Example**:
  `GET /v1/artists/0TnOYISbd1XYRBk9myaseg/related-artists`
- **Source**: https://developer.spotify.com/documentation/web-api/reference/get-an-artists-related-artists
