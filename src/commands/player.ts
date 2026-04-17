/**
 * `spotify player ...` commander sub-program.
 *
 * All write actions require Spotify Premium on the target account. Scopes
 * are surfaced in each sub-command's `description` for `--help` visibility.
 *
 * @module commands/player
 */

import { type Command } from 'commander';

import { createAppTokenProvider, createUserTokenProvider } from '../auth/index.js';
import {
  createHttpClient,
  type HttpClient,
  type TokenProvider,
} from '../client/http.js';
import { type Market, type RepeatState } from '../client/types.js';
import { render, type OutputFormat } from '../output/format.js';
import * as player from '../resources/player.js';

interface GlobalOpts {
  format?: OutputFormat;
  market?: string;
  limit?: string;
  offset?: string;
  verbose?: boolean;
  appAuth?: boolean;
  clientId?: string;
  clientSecret?: string;
}

function readGlobals(cmd: Command): GlobalOpts {
  return cmd.optsWithGlobals<GlobalOpts>();
}

function resolveFormat(opts: GlobalOpts): OutputFormat {
  return opts.format ?? 'json';
}

function buildTokenProvider(opts: GlobalOpts): TokenProvider {
  const env = process.env;
  const clientId = opts.clientId ?? env.SPOTIFY_CLIENT_ID ?? '';
  if (opts.appAuth === true) {
    const clientSecret = opts.clientSecret ?? env.SPOTIFY_CLIENT_SECRET ?? '';
    return createAppTokenProvider({ clientId, clientSecret });
  }
  return createUserTokenProvider({ clientId });
}

function buildClient(opts: GlobalOpts): HttpClient {
  return createHttpClient({ tokenProvider: buildTokenProvider(opts) });
}

function emit(data: unknown, format: OutputFormat): void {
  const text = render(data, format);
  process.stdout.write(text);
  if (!text.endsWith('\n')) process.stdout.write('\n');
}

function parseIntOpt(value: string | undefined): number | undefined {
  if (value === undefined) return undefined;
  const n = Number.parseInt(value, 10);
  return Number.isNaN(n) ? undefined : n;
}

function parseIntRequired(value: string, label: string): number {
  const n = Number.parseInt(value, 10);
  if (Number.isNaN(n)) {
    throw new Error(`Invalid ${label}: "${value}" is not an integer`);
  }
  return n;
}

function asMarket(value: string | undefined): Market | undefined {
  return value === undefined ? undefined : (value as Market);
}

function parseAdditionalTypes(
  raw: string | undefined,
): ('track' | 'episode')[] | undefined {
  if (raw === undefined) return undefined;
  const parts = raw
    .split(',')
    .map((p) => p.trim())
    .filter((p) => p.length > 0);
  const valid: ('track' | 'episode')[] = [];
  for (const part of parts) {
    if (part === 'track' || part === 'episode') {
      valid.push(part);
    } else {
      throw new Error(
        `Invalid additional_types value "${part}" — expected "track" or "episode"`,
      );
    }
  }
  return valid.length === 0 ? undefined : valid;
}

function parseRepeatState(raw: string): RepeatState {
  if (raw === 'track' || raw === 'context' || raw === 'off') {
    return raw;
  }
  throw new Error(
    `Invalid --state "${raw}" — expected one of: track, context, off`,
  );
}

function parseBoolean(raw: string, label: string): boolean {
  if (raw === 'true') return true;
  if (raw === 'false') return false;
  throw new Error(`Invalid ${label} "${raw}" — expected "true" or "false"`);
}

/** Omit keys whose values are `undefined` (needed for `exactOptionalPropertyTypes`). */
function compact<T extends Record<string, unknown>>(obj: T): Partial<T> {
  const out: Partial<T> = {};
  for (const key of Object.keys(obj) as (keyof T)[]) {
    const value = obj[key];
    if (value !== undefined) {
      out[key] = value;
    }
  }
  return out;
}

export function registerPlayerCommands(program: Command): Command {
  const playerCmd = program
    .command('player')
    .description('Control and inspect Spotify playback (Premium required for writes)');

  playerCmd
    .command('state')
    .description('Get current playback state (scope: user-read-playback-state)')
    .option('--market <code>', 'ISO 3166-1 alpha-2 market')
    .option('--additional-types <types>', 'Comma-separated: track,episode')
    .action(
      async (
        localOpts: { additionalTypes?: string },
        cmd: Command,
      ) => {
        const globals = readGlobals(cmd);
        const format = resolveFormat(globals);
        const input = compact({
          market: asMarket(globals.market),
          additional_types: parseAdditionalTypes(localOpts.additionalTypes),
        }) as player.GetPlaybackStateInput;
        const result = await player.getPlaybackState(buildClient(globals), input);
        emit(result, format);
      },
    );

  playerCmd
    .command('transfer')
    .description('Transfer playback to a device (scope: user-modify-playback-state)')
    .requiredOption('--device-id <id>', 'Target device ID')
    .option('--play', 'Start playback on the new device')
    .action(
      async (
        localOpts: { deviceId: string; play?: boolean },
        cmd: Command,
      ) => {
        const globals = readGlobals(cmd);
        const format = resolveFormat(globals);
        const input: player.TransferPlaybackInput =
          localOpts.play === true
            ? { device_ids: [localOpts.deviceId], play: true }
            : { device_ids: [localOpts.deviceId] };
        await player.transferPlayback(buildClient(globals), input);
        emit({ ok: true }, format);
      },
    );

  playerCmd
    .command('devices')
    .description('List available playback devices (scope: user-read-playback-state)')
    .action(async (_opts, cmd: Command) => {
      const globals = readGlobals(cmd);
      const format = resolveFormat(globals);
      const result = await player.getAvailableDevices(buildClient(globals));
      emit(result, format);
    });

  playerCmd
    .command('now-playing')
    .description(
      'Get the currently playing item (scope: user-read-currently-playing)',
    )
    .option('--market <code>', 'ISO 3166-1 alpha-2 market')
    .option('--additional-types <types>', 'Comma-separated: track,episode')
    .action(
      async (
        localOpts: { additionalTypes?: string },
        cmd: Command,
      ) => {
        const globals = readGlobals(cmd);
        const format = resolveFormat(globals);
        const input = compact({
          market: asMarket(globals.market),
          additional_types: parseAdditionalTypes(localOpts.additionalTypes),
        }) as player.GetCurrentlyPlayingTrackInput;
        const result = await player.getCurrentlyPlayingTrack(
          buildClient(globals),
          input,
        );
        emit(result, format);
      },
    );

  playerCmd
    .command('play')
    .description('Start or resume playback (scope: user-modify-playback-state)')
    .option('--device-id <id>', 'Target device')
    .option('--context-uri <uri>', 'Album, artist, or playlist URI')
    .option('--uris <uris>', 'Comma-separated track URIs to play')
    .option('--offset-position <n>', 'Start position within context')
    .option('--offset-uri <uri>', 'Start URI within context')
    .option('--position-ms <n>', 'Seek position in ms')
    .action(
      async (
        localOpts: {
          deviceId?: string;
          contextUri?: string;
          uris?: string;
          offsetPosition?: string;
          offsetUri?: string;
          positionMs?: string;
        },
        cmd: Command,
      ) => {
        const globals = readGlobals(cmd);
        const format = resolveFormat(globals);
        const uris =
          localOpts.uris === undefined
            ? undefined
            : localOpts.uris
                .split(',')
                .map((u) => u.trim())
                .filter((u) => u.length > 0);
        let offset: player.PlayOffset | undefined;
        if (localOpts.offsetUri !== undefined) {
          offset = { uri: localOpts.offsetUri };
        } else if (localOpts.offsetPosition !== undefined) {
          offset = {
            position: parseIntRequired(localOpts.offsetPosition, '--offset-position'),
          };
        }
        const input = compact({
          device_id: localOpts.deviceId,
          context_uri: localOpts.contextUri,
          uris,
          offset,
          position_ms:
            localOpts.positionMs === undefined
              ? undefined
              : parseIntRequired(localOpts.positionMs, '--position-ms'),
        }) as player.StartResumePlaybackInput;
        await player.startResumePlayback(buildClient(globals), input);
        emit({ ok: true }, format);
      },
    );

  playerCmd
    .command('pause')
    .description('Pause playback (scope: user-modify-playback-state)')
    .option('--device-id <id>', 'Target device')
    .action(async (localOpts: { deviceId?: string }, cmd: Command) => {
      const globals = readGlobals(cmd);
      const format = resolveFormat(globals);
      const input = compact({
        device_id: localOpts.deviceId,
      }) as player.PausePlaybackInput;
      await player.pausePlayback(buildClient(globals), input);
      emit({ ok: true }, format);
    });

  playerCmd
    .command('next')
    .description('Skip to next track (scope: user-modify-playback-state)')
    .option('--device-id <id>', 'Target device')
    .action(async (localOpts: { deviceId?: string }, cmd: Command) => {
      const globals = readGlobals(cmd);
      const format = resolveFormat(globals);
      const input = compact({
        device_id: localOpts.deviceId,
      }) as player.SkipToNextInput;
      await player.skipToNext(buildClient(globals), input);
      emit({ ok: true }, format);
    });

  playerCmd
    .command('previous')
    .description('Skip to previous track (scope: user-modify-playback-state)')
    .option('--device-id <id>', 'Target device')
    .action(async (localOpts: { deviceId?: string }, cmd: Command) => {
      const globals = readGlobals(cmd);
      const format = resolveFormat(globals);
      const input = compact({
        device_id: localOpts.deviceId,
      }) as player.SkipToPreviousInput;
      await player.skipToPrevious(buildClient(globals), input);
      emit({ ok: true }, format);
    });

  playerCmd
    .command('seek')
    .description(
      'Seek to position in current track (scope: user-modify-playback-state)',
    )
    .requiredOption('--position-ms <n>', 'Position in milliseconds (>= 0)')
    .option('--device-id <id>', 'Target device')
    .action(
      async (
        localOpts: { positionMs: string; deviceId?: string },
        cmd: Command,
      ) => {
        const globals = readGlobals(cmd);
        const format = resolveFormat(globals);
        const input = compact({
          position_ms: parseIntRequired(localOpts.positionMs, '--position-ms'),
          device_id: localOpts.deviceId,
        }) as player.SeekToPositionInput;
        await player.seekToPosition(buildClient(globals), input);
        emit({ ok: true }, format);
      },
    );

  playerCmd
    .command('repeat')
    .description('Set repeat mode (scope: user-modify-playback-state)')
    .requiredOption('--state <state>', 'One of: track, context, off')
    .option('--device-id <id>', 'Target device')
    .action(
      async (
        localOpts: { state: string; deviceId?: string },
        cmd: Command,
      ) => {
        const globals = readGlobals(cmd);
        const format = resolveFormat(globals);
        const input = compact({
          state: parseRepeatState(localOpts.state),
          device_id: localOpts.deviceId,
        }) as player.SetRepeatModeInput;
        await player.setRepeatMode(buildClient(globals), input);
        emit({ ok: true }, format);
      },
    );

  playerCmd
    .command('volume')
    .description('Set playback volume (scope: user-modify-playback-state)')
    .requiredOption('--volume-percent <n>', 'Volume 0-100')
    .option('--device-id <id>', 'Target device')
    .action(
      async (
        localOpts: { volumePercent: string; deviceId?: string },
        cmd: Command,
      ) => {
        const globals = readGlobals(cmd);
        const format = resolveFormat(globals);
        const input = compact({
          volume_percent: parseIntRequired(
            localOpts.volumePercent,
            '--volume-percent',
          ),
          device_id: localOpts.deviceId,
        }) as player.SetPlaybackVolumeInput;
        await player.setPlaybackVolume(buildClient(globals), input);
        emit({ ok: true }, format);
      },
    );

  playerCmd
    .command('shuffle')
    .description('Toggle shuffle mode (scope: user-modify-playback-state)')
    .requiredOption('--state <state>', 'true or false')
    .option('--device-id <id>', 'Target device')
    .action(
      async (
        localOpts: { state: string; deviceId?: string },
        cmd: Command,
      ) => {
        const globals = readGlobals(cmd);
        const format = resolveFormat(globals);
        const input = compact({
          state: parseBoolean(localOpts.state, '--state'),
          device_id: localOpts.deviceId,
        }) as player.TogglePlaybackShuffleInput;
        await player.togglePlaybackShuffle(buildClient(globals), input);
        emit({ ok: true }, format);
      },
    );

  playerCmd
    .command('recently-played')
    .description('Get recently played tracks (scope: user-read-recently-played)')
    .option('--limit <n>', 'Items per page (1-50, default 20)')
    .option('--after <ms>', 'Return items played after this Unix ms cursor')
    .option('--before <ms>', 'Return items played before this Unix ms cursor')
    .action(
      async (
        localOpts: { limit?: string; after?: string; before?: string },
        cmd: Command,
      ) => {
        const globals = readGlobals(cmd);
        const format = resolveFormat(globals);
        const input = compact({
          limit: parseIntOpt(localOpts.limit ?? globals.limit),
          after: parseIntOpt(localOpts.after),
          before: parseIntOpt(localOpts.before),
        }) as player.GetRecentlyPlayedTracksInput;
        const result = await player.getRecentlyPlayedTracks(
          buildClient(globals),
          input,
        );
        emit(result, format);
      },
    );

  playerCmd
    .command('queue')
    .description(
      'Get the current queue (scope: user-read-currently-playing, user-read-playback-state)',
    )
    .action(async (_opts, cmd: Command) => {
      const globals = readGlobals(cmd);
      const format = resolveFormat(globals);
      const result = await player.getUsersQueue(buildClient(globals));
      emit(result, format);
    });

  playerCmd
    .command('queue-add')
    .description('Add an item to the playback queue (scope: user-modify-playback-state)')
    .requiredOption('--uri <uri>', 'Track or episode URI')
    .option('--device-id <id>', 'Target device')
    .action(
      async (
        localOpts: { uri: string; deviceId?: string },
        cmd: Command,
      ) => {
        const globals = readGlobals(cmd);
        const format = resolveFormat(globals);
        const input = compact({
          uri: localOpts.uri,
          device_id: localOpts.deviceId,
        }) as player.AddItemToPlaybackQueueInput;
        await player.addItemToPlaybackQueue(buildClient(globals), input);
        emit({ ok: true }, format);
      },
    );

  return playerCmd;
}
