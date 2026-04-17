/**
 * Users resource — 1:1 with `docs/api/users.md`.
 *
 * Covers Profile, Follow (artists/users/playlists), and Top Items.
 *
 * @module resources/users
 */

import { type HttpClient } from '../client/http.js';
import {
  type ArtistObject,
  type CursorPaging,
  type Paging,
  type PrivateUserObject,
  type PublicUserObject,
  type TrackObject,
} from '../client/types.js';

// ---------------------------------------------------------------------------
// Get Current User's Profile
// ---------------------------------------------------------------------------

export type GetCurrentUsersProfileOutput = PrivateUserObject;

/** @see docs/api/users.md#get-current-users-profile */
export function getCurrentUsersProfile(
  client: HttpClient,
): Promise<GetCurrentUsersProfileOutput> {
  return client.request<GetCurrentUsersProfileOutput>({
    method: 'GET',
    path: '/me',
  });
}

// ---------------------------------------------------------------------------
// Get User's Top Items
// ---------------------------------------------------------------------------

export type TopItemType = 'artists' | 'tracks';
export type TimeRange = 'long_term' | 'medium_term' | 'short_term';

export interface GetUsersTopItemsInput {
  type: TopItemType;
  time_range?: TimeRange;
  limit?: number;
  offset?: number;
}
export type GetUsersTopItemsOutput =
  | Paging<ArtistObject>
  | Paging<TrackObject>;

/** @see docs/api/users.md#get-users-top-items */
export function getUsersTopItems(
  client: HttpClient,
  input: GetUsersTopItemsInput,
): Promise<GetUsersTopItemsOutput> {
  return client.request<GetUsersTopItemsOutput>({
    method: 'GET',
    path: '/me/top/{type}',
    pathParams: { type: input.type },
    query: {
      time_range: input.time_range,
      limit: input.limit,
      offset: input.offset,
    },
  });
}

// ---------------------------------------------------------------------------
// Get User's Profile
// ---------------------------------------------------------------------------

export interface GetUsersProfileInput {
  user_id: string;
}
export type GetUsersProfileOutput = PublicUserObject;

/** @see docs/api/users.md#get-users-profile */
export function getUsersProfile(
  client: HttpClient,
  input: GetUsersProfileInput,
): Promise<GetUsersProfileOutput> {
  return client.request<GetUsersProfileOutput>({
    method: 'GET',
    path: '/users/{user_id}',
    pathParams: { user_id: input.user_id },
  });
}

// ---------------------------------------------------------------------------
// Follow Playlist
// ---------------------------------------------------------------------------

export interface FollowPlaylistInput {
  playlist_id: string;
  public?: boolean;
}

/** @see docs/api/users.md#follow-playlist */
export function followPlaylist(
  client: HttpClient,
  input: FollowPlaylistInput,
): Promise<void> {
  const body: { public: boolean } = {
    public: input.public ?? true,
  };
  return client
    .request<unknown>({
      method: 'PUT',
      path: '/playlists/{playlist_id}/followers',
      pathParams: { playlist_id: input.playlist_id },
      body,
    })
    .then(() => undefined);
}

// ---------------------------------------------------------------------------
// Unfollow Playlist
// ---------------------------------------------------------------------------

export interface UnfollowPlaylistInput {
  playlist_id: string;
}

/** @see docs/api/users.md#unfollow-playlist */
export function unfollowPlaylist(
  client: HttpClient,
  input: UnfollowPlaylistInput,
): Promise<void> {
  return client
    .request<unknown>({
      method: 'DELETE',
      path: '/playlists/{playlist_id}/followers',
      pathParams: { playlist_id: input.playlist_id },
    })
    .then(() => undefined);
}

// ---------------------------------------------------------------------------
// Get Followed Artists
// ---------------------------------------------------------------------------

export interface GetFollowedArtistsInput {
  /** Currently only `'artist'` is accepted by the API. */
  type: 'artist';
  after?: string;
  limit?: number;
}
export interface GetFollowedArtistsOutput {
  artists: CursorPaging<ArtistObject>;
}

/** @see docs/api/users.md#get-followed-artists */
export function getFollowedArtists(
  client: HttpClient,
  input: GetFollowedArtistsInput,
): Promise<GetFollowedArtistsOutput> {
  return client.request<GetFollowedArtistsOutput>({
    method: 'GET',
    path: '/me/following',
    query: {
      type: input.type,
      after: input.after,
      limit: input.limit,
    },
  });
}

// ---------------------------------------------------------------------------
// Follow Artists or Users
// ---------------------------------------------------------------------------

export type FollowTargetType = 'artist' | 'user';

export interface FollowArtistsOrUsersInput {
  type: FollowTargetType;
  ids: readonly string[];
}

/** @see docs/api/users.md#follow-artists-or-users */
export function followArtistsOrUsers(
  client: HttpClient,
  input: FollowArtistsOrUsersInput,
): Promise<void> {
  return client
    .request<unknown>({
      method: 'PUT',
      path: '/me/following',
      query: { type: input.type, ids: input.ids },
      body: { ids: [...input.ids] },
    })
    .then(() => undefined);
}

// ---------------------------------------------------------------------------
// Unfollow Artists or Users
// ---------------------------------------------------------------------------

export interface UnfollowArtistsOrUsersInput {
  type: FollowTargetType;
  ids: readonly string[];
}

/** @see docs/api/users.md#unfollow-artists-or-users */
export function unfollowArtistsOrUsers(
  client: HttpClient,
  input: UnfollowArtistsOrUsersInput,
): Promise<void> {
  return client
    .request<unknown>({
      method: 'DELETE',
      path: '/me/following',
      query: { type: input.type, ids: input.ids },
      body: { ids: [...input.ids] },
    })
    .then(() => undefined);
}

// ---------------------------------------------------------------------------
// Check If Current User Follows Artists or Users
// ---------------------------------------------------------------------------

export interface CheckIfCurrentUserFollowsInput {
  type: FollowTargetType;
  ids: readonly string[];
}
export type CheckIfCurrentUserFollowsOutput = boolean[];

/** @see docs/api/users.md#check-if-current-user-follows-artists-or-users */
export function checkIfCurrentUserFollows(
  client: HttpClient,
  input: CheckIfCurrentUserFollowsInput,
): Promise<CheckIfCurrentUserFollowsOutput> {
  return client.request<CheckIfCurrentUserFollowsOutput>({
    method: 'GET',
    path: '/me/following/contains',
    query: { type: input.type, ids: input.ids },
  });
}
