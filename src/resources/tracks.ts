/**
 * Tracks resource — 1:1 with `docs/api/tracks.md`.
 *
 * Deprecated endpoints (audio-features, audio-analysis, recommendations) are
 * intentionally omitted per `docs/api/README.md`.
 *
 * @module resources/tracks
 */

import { type HttpClient } from '../client/http.js';
import {
  type Market,
  type Paging,
  type SavedTrackObject,
  type TrackObject,
} from '../client/types.js';

// ---------------------------------------------------------------------------
// Get Track
// ---------------------------------------------------------------------------

export interface GetTrackInput {
  id: string;
  market?: Market;
}
export type GetTrackOutput = TrackObject;

/** @see docs/api/tracks.md#get-track */
export function getTrack(
  client: HttpClient,
  input: GetTrackInput,
): Promise<GetTrackOutput> {
  return client.request<GetTrackOutput>({
    method: 'GET',
    path: '/tracks/{id}',
    pathParams: { id: input.id },
    query: { market: input.market },
  });
}

// ---------------------------------------------------------------------------
// Get Several Tracks
// ---------------------------------------------------------------------------

export interface GetSeveralTracksInput {
  ids: readonly string[];
  market?: Market;
}
export interface GetSeveralTracksOutput {
  tracks: (TrackObject | null)[];
}

/** @see docs/api/tracks.md#get-several-tracks */
export function getSeveralTracks(
  client: HttpClient,
  input: GetSeveralTracksInput,
): Promise<GetSeveralTracksOutput> {
  return client.request<GetSeveralTracksOutput>({
    method: 'GET',
    path: '/tracks',
    query: { ids: input.ids, market: input.market },
  });
}

// ---------------------------------------------------------------------------
// Get User's Saved Tracks
// ---------------------------------------------------------------------------

export interface GetUsersSavedTracksInput {
  market?: Market;
  limit?: number;
  offset?: number;
}
export type GetUsersSavedTracksOutput = Paging<SavedTrackObject>;

/** @see docs/api/tracks.md#get-users-saved-tracks */
export function getUsersSavedTracks(
  client: HttpClient,
  input?: GetUsersSavedTracksInput,
): Promise<GetUsersSavedTracksOutput> {
  return client.request<GetUsersSavedTracksOutput>({
    method: 'GET',
    path: '/me/tracks',
    query: {
      market: input?.market,
      limit: input?.limit,
      offset: input?.offset,
    },
  });
}

// ---------------------------------------------------------------------------
// Save Tracks for Current User
// ---------------------------------------------------------------------------

export interface TimestampedTrackId {
  id: string;
  /** ISO 8601 UTC timestamp, e.g. `2024-03-01T10:05:00Z`. */
  added_at: string;
}

export type SaveTracksForCurrentUserInput =
  | { ids: readonly string[] }
  | { timestamped_ids: readonly TimestampedTrackId[] };

/** @see docs/api/tracks.md#save-tracks-for-current-user */
export function saveTracksForCurrentUser(
  client: HttpClient,
  input: SaveTracksForCurrentUserInput,
): Promise<void> {
  const body =
    'ids' in input
      ? { ids: [...input.ids] }
      : { timestamped_ids: [...input.timestamped_ids] };
  return client
    .request<unknown>({
      method: 'PUT',
      path: '/me/tracks',
      body,
    })
    .then(() => undefined);
}

// ---------------------------------------------------------------------------
// Remove User's Saved Tracks
// ---------------------------------------------------------------------------

export interface RemoveUsersSavedTracksInput {
  ids: readonly string[];
}

/** @see docs/api/tracks.md#remove-users-saved-tracks */
export function removeUsersSavedTracks(
  client: HttpClient,
  input: RemoveUsersSavedTracksInput,
): Promise<void> {
  return client
    .request<unknown>({
      method: 'DELETE',
      path: '/me/tracks',
      query: { ids: input.ids },
    })
    .then(() => undefined);
}

// ---------------------------------------------------------------------------
// Check User's Saved Tracks
// ---------------------------------------------------------------------------

export interface CheckUsersSavedTracksInput {
  ids: readonly string[];
}
export type CheckUsersSavedTracksOutput = boolean[];

/** @see docs/api/tracks.md#check-users-saved-tracks */
export function checkUsersSavedTracks(
  client: HttpClient,
  input: CheckUsersSavedTracksInput,
): Promise<CheckUsersSavedTracksOutput> {
  return client.request<CheckUsersSavedTracksOutput>({
    method: 'GET',
    path: '/me/tracks/contains',
    query: { ids: input.ids },
  });
}
