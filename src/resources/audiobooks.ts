/**
 * Audiobooks resource — 1:1 with `docs/api/audiobooks.md`.
 *
 * @module resources/audiobooks
 */

import { type HttpClient } from '../client/http.js';
import {
  type AudiobookObject,
  type Market,
  type Paging,
  type SimplifiedAudiobookObject,
  type SimplifiedChapterObject,
} from '../client/types.js';

// ---------------------------------------------------------------------------
// Get Audiobook
// ---------------------------------------------------------------------------

export interface GetAudiobookInput {
  id: string;
  market?: Market;
}
export type GetAudiobookOutput = AudiobookObject;

/** @see docs/api/audiobooks.md#get-audiobook */
export function getAudiobook(
  client: HttpClient,
  input: GetAudiobookInput,
): Promise<GetAudiobookOutput> {
  return client.get<GetAudiobookOutput>('/audiobooks/{id}', {
    pathParams: { id: input.id },
    query: { market: input.market },
  });
}

// ---------------------------------------------------------------------------
// Get Several Audiobooks
// ---------------------------------------------------------------------------

export interface GetSeveralAudiobooksInput {
  ids: readonly string[];
  market?: Market;
}
export interface GetSeveralAudiobooksOutput {
  audiobooks: (AudiobookObject | null)[];
}

/** @see docs/api/audiobooks.md#get-several-audiobooks */
export function getSeveralAudiobooks(
  client: HttpClient,
  input: GetSeveralAudiobooksInput,
): Promise<GetSeveralAudiobooksOutput> {
  return client.get<GetSeveralAudiobooksOutput>('/audiobooks', {
    query: { ids: input.ids, market: input.market },
  });
}

// ---------------------------------------------------------------------------
// Get Audiobook Chapters
// ---------------------------------------------------------------------------

export interface GetAudiobookChaptersInput {
  id: string;
  market?: Market;
  limit?: number;
  offset?: number;
}
export type GetAudiobookChaptersOutput = Paging<SimplifiedChapterObject>;

/** @see docs/api/audiobooks.md#get-audiobook-chapters */
export function getAudiobookChapters(
  client: HttpClient,
  input: GetAudiobookChaptersInput,
): Promise<GetAudiobookChaptersOutput> {
  return client.get<GetAudiobookChaptersOutput>('/audiobooks/{id}/chapters', {
    pathParams: { id: input.id },
    query: {
      market: input.market,
      limit: input.limit,
      offset: input.offset,
    },
  });
}

// ---------------------------------------------------------------------------
// Get User's Saved Audiobooks
// ---------------------------------------------------------------------------

export interface GetUsersSavedAudiobooksInput {
  limit?: number;
  offset?: number;
}
export type GetUsersSavedAudiobooksOutput = Paging<SimplifiedAudiobookObject>;

/** @see docs/api/audiobooks.md#get-users-saved-audiobooks */
export function getUsersSavedAudiobooks(
  client: HttpClient,
  input?: GetUsersSavedAudiobooksInput,
): Promise<GetUsersSavedAudiobooksOutput> {
  return client.get<GetUsersSavedAudiobooksOutput>('/me/audiobooks', {
    query: {
      limit: input?.limit,
      offset: input?.offset,
    },
  });
}

// ---------------------------------------------------------------------------
// Save Audiobooks for Current User
// ---------------------------------------------------------------------------

export interface SaveAudiobooksForCurrentUserInput {
  ids: readonly string[];
}

/** @see docs/api/audiobooks.md#save-audiobooks-for-current-user */
export async function saveAudiobooksForCurrentUser(
  client: HttpClient,
  input: SaveAudiobooksForCurrentUserInput,
): Promise<void> {
  await client.put<unknown>('/me/audiobooks', undefined, {
    query: { ids: input.ids },
  });
}

// ---------------------------------------------------------------------------
// Remove User's Saved Audiobooks
// ---------------------------------------------------------------------------

export interface RemoveUsersSavedAudiobooksInput {
  ids: readonly string[];
}

/** @see docs/api/audiobooks.md#remove-users-saved-audiobooks */
export async function removeUsersSavedAudiobooks(
  client: HttpClient,
  input: RemoveUsersSavedAudiobooksInput,
): Promise<void> {
  await client.delete<unknown>('/me/audiobooks', {
    query: { ids: input.ids },
  });
}

// ---------------------------------------------------------------------------
// Check User's Saved Audiobooks
// ---------------------------------------------------------------------------

export interface CheckUsersSavedAudiobooksInput {
  ids: readonly string[];
}
export type CheckUsersSavedAudiobooksOutput = boolean[];

/** @see docs/api/audiobooks.md#check-users-saved-audiobooks */
export function checkUsersSavedAudiobooks(
  client: HttpClient,
  input: CheckUsersSavedAudiobooksInput,
): Promise<CheckUsersSavedAudiobooksOutput> {
  return client.get<CheckUsersSavedAudiobooksOutput>('/me/audiobooks/contains', {
    query: { ids: input.ids },
  });
}
