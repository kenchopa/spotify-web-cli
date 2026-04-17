# `spotify markets`

List the ISO 3166-1 alpha-2 country codes Spotify currently supports.

This is the only group that defaults to `--app-auth` (Client Credentials): the endpoint is public, so a user token is not required. Supply `--client-id` / `--client-secret` (or the matching env vars) if you want to keep it app-only.

Back to [command index](./README.md).

---

## `spotify markets list`

List all available Spotify markets.

**Args**: none.

**Options**: none (uses global flags only).

**Required scope**: public endpoint.

**API endpoint**: [`GET /v1/markets`](../api/markets.md#get-available-markets)

**Example**:

```bash
spotify markets list --app-auth
```

Sample response:

```json
{ "markets": ["AD", "AE", "AG", "AL", "AM", "AO", "AR", "AT", "…"] }
```
