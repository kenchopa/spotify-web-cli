/**
 * Episodes resource — 1:1 with `docs/api/episodes.md`.
 *
 * @module resources/episodes
 */

import { type HttpClient } from '../client/http.js';
import {
  type EpisodeObject,
  type Market,
  type Paging,
  type SavedEpisodeObject,
} from '../client/types.js';

// ---------------------------------------------------------------------------
// Get Episode
// ---------------------------------------------------------------------------

export interface GetEpisodeInput {
  id: string;
  market?: Market;
}
export type GetEpisodeOutput = EpisodeObject;

/** @see docs/api/episodes.md#get-episode */
export function getEpisode(
  client: HttpClient,
  input: GetEpisodeInput,
): Promise<GetEpisodeOutput> {
  return client.get<GetEpisodeOutput>('/episodes/{id}', {
    pathParams: { id: input.id },
    query: { market: input.market },
  });
}

// ---------------------------------------------------------------------------
// Get Several Episodes
// ---------------------------------------------------------------------------

export interface GetSeveralEpisodesInput {
  ids: readonly string[];
  market?: Market;
}
export interface GetSeveralEpisodesOutput {
  episodes: (EpisodeObject | null)[];
}

/** @see docs/api/episodes.md#get-several-episodes */
export function getSeveralEpisodes(
  client: HttpClient,
  input: GetSeveralEpisodesInput,
): Promise<GetSeveralEpisodesOutput> {
  return client.get<GetSeveralEpisodesOutput>('/episodes', {
    query: { ids: input.ids, market: input.market },
  });
}

// ---------------------------------------------------------------------------
// Get User's Saved Episodes
// ---------------------------------------------------------------------------

export interface GetUsersSavedEpisodesInput {
  market?: Market;
  limit?: number;
  offset?: number;
}
export type GetUsersSavedEpisodesOutput = Paging<SavedEpisodeObject>;

/** @see docs/api/episodes.md#get-users-saved-episodes */
export function getUsersSavedEpisodes(
  client: HttpClient,
  input?: GetUsersSavedEpisodesInput,
): Promise<GetUsersSavedEpisodesOutput> {
  return client.get<GetUsersSavedEpisodesOutput>('/me/episodes', {
    query: {
      market: input?.market,
      limit: input?.limit,
      offset: input?.offset,
    },
  });
}

// ---------------------------------------------------------------------------
// Save Episodes for Current User
// ---------------------------------------------------------------------------

export interface SaveEpisodesForCurrentUserInput {
  ids: readonly string[];
}

/** @see docs/api/episodes.md#save-episodes-for-current-user */
export async function saveEpisodesForCurrentUser(
  client: HttpClient,
  input: SaveEpisodesForCurrentUserInput,
): Promise<void> {
  await client.put<unknown>('/me/episodes', undefined, {
    query: { ids: input.ids },
  });
}

// ---------------------------------------------------------------------------
// Remove User's Saved Episodes
// ---------------------------------------------------------------------------

export interface RemoveUsersSavedEpisodesInput {
  ids: readonly string[];
}

/** @see docs/api/episodes.md#remove-users-saved-episodes */
export async function removeUsersSavedEpisodes(
  client: HttpClient,
  input: RemoveUsersSavedEpisodesInput,
): Promise<void> {
  await client.delete<unknown>('/me/episodes', {
    query: { ids: input.ids },
  });
}

// ---------------------------------------------------------------------------
// Check User's Saved Episodes
// ---------------------------------------------------------------------------

export interface CheckUsersSavedEpisodesInput {
  ids: readonly string[];
}
export type CheckUsersSavedEpisodesOutput = boolean[];

/** @see docs/api/episodes.md#check-users-saved-episodes */
export function checkUsersSavedEpisodes(
  client: HttpClient,
  input: CheckUsersSavedEpisodesInput,
): Promise<CheckUsersSavedEpisodesOutput> {
  return client.get<CheckUsersSavedEpisodesOutput>('/me/episodes/contains', {
    query: { ids: input.ids },
  });
}
