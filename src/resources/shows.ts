/**
 * Shows resource — 1:1 with `docs/api/shows.md`.
 *
 * @module resources/shows
 */

import { type HttpClient } from '../client/http.js';
import {
  type Market,
  type Paging,
  type SavedShowObject,
  type ShowObject,
  type SimplifiedEpisodeObject,
  type SimplifiedShowObject,
} from '../client/types.js';

// ---------------------------------------------------------------------------
// Get Show
// ---------------------------------------------------------------------------

export interface GetShowInput {
  id: string;
  market?: Market;
}
export type GetShowOutput = ShowObject;

/** @see docs/api/shows.md#get-show */
export function getShow(
  client: HttpClient,
  input: GetShowInput,
): Promise<GetShowOutput> {
  return client.request<GetShowOutput>({
    method: 'GET',
    path: '/shows/{id}',
    pathParams: { id: input.id },
    query: { market: input.market },
  });
}

// ---------------------------------------------------------------------------
// Get Several Shows
// ---------------------------------------------------------------------------

export interface GetSeveralShowsInput {
  ids: readonly string[];
  market?: Market;
}
export interface GetSeveralShowsOutput {
  shows: (SimplifiedShowObject | null)[];
}

/** @see docs/api/shows.md#get-several-shows */
export function getSeveralShows(
  client: HttpClient,
  input: GetSeveralShowsInput,
): Promise<GetSeveralShowsOutput> {
  return client.request<GetSeveralShowsOutput>({
    method: 'GET',
    path: '/shows',
    query: {
      ids: input.ids,
      market: input.market,
    },
  });
}

// ---------------------------------------------------------------------------
// Get Show Episodes
// ---------------------------------------------------------------------------

export interface GetShowEpisodesInput {
  id: string;
  market?: Market;
  limit?: number;
  offset?: number;
}
export type GetShowEpisodesOutput = Paging<SimplifiedEpisodeObject>;

/** @see docs/api/shows.md#get-show-episodes */
export function getShowEpisodes(
  client: HttpClient,
  input: GetShowEpisodesInput,
): Promise<GetShowEpisodesOutput> {
  return client.request<GetShowEpisodesOutput>({
    method: 'GET',
    path: '/shows/{id}/episodes',
    pathParams: { id: input.id },
    query: {
      market: input.market,
      limit: input.limit,
      offset: input.offset,
    },
  });
}

// ---------------------------------------------------------------------------
// Get User's Saved Shows
// ---------------------------------------------------------------------------

export interface GetUsersSavedShowsInput {
  limit?: number;
  offset?: number;
}
export type GetUsersSavedShowsOutput = Paging<SavedShowObject>;

/** @see docs/api/shows.md#get-users-saved-shows */
export function getUsersSavedShows(
  client: HttpClient,
  input?: GetUsersSavedShowsInput,
): Promise<GetUsersSavedShowsOutput> {
  return client.request<GetUsersSavedShowsOutput>({
    method: 'GET',
    path: '/me/shows',
    query: {
      limit: input?.limit,
      offset: input?.offset,
    },
  });
}

// ---------------------------------------------------------------------------
// Save Shows for Current User
// ---------------------------------------------------------------------------

export interface SaveShowsForCurrentUserInput {
  ids: readonly string[];
}

/** @see docs/api/shows.md#save-shows-for-current-user */
export async function saveShowsForCurrentUser(
  client: HttpClient,
  input: SaveShowsForCurrentUserInput,
): Promise<void> {
  await client.request<unknown>({
    method: 'PUT',
    path: '/me/shows',
    query: { ids: input.ids },
  });
}

// ---------------------------------------------------------------------------
// Remove User's Saved Shows
// ---------------------------------------------------------------------------

export interface RemoveUsersSavedShowsInput {
  ids: readonly string[];
  market?: Market;
}

/** @see docs/api/shows.md#remove-users-saved-shows */
export async function removeUsersSavedShows(
  client: HttpClient,
  input: RemoveUsersSavedShowsInput,
): Promise<void> {
  await client.request<unknown>({
    method: 'DELETE',
    path: '/me/shows',
    query: {
      ids: input.ids,
      market: input.market,
    },
  });
}

// ---------------------------------------------------------------------------
// Check User's Saved Shows
// ---------------------------------------------------------------------------

export interface CheckUsersSavedShowsInput {
  ids: readonly string[];
}
export type CheckUsersSavedShowsOutput = boolean[];

/** @see docs/api/shows.md#check-users-saved-shows */
export function checkUsersSavedShows(
  client: HttpClient,
  input: CheckUsersSavedShowsInput,
): Promise<CheckUsersSavedShowsOutput> {
  return client.request<CheckUsersSavedShowsOutput>({
    method: 'GET',
    path: '/me/shows/contains',
    query: { ids: input.ids },
  });
}
