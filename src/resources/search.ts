/**
 * Search resource — 1:1 with `docs/api/search.md`.
 *
 * @module resources/search
 */

import { type HttpClient } from '../client/http.js';
import {
  type AlbumObject,
  type ArtistObject,
  type AudiobookObject,
  type EpisodeObject,
  type Market,
  type Paging,
  type ShowObject,
  type SimplifiedAlbumObject,
  type SimplifiedAudiobookObject,
  type SimplifiedEpisodeObject,
  type SimplifiedPlaylistObject,
  type SimplifiedShowObject,
  type TrackObject,
} from '../client/types.js';

export type SearchType =
  | 'album'
  | 'artist'
  | 'playlist'
  | 'track'
  | 'show'
  | 'episode'
  | 'audiobook';

export interface SearchForItemInput {
  q: string;
  type: readonly SearchType[];
  market?: Market;
  limit?: number;
  offset?: number;
  /** Set to `'audio'` to surface externally hosted content as playable. */
  include_external?: 'audio';
}

/**
 * Each key is present only when the corresponding `type` was requested.
 * Spotify returns `SimplifiedAlbumObject`/`SimplifiedShowObject`/etc. in
 * search results; full objects are only returned by the GET-one endpoints.
 */
export interface SearchForItemOutput {
  tracks?: Paging<TrackObject>;
  artists?: Paging<ArtistObject>;
  albums?: Paging<SimplifiedAlbumObject | AlbumObject>;
  playlists?: Paging<SimplifiedPlaylistObject>;
  shows?: Paging<SimplifiedShowObject | ShowObject>;
  episodes?: Paging<SimplifiedEpisodeObject | EpisodeObject>;
  audiobooks?: Paging<SimplifiedAudiobookObject | AudiobookObject>;
}

/** @see docs/api/search.md#search-for-item */
export function searchForItem(
  client: HttpClient,
  input: SearchForItemInput,
): Promise<SearchForItemOutput> {
  return client.request<SearchForItemOutput>({
    method: 'GET',
    path: '/search',
    query: {
      q: input.q,
      type: input.type,
      market: input.market,
      limit: input.limit,
      offset: input.offset,
      include_external: input.include_external,
    },
  });
}
