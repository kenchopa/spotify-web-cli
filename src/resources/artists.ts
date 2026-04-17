/**
 * Artists resource — 1:1 with `docs/api/artists.md` (deprecated related-artists omitted).
 *
 * @module resources/artists
 */

import { type HttpClient } from '../client/http.js';
import {
  type AlbumGroup,
  type ArtistObject,
  type Market,
  type Paging,
  type SimplifiedAlbumObject,
  type TrackObject,
} from '../client/types.js';

// ---------------------------------------------------------------------------
// Get Artist
// ---------------------------------------------------------------------------

export interface GetArtistInput {
  id: string;
}
export type GetArtistOutput = ArtistObject;

/** @see docs/api/artists.md#get-artist */
export function getArtist(
  client: HttpClient,
  input: GetArtistInput,
): Promise<GetArtistOutput> {
  return client.get<GetArtistOutput>('/artists/{id}', {
    pathParams: { id: input.id },
  });
}

// ---------------------------------------------------------------------------
// Get Several Artists
// ---------------------------------------------------------------------------

export interface GetSeveralArtistsInput {
  ids: readonly string[];
}
export interface GetSeveralArtistsOutput {
  artists: (ArtistObject | null)[];
}

/** @see docs/api/artists.md#get-several-artists */
export function getSeveralArtists(
  client: HttpClient,
  input: GetSeveralArtistsInput,
): Promise<GetSeveralArtistsOutput> {
  return client.get<GetSeveralArtistsOutput>('/artists', {
    query: { ids: input.ids },
  });
}

// ---------------------------------------------------------------------------
// Get Artist's Albums
// ---------------------------------------------------------------------------

export interface GetArtistsAlbumsInput {
  id: string;
  include_groups?: readonly AlbumGroup[];
  market?: Market;
  limit?: number;
  offset?: number;
}
export type GetArtistsAlbumsOutput = Paging<SimplifiedAlbumObject>;

/** @see docs/api/artists.md#get-artists-albums */
export function getArtistsAlbums(
  client: HttpClient,
  input: GetArtistsAlbumsInput,
): Promise<GetArtistsAlbumsOutput> {
  return client.get<GetArtistsAlbumsOutput>('/artists/{id}/albums', {
    pathParams: { id: input.id },
    query: {
      include_groups: input.include_groups,
      market: input.market,
      limit: input.limit,
      offset: input.offset,
    },
  });
}

// ---------------------------------------------------------------------------
// Get Artist's Top Tracks
// ---------------------------------------------------------------------------

export interface GetArtistsTopTracksInput {
  id: string;
  market?: Market;
}
export interface GetArtistsTopTracksOutput {
  tracks: TrackObject[];
}

/** @see docs/api/artists.md#get-artists-top-tracks */
export function getArtistsTopTracks(
  client: HttpClient,
  input: GetArtistsTopTracksInput,
): Promise<GetArtistsTopTracksOutput> {
  return client.get<GetArtistsTopTracksOutput>('/artists/{id}/top-tracks', {
    pathParams: { id: input.id },
    query: { market: input.market },
  });
}
