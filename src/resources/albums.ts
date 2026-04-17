/**
 * Albums resource — 1:1 with `docs/api/albums.md`.
 *
 * Every exported function wraps one Spotify endpoint. Inputs are validated
 * structurally by the type system; transport concerns (auth, retries, query
 * serialization) are delegated to {@link HttpClient}.
 *
 * @module resources/albums
 */

import { type HttpClient } from '../client/http.js';
import {
  type AlbumObject,
  type Market,
  type Paging,
  type SavedAlbumObject,
  type SimplifiedAlbumObject,
  type SimplifiedTrackObject,
} from '../client/types.js';

// ---------------------------------------------------------------------------
// Get Album
// ---------------------------------------------------------------------------

export interface GetAlbumInput {
  id: string;
  market?: Market;
}
export type GetAlbumOutput = AlbumObject;

/** @see docs/api/albums.md#get-album */
export function getAlbum(
  client: HttpClient,
  input: GetAlbumInput,
): Promise<GetAlbumOutput> {
  return client.get<GetAlbumOutput>('/albums/{id}', {
    pathParams: { id: input.id },
    query: { market: input.market },
  });
}

// ---------------------------------------------------------------------------
// Get Several Albums
// ---------------------------------------------------------------------------

export interface GetSeveralAlbumsInput {
  ids: readonly string[];
  market?: Market;
}
export interface GetSeveralAlbumsOutput {
  albums: (AlbumObject | null)[];
}

/** @see docs/api/albums.md#get-several-albums */
export function getSeveralAlbums(
  client: HttpClient,
  input: GetSeveralAlbumsInput,
): Promise<GetSeveralAlbumsOutput> {
  return client.get<GetSeveralAlbumsOutput>('/albums', {
    query: { ids: input.ids, market: input.market },
  });
}

// ---------------------------------------------------------------------------
// Get Album Tracks
// ---------------------------------------------------------------------------

export interface GetAlbumTracksInput {
  id: string;
  market?: Market;
  limit?: number;
  offset?: number;
}
export type GetAlbumTracksOutput = Paging<SimplifiedTrackObject>;

/** @see docs/api/albums.md#get-album-tracks */
export function getAlbumTracks(
  client: HttpClient,
  input: GetAlbumTracksInput,
): Promise<GetAlbumTracksOutput> {
  return client.get<GetAlbumTracksOutput>('/albums/{id}/tracks', {
    pathParams: { id: input.id },
    query: {
      market: input.market,
      limit: input.limit,
      offset: input.offset,
    },
  });
}

// ---------------------------------------------------------------------------
// Get User's Saved Albums
// ---------------------------------------------------------------------------

export interface GetUsersSavedAlbumsInput {
  limit?: number;
  offset?: number;
  market?: Market;
}
export type GetUsersSavedAlbumsOutput = Paging<SavedAlbumObject>;

/** @see docs/api/albums.md#get-users-saved-albums */
export function getUsersSavedAlbums(
  client: HttpClient,
  input?: GetUsersSavedAlbumsInput,
): Promise<GetUsersSavedAlbumsOutput> {
  return client.get<GetUsersSavedAlbumsOutput>('/me/albums', {
    query: {
      limit: input?.limit,
      offset: input?.offset,
      market: input?.market,
    },
  });
}

// ---------------------------------------------------------------------------
// Save Albums for Current User
// ---------------------------------------------------------------------------

export interface SaveAlbumsForCurrentUserInput {
  ids: readonly string[];
}

/** @see docs/api/albums.md#save-albums-for-current-user */
export async function saveAlbumsForCurrentUser(
  client: HttpClient,
  input: SaveAlbumsForCurrentUserInput,
): Promise<void> {
  await client.put<unknown>('/me/albums', undefined, {
    query: { ids: input.ids },
  });
}

// ---------------------------------------------------------------------------
// Remove User's Saved Albums
// ---------------------------------------------------------------------------

export interface RemoveUsersSavedAlbumsInput {
  ids: readonly string[];
}

/** @see docs/api/albums.md#remove-users-saved-albums */
export async function removeUsersSavedAlbums(
  client: HttpClient,
  input: RemoveUsersSavedAlbumsInput,
): Promise<void> {
  await client.delete<unknown>('/me/albums', {
    query: { ids: input.ids },
  });
}

// ---------------------------------------------------------------------------
// Check User's Saved Albums
// ---------------------------------------------------------------------------

export interface CheckUsersSavedAlbumsInput {
  ids: readonly string[];
}
export type CheckUsersSavedAlbumsOutput = boolean[];

/** @see docs/api/albums.md#check-users-saved-albums */
export function checkUsersSavedAlbums(
  client: HttpClient,
  input: CheckUsersSavedAlbumsInput,
): Promise<CheckUsersSavedAlbumsOutput> {
  return client.get<CheckUsersSavedAlbumsOutput>('/me/albums/contains', {
    query: { ids: input.ids },
  });
}

// ---------------------------------------------------------------------------
// Get New Releases
// ---------------------------------------------------------------------------

export interface GetNewReleasesInput {
  limit?: number;
  offset?: number;
}
export interface GetNewReleasesOutput {
  albums: Paging<SimplifiedAlbumObject>;
}

/** @see docs/api/albums.md#get-new-releases */
export function getNewReleases(
  client: HttpClient,
  input?: GetNewReleasesInput,
): Promise<GetNewReleasesOutput> {
  return client.get<GetNewReleasesOutput>('/browse/new-releases', {
    query: {
      limit: input?.limit,
      offset: input?.offset,
    },
  });
}
