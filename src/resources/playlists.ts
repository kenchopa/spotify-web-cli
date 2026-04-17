/**
 * Playlists resource — 1:1 with `docs/api/playlists.md` (excluding the
 * deprecated `featured-playlists` and `categories/{id}/playlists` endpoints).
 *
 * @module resources/playlists
 */

import { type HttpClient } from '../client/http.js';
import {
  type Image,
  type Market,
  type Paging,
  type PlaylistObject,
  type PlaylistTrackObject,
  type SimplifiedPlaylistObject,
} from '../client/types.js';

// ---------------------------------------------------------------------------
// Get Playlist
// ---------------------------------------------------------------------------

export interface GetPlaylistInput {
  playlist_id: string;
  market?: Market;
  fields?: string;
  additional_types?: readonly ('track' | 'episode')[];
}
export type GetPlaylistOutput = PlaylistObject;

/** @see docs/api/playlists.md#get-playlist */
export function getPlaylist(
  client: HttpClient,
  input: GetPlaylistInput,
): Promise<GetPlaylistOutput> {
  return client.request<GetPlaylistOutput>({
    method: 'GET',
    path: '/playlists/{playlist_id}',
    pathParams: { playlist_id: input.playlist_id },
    query: {
      market: input.market,
      fields: input.fields,
      additional_types: input.additional_types,
    },
  });
}

// ---------------------------------------------------------------------------
// Change Playlist Details
// ---------------------------------------------------------------------------

export interface ChangePlaylistDetailsInput {
  playlist_id: string;
  name?: string;
  public?: boolean;
  collaborative?: boolean;
  description?: string;
}

/** @see docs/api/playlists.md#change-playlist-details */
export async function changePlaylistDetails(
  client: HttpClient,
  input: ChangePlaylistDetailsInput,
): Promise<void> {
  const body: Record<string, string | boolean> = {};
  if (input.name !== undefined) body.name = input.name;
  if (input.public !== undefined) body.public = input.public;
  if (input.collaborative !== undefined) body.collaborative = input.collaborative;
  if (input.description !== undefined) body.description = input.description;
  await client.request<unknown>({
    method: 'PUT',
    path: '/playlists/{playlist_id}',
    pathParams: { playlist_id: input.playlist_id },
    body,
  });
}

// ---------------------------------------------------------------------------
// Get Playlist Items
// ---------------------------------------------------------------------------

export interface GetPlaylistItemsInput {
  playlist_id: string;
  market?: Market;
  fields?: string;
  limit?: number;
  offset?: number;
  additional_types?: readonly ('track' | 'episode')[];
}
export type GetPlaylistItemsOutput = Paging<PlaylistTrackObject>;

/** @see docs/api/playlists.md#get-playlist-items */
export function getPlaylistItems(
  client: HttpClient,
  input: GetPlaylistItemsInput,
): Promise<GetPlaylistItemsOutput> {
  return client.request<GetPlaylistItemsOutput>({
    method: 'GET',
    path: '/playlists/{playlist_id}/tracks',
    pathParams: { playlist_id: input.playlist_id },
    query: {
      market: input.market,
      fields: input.fields,
      limit: input.limit,
      offset: input.offset,
      additional_types: input.additional_types,
    },
  });
}

// ---------------------------------------------------------------------------
// Update Playlist Items (reorder / replace)
// ---------------------------------------------------------------------------

export type UpdatePlaylistItemsInput =
  | {
      playlist_id: string;
      uris: readonly string[];
    }
  | {
      playlist_id: string;
      range_start: number;
      insert_before: number;
      range_length?: number;
      snapshot_id?: string;
    };

export interface UpdatePlaylistItemsOutput {
  snapshot_id: string;
}

/** @see docs/api/playlists.md#update-playlist-items */
export function updatePlaylistItems(
  client: HttpClient,
  input: UpdatePlaylistItemsInput,
): Promise<UpdatePlaylistItemsOutput> {
  const body: Record<string, unknown> = {};
  if ('uris' in input) {
    body.uris = input.uris;
  } else {
    body.range_start = input.range_start;
    body.insert_before = input.insert_before;
    if (input.range_length !== undefined) body.range_length = input.range_length;
    if (input.snapshot_id !== undefined) body.snapshot_id = input.snapshot_id;
  }
  return client.request<UpdatePlaylistItemsOutput>({
    method: 'PUT',
    path: '/playlists/{playlist_id}/tracks',
    pathParams: { playlist_id: input.playlist_id },
    body,
  });
}

// ---------------------------------------------------------------------------
// Add Items to Playlist
// ---------------------------------------------------------------------------

export interface AddItemsToPlaylistInput {
  playlist_id: string;
  uris: readonly string[];
  position?: number;
}
export interface AddItemsToPlaylistOutput {
  snapshot_id: string;
}

/** @see docs/api/playlists.md#add-items-to-playlist */
export function addItemsToPlaylist(
  client: HttpClient,
  input: AddItemsToPlaylistInput,
): Promise<AddItemsToPlaylistOutput> {
  const body: Record<string, unknown> = { uris: input.uris };
  if (input.position !== undefined) body.position = input.position;
  return client.request<AddItemsToPlaylistOutput>({
    method: 'POST',
    path: '/playlists/{playlist_id}/tracks',
    pathParams: { playlist_id: input.playlist_id },
    body,
  });
}

// ---------------------------------------------------------------------------
// Remove Playlist Items
// ---------------------------------------------------------------------------

export interface RemovePlaylistItemsInput {
  playlist_id: string;
  tracks: readonly { uri: string }[];
  snapshot_id?: string;
}
export interface RemovePlaylistItemsOutput {
  snapshot_id: string;
}

/** @see docs/api/playlists.md#remove-playlist-items */
export function removePlaylistItems(
  client: HttpClient,
  input: RemovePlaylistItemsInput,
): Promise<RemovePlaylistItemsOutput> {
  const body: Record<string, unknown> = { tracks: input.tracks };
  if (input.snapshot_id !== undefined) body.snapshot_id = input.snapshot_id;
  return client.request<RemovePlaylistItemsOutput>({
    method: 'DELETE',
    path: '/playlists/{playlist_id}/tracks',
    pathParams: { playlist_id: input.playlist_id },
    body,
  });
}

// ---------------------------------------------------------------------------
// Get Current User's Playlists
// ---------------------------------------------------------------------------

export interface GetCurrentUsersPlaylistsInput {
  limit?: number;
  offset?: number;
}
export type GetCurrentUsersPlaylistsOutput = Paging<SimplifiedPlaylistObject>;

/** @see docs/api/playlists.md#get-current-users-playlists */
export function getCurrentUsersPlaylists(
  client: HttpClient,
  input?: GetCurrentUsersPlaylistsInput,
): Promise<GetCurrentUsersPlaylistsOutput> {
  return client.request<GetCurrentUsersPlaylistsOutput>({
    method: 'GET',
    path: '/me/playlists',
    query: {
      limit: input?.limit,
      offset: input?.offset,
    },
  });
}

// ---------------------------------------------------------------------------
// Get User's Playlists
// ---------------------------------------------------------------------------

export interface GetUsersPlaylistsInput {
  user_id: string;
  limit?: number;
  offset?: number;
}
export type GetUsersPlaylistsOutput = Paging<SimplifiedPlaylistObject>;

/** @see docs/api/playlists.md#get-users-playlists */
export function getUsersPlaylists(
  client: HttpClient,
  input: GetUsersPlaylistsInput,
): Promise<GetUsersPlaylistsOutput> {
  return client.request<GetUsersPlaylistsOutput>({
    method: 'GET',
    path: '/users/{user_id}/playlists',
    pathParams: { user_id: input.user_id },
    query: {
      limit: input.limit,
      offset: input.offset,
    },
  });
}

// ---------------------------------------------------------------------------
// Create Playlist
// ---------------------------------------------------------------------------

export interface CreatePlaylistInput {
  user_id: string;
  name: string;
  public?: boolean;
  collaborative?: boolean;
  description?: string;
}
export type CreatePlaylistOutput = PlaylistObject;

/** @see docs/api/playlists.md#create-playlist */
export function createPlaylist(
  client: HttpClient,
  input: CreatePlaylistInput,
): Promise<CreatePlaylistOutput> {
  const body: Record<string, string | boolean> = { name: input.name };
  if (input.public !== undefined) body.public = input.public;
  if (input.collaborative !== undefined) body.collaborative = input.collaborative;
  if (input.description !== undefined) body.description = input.description;
  return client.request<CreatePlaylistOutput>({
    method: 'POST',
    path: '/users/{user_id}/playlists',
    pathParams: { user_id: input.user_id },
    body,
  });
}

// ---------------------------------------------------------------------------
// Get Playlist Cover Image
// ---------------------------------------------------------------------------

export interface GetPlaylistCoverImageInput {
  playlist_id: string;
}
export type GetPlaylistCoverImageOutput = Image[];

/** @see docs/api/playlists.md#get-playlist-cover-image */
export function getPlaylistCoverImage(
  client: HttpClient,
  input: GetPlaylistCoverImageInput,
): Promise<GetPlaylistCoverImageOutput> {
  return client.request<GetPlaylistCoverImageOutput>({
    method: 'GET',
    path: '/playlists/{playlist_id}/images',
    pathParams: { playlist_id: input.playlist_id },
  });
}

// ---------------------------------------------------------------------------
// Add Custom Playlist Cover Image
// ---------------------------------------------------------------------------

export interface AddCustomPlaylistCoverImageInput {
  playlist_id: string;
  /** Base64-encoded JPEG bytes. Max 256 KB payload. */
  image: string;
}

/** @see docs/api/playlists.md#add-custom-playlist-cover-image */
export function addCustomPlaylistCoverImage(
  client: HttpClient,
  input: AddCustomPlaylistCoverImageInput,
): Promise<void> {
  return client
    .request<unknown>({
      method: 'PUT',
      path: '/playlists/{playlist_id}/images',
      pathParams: { playlist_id: input.playlist_id },
      body: input.image,
      contentType: 'image/jpeg',
    })
    .then(() => undefined);
}

// ---------------------------------------------------------------------------
// Alias — pre-encoded upload path used by the CLI `upload-cover` command.
// The command reads the file and base64-encodes it before calling the resource,
// keeping the resource function hermetic (no fs).
// ---------------------------------------------------------------------------

export interface UploadPlaylistCoverImageInput {
  playlistId: string;
  jpegBase64: string;
}

/** Thin wrapper over {@link addCustomPlaylistCoverImage} matching the CLI-facing name/shape. */
export function uploadPlaylistCoverImage(
  client: HttpClient,
  input: UploadPlaylistCoverImageInput,
): Promise<void> {
  return addCustomPlaylistCoverImage(client, {
    playlist_id: input.playlistId,
    image: input.jpegBase64,
  });
}
