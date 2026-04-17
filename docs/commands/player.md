# `spotify player`

Inspect and control Spotify playback. Every write operation requires Spotify Premium on the target account.

Back to [command index](./README.md).

---

## `spotify player state`

Get the current playback state (device, track, position, shuffle, repeat).

**Args**: none.

**Options**:

- `--market <code>` — ISO 3166-1 alpha-2 market code.
- `--additional-types <types>` — comma-separated: `track`, `episode` (default `track`).

**Required scope**: `user-read-playback-state`.

**API endpoint**: [`GET /v1/me/player`](../api/player.md#get-playback-state)

**Example**:

```bash
spotify player state --additional-types track,episode
```

---

## `spotify player transfer`

Transfer playback to a specified device.

**Args**: none.

**Options**:

- `--device-id <id>` — **required.** Target device ID (see `spotify player devices`).
- `--play` — start playback on the new device (omit to preserve current play/pause state).

**Required scope**: `user-modify-playback-state`.

**API endpoint**: [`PUT /v1/me/player`](../api/player.md#transfer-playback)

**Example**:

```bash
spotify player transfer --device-id 74ASZWbe4lXaubB36ztrGX --play
```

---

## `spotify player devices`

List devices the user can target for playback.

**Args**: none.

**Options**: none (uses global flags only).

**Required scope**: `user-read-playback-state`.

**API endpoint**: [`GET /v1/me/player/devices`](../api/player.md#get-available-devices)

**Example**:

```bash
spotify player devices --format table
```

---

## `spotify player now-playing`

Get the currently playing item (track or episode).

**Args**: none.

**Options**:

- `--market <code>` — ISO 3166-1 alpha-2 market code.
- `--additional-types <types>` — comma-separated: `track`, `episode`.

**Required scope**: `user-read-currently-playing`.

**API endpoint**: [`GET /v1/me/player/currently-playing`](../api/player.md#get-currently-playing-track)

**Example**:

```bash
spotify player now-playing
```

---

## `spotify player play`

Start or resume playback. With no options Spotify resumes the most recent context.

**Args**: none.

**Options**:

- `--device-id <id>` — target device.
- `--context-uri <uri>` — album, artist, show, or playlist URI to play.
- `--uris <uris>` — comma-separated track URIs (mutually exclusive with `--context-uri`).
- `--offset-position <n>` — zero-based position within the context.
- `--offset-uri <uri>` — URI within the context to start from (takes precedence over `--offset-position`).
- `--position-ms <n>` — initial playback position in milliseconds.

**Required scope**: `user-modify-playback-state`.

**API endpoint**: [`PUT /v1/me/player/play`](../api/player.md#start--resume-playback)

**Example**:

```bash
spotify player play --context-uri spotify:album:4aawyAB9vmqN3uQ7FjRGTy --offset-position 2
```

---

## `spotify player pause`

Pause playback on the active or specified device.

**Args**: none.

**Options**:

- `--device-id <id>` — target device.

**Required scope**: `user-modify-playback-state`.

**API endpoint**: [`PUT /v1/me/player/pause`](../api/player.md#pause-playback)

**Example**:

```bash
spotify player pause
```

---

## `spotify player next`

Skip to the next track in the queue.

**Args**: none.

**Options**:

- `--device-id <id>` — target device.

**Required scope**: `user-modify-playback-state`.

**API endpoint**: [`POST /v1/me/player/next`](../api/player.md#skip-to-next)

**Example**:

```bash
spotify player next
```

---

## `spotify player previous`

Skip to the previous track in the queue.

**Args**: none.

**Options**:

- `--device-id <id>` — target device.

**Required scope**: `user-modify-playback-state`.

**API endpoint**: [`POST /v1/me/player/previous`](../api/player.md#skip-to-previous)

**Example**:

```bash
spotify player previous
```

---

## `spotify player seek`

Seek to a position within the currently playing track.

**Args**: none.

**Options**:

- `--position-ms <n>` — **required.** Non-negative integer, milliseconds from the start of the track.
- `--device-id <id>` — target device.

**Required scope**: `user-modify-playback-state`.

**API endpoint**: [`PUT /v1/me/player/seek`](../api/player.md#seek-to-position)

**Example**:

```bash
spotify player seek --position-ms 25000
```

---

## `spotify player repeat`

Set the repeat mode.

**Args**: none.

**Options**:

- `--state <state>` — **required.** One of `track`, `context`, `off`.
- `--device-id <id>` — target device.

**Required scope**: `user-modify-playback-state`.

**API endpoint**: [`PUT /v1/me/player/repeat`](../api/player.md#set-repeat-mode)

**Example**:

```bash
spotify player repeat --state context
```

---

## `spotify player volume`

Set playback volume as an integer percentage (0-100).

**Args**: none.

**Options**:

- `--volume-percent <n>` — **required.** Integer 0-100.
- `--device-id <id>` — target device.

**Required scope**: `user-modify-playback-state`.

**API endpoint**: [`PUT /v1/me/player/volume`](../api/player.md#set-playback-volume)

**Example**:

```bash
spotify player volume --volume-percent 40
```

---

## `spotify player shuffle`

Toggle shuffle on or off.

**Args**: none.

**Options**:

- `--state <state>` — **required.** `true` or `false`.
- `--device-id <id>` — target device.

**Required scope**: `user-modify-playback-state`.

**API endpoint**: [`PUT /v1/me/player/shuffle`](../api/player.md#toggle-playback-shuffle)

**Example**:

```bash
spotify player shuffle --state true
```

---

## `spotify player recently-played`

List the current user's recently played tracks.

**Args**: none.

**Options**:

- `--limit <n>` — items per page (1-50, default 20). Command-local flag also accepted.
- `--after <ms>` — return items played after this Unix millisecond cursor.
- `--before <ms>` — return items played before this Unix millisecond cursor.

**Required scope**: `user-read-recently-played`.

**API endpoint**: [`GET /v1/me/player/recently-played`](../api/player.md#get-recently-played-tracks)

**Example**:

```bash
spotify player recently-played --limit 10
```

---

## `spotify player queue`

Get the user's current playback queue (currently playing + upcoming items).

**Args**: none.

**Options**: none (uses global flags only).

**Required scopes**: `user-read-currently-playing`, `user-read-playback-state`.

**API endpoint**: [`GET /v1/me/player/queue`](../api/player.md#get-the-users-queue)

**Example**:

```bash
spotify player queue
```

---

## `spotify player queue-add`

Add a track or episode to the end of the user's playback queue.

**Args**: none.

**Options**:

- `--uri <uri>` — **required.** Spotify URI for a track or episode.
- `--device-id <id>` — target device.

**Required scope**: `user-modify-playback-state`.

**API endpoint**: [`POST /v1/me/player/queue`](../api/player.md#add-item-to-playback-queue)

**Example**:

```bash
spotify player queue-add --uri spotify:track:11dFghVXANMlKmJXsNCbNl
```
