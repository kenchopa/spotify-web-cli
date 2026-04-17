/**
 * Player resource — 1:1 with `docs/api/player.md`.
 *
 * Every write endpoint requires Spotify Premium on the target account.
 * Non-2xx responses from Spotify still surface through the HTTP client's
 * typed errors.
 *
 * @module resources/player
 */

import { type HttpClient } from '../client/http.js';
import {
  type CurrentlyPlayingObject,
  type CursorPaging,
  type DeviceObject,
  type Market,
  type PlaybackStateObject,
  type PlayHistoryObject,
  type QueueObject,
  type RepeatState,
} from '../client/types.js';

// ---------------------------------------------------------------------------
// Get Playback State
// ---------------------------------------------------------------------------

export interface GetPlaybackStateInput {
  market?: Market;
  additional_types?: readonly ('track' | 'episode')[];
}
/** `null` when Spotify returns 204 No Content (nothing playing). */
export type GetPlaybackStateOutput = PlaybackStateObject | null;

/** @see docs/api/player.md#get-playback-state */
export async function getPlaybackState(
  client: HttpClient,
  input?: GetPlaybackStateInput,
): Promise<GetPlaybackStateOutput> {
  const result = await client.get<PlaybackStateObject | undefined>(
    '/me/player',
    {
      query: {
        market: input?.market,
        additional_types: input?.additional_types,
      },
    },
  );
  return result ?? null;
}

// ---------------------------------------------------------------------------
// Transfer Playback
// ---------------------------------------------------------------------------

export interface TransferPlaybackInput {
  device_ids: readonly [string];
  play?: boolean;
}

/** @see docs/api/player.md#transfer-playback */
export async function transferPlayback(
  client: HttpClient,
  input: TransferPlaybackInput,
): Promise<void> {
  const body: { device_ids: readonly [string]; play?: boolean } = {
    device_ids: input.device_ids,
  };
  if (input.play !== undefined) {
    body.play = input.play;
  }
  await client.put<unknown>('/me/player', body);
}

// ---------------------------------------------------------------------------
// Get Available Devices
// ---------------------------------------------------------------------------

export interface GetAvailableDevicesOutput {
  devices: DeviceObject[];
}

/** @see docs/api/player.md#get-available-devices */
export function getAvailableDevices(
  client: HttpClient,
): Promise<GetAvailableDevicesOutput> {
  return client.get<GetAvailableDevicesOutput>('/me/player/devices');
}

// ---------------------------------------------------------------------------
// Get Currently Playing Track
// ---------------------------------------------------------------------------

export interface GetCurrentlyPlayingTrackInput {
  market?: Market;
  additional_types?: readonly ('track' | 'episode')[];
}
/** `null` when Spotify returns 204 No Content. */
export type GetCurrentlyPlayingTrackOutput = CurrentlyPlayingObject | null;

/** @see docs/api/player.md#get-currently-playing-track */
export async function getCurrentlyPlayingTrack(
  client: HttpClient,
  input?: GetCurrentlyPlayingTrackInput,
): Promise<GetCurrentlyPlayingTrackOutput> {
  const result = await client.get<CurrentlyPlayingObject | undefined>(
    '/me/player/currently-playing',
    {
      query: {
        market: input?.market,
        additional_types: input?.additional_types,
      },
    },
  );
  return result ?? null;
}

// ---------------------------------------------------------------------------
// Start / Resume Playback
// ---------------------------------------------------------------------------

export type PlayOffset = { position: number } | { uri: string };

export interface StartResumePlaybackInput {
  device_id?: string;
  context_uri?: string;
  uris?: readonly string[];
  offset?: PlayOffset;
  position_ms?: number;
}

/** @see docs/api/player.md#start-resume-playback */
export async function startResumePlayback(
  client: HttpClient,
  input?: StartResumePlaybackInput,
): Promise<void> {
  const body: {
    context_uri?: string;
    uris?: readonly string[];
    offset?: PlayOffset;
    position_ms?: number;
  } = {};
  if (input?.context_uri !== undefined) body.context_uri = input.context_uri;
  if (input?.uris !== undefined) body.uris = input.uris;
  if (input?.offset !== undefined) body.offset = input.offset;
  if (input?.position_ms !== undefined) body.position_ms = input.position_ms;

  const hasBody = Object.keys(body).length > 0;
  await client.put<unknown>('/me/player/play', hasBody ? body : undefined, {
    query: { device_id: input?.device_id },
  });
}

// ---------------------------------------------------------------------------
// Pause Playback
// ---------------------------------------------------------------------------

export interface PausePlaybackInput {
  device_id?: string;
}

/** @see docs/api/player.md#pause-playback */
export async function pausePlayback(
  client: HttpClient,
  input?: PausePlaybackInput,
): Promise<void> {
  await client.put<unknown>('/me/player/pause', undefined, {
    query: { device_id: input?.device_id },
  });
}

// ---------------------------------------------------------------------------
// Skip To Next
// ---------------------------------------------------------------------------

export interface SkipToNextInput {
  device_id?: string;
}

/** @see docs/api/player.md#skip-to-next */
export async function skipToNext(
  client: HttpClient,
  input?: SkipToNextInput,
): Promise<void> {
  await client.post<unknown>('/me/player/next', undefined, {
    query: { device_id: input?.device_id },
  });
}

// ---------------------------------------------------------------------------
// Skip To Previous
// ---------------------------------------------------------------------------

export interface SkipToPreviousInput {
  device_id?: string;
}

/** @see docs/api/player.md#skip-to-previous */
export async function skipToPrevious(
  client: HttpClient,
  input?: SkipToPreviousInput,
): Promise<void> {
  await client.post<unknown>('/me/player/previous', undefined, {
    query: { device_id: input?.device_id },
  });
}

// ---------------------------------------------------------------------------
// Seek To Position
// ---------------------------------------------------------------------------

export interface SeekToPositionInput {
  position_ms: number;
  device_id?: string;
}

/** @see docs/api/player.md#seek-to-position */
export async function seekToPosition(
  client: HttpClient,
  input: SeekToPositionInput,
): Promise<void> {
  await client.put<unknown>('/me/player/seek', undefined, {
    query: { position_ms: input.position_ms, device_id: input.device_id },
  });
}

// ---------------------------------------------------------------------------
// Set Repeat Mode
// ---------------------------------------------------------------------------

export interface SetRepeatModeInput {
  state: RepeatState;
  device_id?: string;
}

/** @see docs/api/player.md#set-repeat-mode */
export async function setRepeatMode(
  client: HttpClient,
  input: SetRepeatModeInput,
): Promise<void> {
  await client.put<unknown>('/me/player/repeat', undefined, {
    query: { state: input.state, device_id: input.device_id },
  });
}

// ---------------------------------------------------------------------------
// Set Playback Volume
// ---------------------------------------------------------------------------

export interface SetPlaybackVolumeInput {
  volume_percent: number;
  device_id?: string;
}

/** @see docs/api/player.md#set-playback-volume */
export async function setPlaybackVolume(
  client: HttpClient,
  input: SetPlaybackVolumeInput,
): Promise<void> {
  await client.put<unknown>('/me/player/volume', undefined, {
    query: {
      volume_percent: input.volume_percent,
      device_id: input.device_id,
    },
  });
}

// ---------------------------------------------------------------------------
// Toggle Playback Shuffle
// ---------------------------------------------------------------------------

export interface TogglePlaybackShuffleInput {
  state: boolean;
  device_id?: string;
}

/** @see docs/api/player.md#toggle-playback-shuffle */
export async function togglePlaybackShuffle(
  client: HttpClient,
  input: TogglePlaybackShuffleInput,
): Promise<void> {
  await client.put<unknown>('/me/player/shuffle', undefined, {
    query: { state: input.state, device_id: input.device_id },
  });
}

// ---------------------------------------------------------------------------
// Get Recently Played Tracks
// ---------------------------------------------------------------------------

export interface GetRecentlyPlayedTracksInput {
  limit?: number;
  after?: number;
  before?: number;
}
export type GetRecentlyPlayedTracksOutput = CursorPaging<PlayHistoryObject>;

/** @see docs/api/player.md#get-recently-played-tracks */
export function getRecentlyPlayedTracks(
  client: HttpClient,
  input?: GetRecentlyPlayedTracksInput,
): Promise<GetRecentlyPlayedTracksOutput> {
  return client.get<GetRecentlyPlayedTracksOutput>('/me/player/recently-played', {
    query: {
      limit: input?.limit,
      after: input?.after,
      before: input?.before,
    },
  });
}

// ---------------------------------------------------------------------------
// Get the User's Queue
// ---------------------------------------------------------------------------

export type GetUsersQueueOutput = QueueObject;

/** @see docs/api/player.md#get-the-users-queue */
export function getUsersQueue(
  client: HttpClient,
): Promise<GetUsersQueueOutput> {
  return client.get<GetUsersQueueOutput>('/me/player/queue');
}

// ---------------------------------------------------------------------------
// Add Item to Playback Queue
// ---------------------------------------------------------------------------

export interface AddItemToPlaybackQueueInput {
  uri: string;
  device_id?: string;
}

/** @see docs/api/player.md#add-item-to-playback-queue */
export async function addItemToPlaybackQueue(
  client: HttpClient,
  input: AddItemToPlaybackQueueInput,
): Promise<void> {
  await client.post<unknown>('/me/player/queue', undefined, {
    query: { uri: input.uri, device_id: input.device_id },
  });
}
