# Chapters

Snapshot date: **2026-04-17**
Source: https://developer.spotify.com/documentation/web-api/reference/#/operations/chapters

All paths are prefixed with `https://api.spotify.com`.
Chapter content is available only in US, UK, Canada, Ireland, New Zealand, and Australia.

---

### Get Chapter
- **Method**: `GET`
- **Path**: `/v1/chapters/{id}`
- **OAuth**: app or user token
- **Required scopes**: —
- **Path params**: `id` (string, Spotify chapter ID)
- **Query params**: `market` (optional)
- **Request body**: —
- **Response**: `ChapterObject` — `audio_preview_url`, `chapter_number`, `description`, `html_description`, `duration_ms`, `explicit`, `external_urls`, `href`, `id`, `images`, `is_playable`, `languages`, `name`, `release_date`, `release_date_precision`, `resume_point`, `type`, `uri`, `restrictions`, `audiobook`.
- **Example**:
  `GET /v1/chapters/0D5wENdkdwbqlrHoaJ9g29?market=US`
- **Source**: https://developer.spotify.com/documentation/web-api/reference/get-a-chapter

---

### Get Several Chapters
- **Method**: `GET`
- **Path**: `/v1/chapters`
- **OAuth**: app or user token
- **Required scopes**: —
- **Path params**: —
- **Query params**: `ids` (required, comma-separated, max 50), `market` (optional)
- **Request body**: —
- **Response**: `{ chapters: ChapterObject[] }`.
- **Example**:
  `GET /v1/chapters?ids=0IsXVP0JmcB2adSE338GkK,3ZXb8FKZGU0EHALYX6uCzU&market=US`
- **Source**: https://developer.spotify.com/documentation/web-api/reference/get-several-chapters
