# Spotify Web API Snapshot

**Snapshot date**: 2026-04-17
**Source**: https://developer.spotify.com/documentation/web-api

This directory is the 1:1 authoritative surface that the `spotify` CLI will wrap. Every endpoint listed here either has a matching command in `docs/commands/` (planned) and a matching resource function in `src/resources/` (planned), or appears in the "Deprecated endpoints" list below and is intentionally excluded.

Each resource group lives in its own file with the same per-endpoint format. Start with [`auth.md`](./auth.md) for the OAuth flows.

## Scope: reference pages visited

| Group | File | Reference index |
|-------|------|-----------------|
| Albums | [`albums.md`](./albums.md) | https://developer.spotify.com/documentation/web-api/reference/#/operations/albums |
| Artists | [`artists.md`](./artists.md) | https://developer.spotify.com/documentation/web-api/reference/#/operations/artists |
| Audiobooks | [`audiobooks.md`](./audiobooks.md) | https://developer.spotify.com/documentation/web-api/reference/#/operations/audiobooks |
| Categories | [`categories.md`](./categories.md) | https://developer.spotify.com/documentation/web-api/reference/#/operations/categories |
| Chapters | [`chapters.md`](./chapters.md) | https://developer.spotify.com/documentation/web-api/reference/#/operations/chapters |
| Episodes | [`episodes.md`](./episodes.md) | https://developer.spotify.com/documentation/web-api/reference/#/operations/episodes |
| Markets | [`markets.md`](./markets.md) | https://developer.spotify.com/documentation/web-api/reference/#/operations/markets |
| Player | [`player.md`](./player.md) | https://developer.spotify.com/documentation/web-api/reference/#/operations/player |
| Playlists | [`playlists.md`](./playlists.md) | https://developer.spotify.com/documentation/web-api/reference/#/operations/playlists |
| Search | [`search.md`](./search.md) | https://developer.spotify.com/documentation/web-api/reference/#/operations/search |
| Shows | [`shows.md`](./shows.md) | https://developer.spotify.com/documentation/web-api/reference/#/operations/shows |
| Tracks | [`tracks.md`](./tracks.md) | https://developer.spotify.com/documentation/web-api/reference/#/operations/tracks |
| Users | [`users.md`](./users.md) | https://developer.spotify.com/documentation/web-api/reference/#/operations/users |
| Auth (OAuth) | [`auth.md`](./auth.md) | https://developer.spotify.com/documentation/web-api/concepts/authorization |

## Endpoints covered

**88 endpoints** documented across the 13 resource groups above, plus the OAuth 2.0 flows in `auth.md`.

Of those 88, **11 are flagged as deprecated by Spotify** and are NOT surfaced in the CLI inventory below (see the "Deprecated endpoints" section). The CLI inventory wraps **77 endpoints**, one command per row.

---

## Deprecated endpoints

Two categories:

### A. Confirmed deprecated — will NOT be wrapped by the CLI

Verified against live Spotify docs on 2026-04-17. All pages show a "Deprecated" badge. The CLI omits these commands.

| Method | Path | Notes |
|--------|------|-------|
| `GET` | `/v1/audio-features/{id}` | Deprecated; no replacement offered. |
| `GET` | `/v1/audio-features` | Deprecated; no replacement offered. |
| `GET` | `/v1/audio-analysis/{id}` | Deprecated; no replacement offered. |
| `GET` | `/v1/recommendations` | Deprecated; "content may not be used to train ML/AI" notice. |
| `GET` | `/v1/recommendations/available-genre-seeds` | Deprecated; tightly coupled to `/v1/recommendations`. |
| `GET` | `/v1/artists/{id}/related-artists` | Deprecated; no replacement. |

### B. Questionable / recently re-enabled — flagged for the lead to decide

These pages also carry a "Deprecated" badge on the live docs, but the endpoints are core functionality still used by normal apps. The task plan (Task 2, spec lines 248-259) called them out as known casualties — they are indeed flagged by Spotify, but the CLI almost certainly needs them. **Lead decision required** on whether to wrap them.

| Method | Path | Why we surfaced it |
|--------|------|-------------------|
| `GET` | `/v1/browse/featured-playlists` | Doc page shows "Deprecated" badge. Part of the documented `Playlists` group; replacement not yet published. |
| `GET` | `/v1/browse/categories/{category_id}/playlists` | Same as above. |
| `GET` | `/v1/browse/categories` | Doc page shows "Deprecated" badge on the Categories group. Listed in `categories.md`. |
| `GET` | `/v1/browse/categories/{category_id}` | Same. |
| `GET` | `/v1/playlists/{playlist_id}/followers/contains` | Deprecated; `Save Items to Library` is the supposed replacement, but the replacement endpoint is not yet documented. |

All the `PUT`/`DELETE`/`GET /me/{type}` (`/albums`, `/tracks`, `/episodes`, `/shows`, `/audiobooks`, `/following`) save + follow endpoints ALSO carry a "deprecated — use Save Items to Library" note on their live pages. However:
- There is **no "Save Items to Library" endpoint documented anywhere** on developer.spotify.com as of 2026-04-17.
- These endpoints are actively used by every Spotify client.
- They work.

The CLI will wrap them as live endpoints. If Spotify publishes the "Save Items to Library" replacement we'll re-snapshot.

### C. Field-level deprecation: `preview_url`

- `TrackObject.preview_url` is deprecated; Spotify has stopped populating the 30-second preview URL for new tracks. The CLI should treat `preview_url` as always nullable and not advertise preview playback as a feature.
- `EpisodeObject.audio_preview_url` is similarly deprecated (same reasoning).

---

## Full inventory (77 live CLI endpoints)

`command_path` is the planned CLI subcommand tree (kebab-case). Every row maps 1:1 to a section in one of the group docs. This is the downstream checklist for `implement-resources-*` and `implement-commands-*` tasks.

| group | command_path | http_method | api_path | scopes |
|-------|--------------|-------------|----------|--------|
| albums | albums get | GET | /v1/albums/{id} | — |
| albums | albums get-several | GET | /v1/albums | — |
| albums | albums tracks | GET | /v1/albums/{id}/tracks | — |
| albums | albums saved | GET | /v1/me/albums | user-library-read |
| albums | albums save | PUT | /v1/me/albums | user-library-modify |
| albums | albums unsave | DELETE | /v1/me/albums | user-library-modify |
| albums | albums saved-contains | GET | /v1/me/albums/contains | user-library-read |
| albums | albums new-releases | GET | /v1/browse/new-releases | — |
| artists | artists get | GET | /v1/artists/{id} | — |
| artists | artists get-several | GET | /v1/artists | — |
| artists | artists albums | GET | /v1/artists/{id}/albums | — |
| artists | artists top-tracks | GET | /v1/artists/{id}/top-tracks | — |
| audiobooks | audiobooks get | GET | /v1/audiobooks/{id} | — |
| audiobooks | audiobooks get-several | GET | /v1/audiobooks | — |
| audiobooks | audiobooks chapters | GET | /v1/audiobooks/{id}/chapters | — |
| audiobooks | audiobooks saved | GET | /v1/me/audiobooks | user-library-read |
| audiobooks | audiobooks save | PUT | /v1/me/audiobooks | user-library-modify |
| audiobooks | audiobooks unsave | DELETE | /v1/me/audiobooks | user-library-modify |
| audiobooks | audiobooks saved-contains | GET | /v1/me/audiobooks/contains | user-library-read |
| chapters | chapters get | GET | /v1/chapters/{id} | — |
| chapters | chapters get-several | GET | /v1/chapters | — |
| episodes | episodes get | GET | /v1/episodes/{id} | user-read-playback-position |
| episodes | episodes get-several | GET | /v1/episodes | user-read-playback-position |
| episodes | episodes saved | GET | /v1/me/episodes | user-library-read, user-read-playback-position |
| episodes | episodes save | PUT | /v1/me/episodes | user-library-modify |
| episodes | episodes unsave | DELETE | /v1/me/episodes | user-library-modify |
| episodes | episodes saved-contains | GET | /v1/me/episodes/contains | user-library-read |
| markets | markets list | GET | /v1/markets | — |
| player | player state | GET | /v1/me/player | user-read-playback-state |
| player | player transfer | PUT | /v1/me/player | user-modify-playback-state |
| player | player devices | GET | /v1/me/player/devices | user-read-playback-state |
| player | player now-playing | GET | /v1/me/player/currently-playing | user-read-currently-playing |
| player | player play | PUT | /v1/me/player/play | user-modify-playback-state |
| player | player pause | PUT | /v1/me/player/pause | user-modify-playback-state |
| player | player next | POST | /v1/me/player/next | user-modify-playback-state |
| player | player previous | POST | /v1/me/player/previous | user-modify-playback-state |
| player | player seek | PUT | /v1/me/player/seek | user-modify-playback-state |
| player | player repeat | PUT | /v1/me/player/repeat | user-modify-playback-state |
| player | player volume | PUT | /v1/me/player/volume | user-modify-playback-state |
| player | player shuffle | PUT | /v1/me/player/shuffle | user-modify-playback-state |
| player | player recently-played | GET | /v1/me/player/recently-played | user-read-recently-played |
| player | player queue | GET | /v1/me/player/queue | user-read-currently-playing, user-read-playback-state |
| player | player queue-add | POST | /v1/me/player/queue | user-modify-playback-state |
| playlists | playlists get | GET | /v1/playlists/{playlist_id} | — (public) / playlist-read-private |
| playlists | playlists update | PUT | /v1/playlists/{playlist_id} | playlist-modify-public, playlist-modify-private |
| playlists | playlists items | GET | /v1/playlists/{playlist_id}/tracks | playlist-read-private |
| playlists | playlists replace-items | PUT | /v1/playlists/{playlist_id}/tracks | playlist-modify-public, playlist-modify-private |
| playlists | playlists add-items | POST | /v1/playlists/{playlist_id}/tracks | playlist-modify-public, playlist-modify-private |
| playlists | playlists remove-items | DELETE | /v1/playlists/{playlist_id}/tracks | playlist-modify-public, playlist-modify-private |
| playlists | playlists mine | GET | /v1/me/playlists | playlist-read-private |
| playlists | playlists by-user | GET | /v1/users/{user_id}/playlists | playlist-read-private, playlist-read-collaborative |
| playlists | playlists create | POST | /v1/users/{user_id}/playlists | playlist-modify-public / playlist-modify-private |
| playlists | playlists cover | GET | /v1/playlists/{playlist_id}/images | — |
| playlists | playlists upload-cover | PUT | /v1/playlists/{playlist_id}/images | ugc-image-upload, playlist-modify-public, playlist-modify-private |
| search | search query | GET | /v1/search | — |
| shows | shows get | GET | /v1/shows/{id} | user-read-playback-position |
| shows | shows get-several | GET | /v1/shows | — |
| shows | shows episodes | GET | /v1/shows/{id}/episodes | user-read-playback-position |
| shows | shows saved | GET | /v1/me/shows | user-library-read |
| shows | shows save | PUT | /v1/me/shows | user-library-modify |
| shows | shows unsave | DELETE | /v1/me/shows | user-library-modify |
| shows | shows saved-contains | GET | /v1/me/shows/contains | user-library-read |
| tracks | tracks get | GET | /v1/tracks/{id} | — |
| tracks | tracks get-several | GET | /v1/tracks | — |
| tracks | tracks saved | GET | /v1/me/tracks | user-library-read |
| tracks | tracks save | PUT | /v1/me/tracks | user-library-modify |
| tracks | tracks unsave | DELETE | /v1/me/tracks | user-library-modify |
| tracks | tracks saved-contains | GET | /v1/me/tracks/contains | user-library-read |
| users | users me | GET | /v1/me | user-read-private, user-read-email |
| users | users top | GET | /v1/me/top/{type} | user-top-read |
| users | users get | GET | /v1/users/{user_id} | — |
| users | users follow-playlist | PUT | /v1/playlists/{playlist_id}/followers | playlist-modify-public, playlist-modify-private |
| users | users unfollow-playlist | DELETE | /v1/playlists/{playlist_id}/followers | playlist-modify-public, playlist-modify-private |
| users | users following | GET | /v1/me/following | user-follow-read |
| users | users follow | PUT | /v1/me/following | user-follow-modify |
| users | users unfollow | DELETE | /v1/me/following | user-follow-modify |
| users | users following-contains | GET | /v1/me/following/contains | user-follow-read |

**Row count: 77.** Each row corresponds to exactly one section in a group file under `docs/api/`. Builders downstream should treat this table as the contract — do not add rows without re-snapshotting, do not skip rows without updating the Deprecated section above.
