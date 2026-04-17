# Markets

Snapshot date: **2026-04-17**
Source: https://developer.spotify.com/documentation/web-api/reference/#/operations/markets

All paths are prefixed with `https://api.spotify.com`.

---

### Get Available Markets
- **Method**: `GET`
- **Path**: `/v1/markets`
- **OAuth**: app or user token
- **Required scopes**: —
- **Path params**: —
- **Query params**: —
- **Request body**: —
- **Response**: `{ markets: string[] }` — array of ISO 3166-1 alpha-2 country codes.
- **Example**:
  `GET /v1/markets`
- **Source**: https://developer.spotify.com/documentation/web-api/reference/get-available-markets
