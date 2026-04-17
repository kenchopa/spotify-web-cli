# `spotify users`

Work with user profiles, top items, and follow relationships (playlists, artists, users).

Back to [command index](./README.md).

---

## `spotify users me`

Get the authenticated user's profile (`/me`).

**Args**: none.

**Options**: none (uses global flags only).

**Required scopes**: `user-read-private`, `user-read-email`.

**API endpoint**: [`GET /v1/me`](../api/users.md#get-current-users-profile)

**Example**:

```bash
spotify users me
```

Sample response fields: `id`, `display_name`, `email`, `country`, `product`, `followers.total`.

---

## `spotify users top <type>`

Get the authenticated user's top artists or top tracks.

**Args**:

- `<type>` — `artists` or `tracks`.

**Options**:

- `--time-range <range>` — `long_term`, `medium_term` (default), or `short_term`.
- `--limit <n>` — items per page (1-50, default 20).
- `--offset <n>` — page offset (default 0).

**Required scope**: `user-top-read`.

**API endpoint**: [`GET /v1/me/top/{type}`](../api/users.md#get-users-top-items)

**Example**:

```bash
spotify users top tracks --time-range short_term --limit 10
```

---

## `spotify users get <user_id>`

Get another user's public profile.

**Args**:

- `<user_id>` — Spotify user ID.

**Options**: none.

**Required scope**: public endpoint.

**API endpoint**: [`GET /v1/users/{user_id}`](../api/users.md#get-users-profile)

**Example**:

```bash
spotify users get smedjan
```

---

## `spotify users follow-playlist <playlist_id>`

Follow a playlist.

**Args**:

- `<playlist_id>` — Spotify playlist ID.

**Options**:

- `--public <boolean>` — public-follow flag (default `true`).

**Required scopes**: `playlist-modify-public`, `playlist-modify-private`.

**API endpoint**: [`PUT /v1/playlists/{playlist_id}/followers`](../api/users.md#follow-playlist)

**Example**:

```bash
spotify users follow-playlist 3cEYpjA9oz9GiPac4AsH4n --public false
```

---

## `spotify users unfollow-playlist <playlist_id>`

Unfollow a playlist.

**Args**:

- `<playlist_id>` — Spotify playlist ID.

**Options**: none.

**Required scopes**: `playlist-modify-public`, `playlist-modify-private`.

**API endpoint**: [`DELETE /v1/playlists/{playlist_id}/followers`](../api/users.md#unfollow-playlist)

**Example**:

```bash
spotify users unfollow-playlist 3cEYpjA9oz9GiPac4AsH4n
```

---

## `spotify users following`

List the artists the current user follows. The upstream API only supports `artist` as the target type today.

**Args**: none.

**Options**:

- `--type <type>` — currently only `artist` (default).
- `--after <id>` — cursor: last artist ID of the previous page.
- `--limit <n>` — items per page (1-50, default 20).

**Required scope**: `user-follow-read`.

**API endpoint**: [`GET /v1/me/following`](../api/users.md#get-followed-artists)

**Example**:

```bash
spotify users following --limit 50
```

---

## `spotify users follow`

Follow artists or users.

**Args**: none.

**Options**:

- `--type <type>` — **required.** `artist` or `user`.
- `--ids <ids>` — **required.** Comma-separated IDs (max 50).

**Required scope**: `user-follow-modify`.

**API endpoint**: [`PUT /v1/me/following`](../api/users.md#follow-artists-or-users)

**Example**:

```bash
spotify users follow --type artist --ids 0TnOYISbd1XYRBk9myaseg,3TVXtAsR1Inumwj472S9r4
```

---

## `spotify users unfollow`

Unfollow artists or users.

**Args**: none.

**Options**:

- `--type <type>` — **required.** `artist` or `user`.
- `--ids <ids>` — **required.** Comma-separated IDs (max 50).

**Required scope**: `user-follow-modify`.

**API endpoint**: [`DELETE /v1/me/following`](../api/users.md#unfollow-artists-or-users)

**Example**:

```bash
spotify users unfollow --type artist --ids 0TnOYISbd1XYRBk9myaseg
```

---

## `spotify users following-contains`

Check whether the current user follows a list of artists or users. Result array mirrors input order.

**Args**: none.

**Options**:

- `--type <type>` — **required.** `artist` or `user`.
- `--ids <ids>` — **required.** Comma-separated IDs (max 50).

**Required scope**: `user-follow-read`.

**API endpoint**: [`GET /v1/me/following/contains`](../api/users.md#check-if-current-user-follows-artists-or-users)

**Example**:

```bash
spotify users following-contains --type artist --ids 0TnOYISbd1XYRBk9myaseg
```

Sample response: `[true, false]`.
