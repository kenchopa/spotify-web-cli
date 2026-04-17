# Player

Snapshot date: **2026-04-17**
Source: https://developer.spotify.com/documentation/web-api/reference/#/operations/player

All paths are prefixed with `https://api.spotify.com`.
**Premium required**: every write endpoint (play / pause / seek / volume / shuffle / repeat / next / previous / queue / transfer) only works for Spotify Premium users. Order of execution across player calls is not guaranteed.

---

### Get Playback State
- **Method**: `GET`
- **Path**: `/v1/me/player`
- **OAuth**: user token
- **Required scopes**: `user-read-playback-state`
- **Path params**: —
- **Query params**: `market` (optional), `additional_types` (optional, comma-separated — e.g. `episode`)
- **Request body**: —
- **Response**: `PlaybackStateObject` — `device`, `repeat_state`, `shuffle_state`, `context`, `timestamp`, `progress_ms`, `is_playing`, `item`, `currently_playing_type`, `actions`. Returns `204 No Content` when nothing is playing.
- **Example**:
  `GET /v1/me/player?market=US&additional_types=track,episode`
- **Source**: https://developer.spotify.com/documentation/web-api/reference/get-information-about-the-users-current-playback

---

### Transfer Playback
- **Method**: `PUT`
- **Path**: `/v1/me/player`
- **OAuth**: user token
- **Required scopes**: `user-modify-playback-state`
- **Path params**: —
- **Query params**: —
- **Request body**: JSON `{ "device_ids": string[1], "play"?: boolean }` — exactly one device ID; `play=true` starts playback on the new device.
- **Response**: `204 No Content`.
- **Example**:
  `PUT /v1/me/player  body={"device_ids":["74ASZWbe4lXaubB36ztrGX"],"play":true}`
- **Source**: https://developer.spotify.com/documentation/web-api/reference/transfer-a-users-playback

---

### Get Available Devices
- **Method**: `GET`
- **Path**: `/v1/me/player/devices`
- **OAuth**: user token
- **Required scopes**: `user-read-playback-state`
- **Path params**: —
- **Query params**: —
- **Request body**: —
- **Response**: `{ devices: DeviceObject[] }` — each has `id`, `is_active`, `is_private_session`, `is_restricted`, `name`, `type`, `volume_percent`, `supports_volume`.
- **Example**:
  `GET /v1/me/player/devices`
- **Source**: https://developer.spotify.com/documentation/web-api/reference/get-a-users-available-devices

---

### Get Currently Playing Track
- **Method**: `GET`
- **Path**: `/v1/me/player/currently-playing`
- **OAuth**: user token
- **Required scopes**: `user-read-currently-playing`
- **Path params**: —
- **Query params**: `market` (optional), `additional_types` (optional, comma-separated)
- **Request body**: —
- **Response**: `CurrentlyPlayingObject` — `device`, `context`, `timestamp`, `progress_ms`, `is_playing`, `item`, `currently_playing_type`, `actions`. `204` when nothing is playing.
- **Example**:
  `GET /v1/me/player/currently-playing?market=US&additional_types=track,episode`
- **Source**: https://developer.spotify.com/documentation/web-api/reference/get-the-users-currently-playing-track

---

### Start / Resume Playback
- **Method**: `PUT`
- **Path**: `/v1/me/player/play`
- **OAuth**: user token
- **Required scopes**: `user-modify-playback-state`
- **Path params**: —
- **Query params**: `device_id` (optional)
- **Request body**: JSON (all optional):
  - `context_uri` (string) — album/artist/playlist URI.
  - `uris` (string[]) — track URIs to play.
  - `offset` ({ `position`: int } OR { `uri`: string }) — start position within `context_uri`.
  - `position_ms` (int) — seek position.
- **Response**: `204 No Content`.
- **Example**:
  `PUT /v1/me/player/play?device_id=0d1841b0976bae2a3a310dd74c0f3df354899bc8  body={"context_uri":"spotify:album:5ht7ItJgpBH7W6vJ5BqpPr","offset":{"position":5},"position_ms":0}`
- **Source**: https://developer.spotify.com/documentation/web-api/reference/start-a-users-playback

---

### Pause Playback
- **Method**: `PUT`
- **Path**: `/v1/me/player/pause`
- **OAuth**: user token
- **Required scopes**: `user-modify-playback-state`
- **Path params**: —
- **Query params**: `device_id` (optional)
- **Request body**: —
- **Response**: `204 No Content`.
- **Example**:
  `PUT /v1/me/player/pause`
- **Source**: https://developer.spotify.com/documentation/web-api/reference/pause-a-users-playback

---

### Skip To Next
- **Method**: `POST`
- **Path**: `/v1/me/player/next`
- **OAuth**: user token
- **Required scopes**: `user-modify-playback-state`
- **Path params**: —
- **Query params**: `device_id` (optional)
- **Request body**: —
- **Response**: `204 No Content`.
- **Example**:
  `POST /v1/me/player/next`
- **Source**: https://developer.spotify.com/documentation/web-api/reference/skip-users-playback-to-next-track

---

### Skip To Previous
- **Method**: `POST`
- **Path**: `/v1/me/player/previous`
- **OAuth**: user token
- **Required scopes**: `user-modify-playback-state`
- **Path params**: —
- **Query params**: `device_id` (optional)
- **Request body**: —
- **Response**: `204 No Content`.
- **Example**:
  `POST /v1/me/player/previous`
- **Source**: https://developer.spotify.com/documentation/web-api/reference/skip-users-playback-to-previous-track

---

### Seek To Position
- **Method**: `PUT`
- **Path**: `/v1/me/player/seek`
- **OAuth**: user token
- **Required scopes**: `user-modify-playback-state`
- **Path params**: —
- **Query params**: `position_ms` (required, integer ≥ 0), `device_id` (optional)
- **Request body**: —
- **Response**: `204 No Content`.
- **Example**:
  `PUT /v1/me/player/seek?position_ms=25000`
- **Source**: https://developer.spotify.com/documentation/web-api/reference/seek-to-position-in-currently-playing-track

---

### Set Repeat Mode
- **Method**: `PUT`
- **Path**: `/v1/me/player/repeat`
- **OAuth**: user token
- **Required scopes**: `user-modify-playback-state`
- **Path params**: —
- **Query params**: `state` (required — `track` | `context` | `off`), `device_id` (optional)
- **Request body**: —
- **Response**: `204 No Content`.
- **Example**:
  `PUT /v1/me/player/repeat?state=context`
- **Source**: https://developer.spotify.com/documentation/web-api/reference/set-repeat-mode-on-users-playback

---

### Set Playback Volume
- **Method**: `PUT`
- **Path**: `/v1/me/player/volume`
- **OAuth**: user token
- **Required scopes**: `user-modify-playback-state`
- **Path params**: —
- **Query params**: `volume_percent` (required, 0–100), `device_id` (optional)
- **Request body**: —
- **Response**: `204 No Content`.
- **Example**:
  `PUT /v1/me/player/volume?volume_percent=50`
- **Source**: https://developer.spotify.com/documentation/web-api/reference/set-volume-for-users-playback

---

### Toggle Playback Shuffle
- **Method**: `PUT`
- **Path**: `/v1/me/player/shuffle`
- **OAuth**: user token
- **Required scopes**: `user-modify-playback-state`
- **Path params**: —
- **Query params**: `state` (required, boolean `true`|`false`), `device_id` (optional)
- **Request body**: —
- **Response**: `204 No Content`.
- **Example**:
  `PUT /v1/me/player/shuffle?state=true`
- **Source**: https://developer.spotify.com/documentation/web-api/reference/toggle-shuffle-for-users-playback

---

### Get Recently Played Tracks
- **Method**: `GET`
- **Path**: `/v1/me/player/recently-played`
- **OAuth**: user token
- **Required scopes**: `user-read-recently-played`
- **Path params**: —
- **Query params**: `limit` (1–50, default 20), `after` (Unix ms, cursor), `before` (Unix ms, cursor). `after` and `before` are mutually exclusive.
- **Request body**: —
- **Response**: `CursorPaging<PlayHistoryObject>` — `href`, `limit`, `next`, `cursors: { after, before }`, `total`, `items[]` (each `PlayHistoryObject` has `track`, `played_at`, `context`).
- **Example**:
  `GET /v1/me/player/recently-played?limit=20`
- **Source**: https://developer.spotify.com/documentation/web-api/reference/get-recently-played

---

### Get the User's Queue
- **Method**: `GET`
- **Path**: `/v1/me/player/queue`
- **OAuth**: user token
- **Required scopes**: `user-read-currently-playing`, `user-read-playback-state`
- **Path params**: —
- **Query params**: —
- **Request body**: —
- **Response**: `{ currently_playing: Track|Episode|null, queue: (Track|Episode)[] }`.
- **Example**:
  `GET /v1/me/player/queue`
- **Source**: https://developer.spotify.com/documentation/web-api/reference/get-queue

---

### Add Item to Playback Queue
- **Method**: `POST`
- **Path**: `/v1/me/player/queue`
- **OAuth**: user token
- **Required scopes**: `user-modify-playback-state`
- **Path params**: —
- **Query params**: `uri` (required, track or episode URI), `device_id` (optional)
- **Request body**: —
- **Response**: `204 No Content`.
- **Example**:
  `POST /v1/me/player/queue?uri=spotify%3Atrack%3A4iV5W9uYEdYUVa79Axb7Rh`
- **Source**: https://developer.spotify.com/documentation/web-api/reference/add-to-queue
