/**
 * `spotify playlists ...` commander sub-program.
 *
 * @module commands/playlists
 */

import { readFile } from 'node:fs/promises';

import { type Command } from 'commander';

import { createAppTokenProvider, createUserTokenProvider } from '../auth/index.js';
import { createHttpClient, type HttpClient, type TokenProvider } from '../client/http.js';
import { type Market } from '../client/types.js';
import { render, type OutputFormat } from '../output/format.js';
import * as playlists from '../resources/playlists.js';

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
  const clientId = opts.clientId ?? process.env.SPOTIFY_CLIENT_ID ?? '';
  if (opts.appAuth === true) {
    const clientSecret =
      opts.clientSecret ?? process.env.SPOTIFY_CLIENT_SECRET ?? '';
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

function parseUris(raw: string): string[] {
  return raw
    .split(',')
    .map((part) => part.trim())
    .filter((part) => part.length > 0);
}

function parseIntOpt(value: string | undefined): number | undefined {
  if (value === undefined) return undefined;
  const n = Number.parseInt(value, 10);
  return Number.isNaN(n) ? undefined : n;
}

function parseBoolOpt(value: string | undefined): boolean | undefined {
  if (value === undefined) return undefined;
  const normalized = value.trim().toLowerCase();
  if (normalized === 'true' || normalized === '1' || normalized === 'yes') return true;
  if (normalized === 'false' || normalized === '0' || normalized === 'no') return false;
  return undefined;
}

function asMarket(value: string | undefined): Market | undefined {
  return value === undefined ? undefined : (value as Market);
}

function parseAdditionalTypes(
  raw: string | undefined,
): readonly ('track' | 'episode')[] | undefined {
  if (raw === undefined) return undefined;
  const parts: ('track' | 'episode')[] = [];
  for (const token of raw.split(',')) {
    const trimmed = token.trim();
    if (trimmed === 'track' || trimmed === 'episode') {
      parts.push(trimmed);
    }
  }
  return parts.length === 0 ? undefined : parts;
}

/**
 * Assign an optional field to a target object only when the value is defined.
 * Works around `exactOptionalPropertyTypes` by never materializing `undefined`.
 */
function setOptional<T, K extends keyof T>(
  target: T,
  key: K,
  value: T[K] | undefined,
): void {
  if (value !== undefined) {
    target[key] = value;
  }
}

export function registerPlaylistsCommands(program: Command): Command {
  const playlistsCmd = program
    .command('playlists')
    .description('Work with Spotify playlists (read, modify, covers)');

  playlistsCmd
    .command('get <playlist_id>')
    .description('Get a playlist by ID')
    .option('--market <code>', 'ISO 3166-1 alpha-2 market')
    .option('--fields <fields>', 'Dot-path field filter, e.g. items(track(name,uri))')
    .option('--additional-types <types>', 'Comma-separated: track,episode')
    .action(async (playlistId: string, _opts: unknown, cmd: Command) => {
      const globals = readGlobals(cmd);
      const format = resolveFormat(globals);
      const localOpts = cmd.opts<{
        fields?: string;
        additionalTypes?: string;
      }>();
      const input: playlists.GetPlaylistInput = { playlist_id: playlistId };
      setOptional(input, 'market', asMarket(globals.market));
      setOptional(input, 'fields', localOpts.fields);
      setOptional(input, 'additional_types', parseAdditionalTypes(localOpts.additionalTypes));
      const result = await playlists.getPlaylist(buildClient(globals), input);
      emit(result, format);
    });

  playlistsCmd
    .command('update <playlist_id>')
    .description('Update playlist details (scope: playlist-modify-public/private)')
    .option('--name <name>', 'New playlist name')
    .option('--public <boolean>', 'Set public/private')
    .option('--collaborative <boolean>', 'Set collaborative (requires public=false)')
    .option('--description <text>', 'New description')
    .action(async (playlistId: string, _opts: unknown, cmd: Command) => {
      const globals = readGlobals(cmd);
      const format = resolveFormat(globals);
      const localOpts = cmd.opts<{
        name?: string;
        public?: string;
        collaborative?: string;
        description?: string;
      }>();
      const input: playlists.ChangePlaylistDetailsInput = {
        playlist_id: playlistId,
      };
      setOptional(input, 'name', localOpts.name);
      setOptional(input, 'public', parseBoolOpt(localOpts.public));
      setOptional(input, 'collaborative', parseBoolOpt(localOpts.collaborative));
      setOptional(input, 'description', localOpts.description);
      await playlists.changePlaylistDetails(buildClient(globals), input);
      emit({ ok: true }, format);
    });

  playlistsCmd
    .command('items <playlist_id>')
    .description('List playlist items (scope: playlist-read-private for private playlists)')
    .option('--market <code>', 'ISO 3166-1 alpha-2 market')
    .option('--fields <fields>', 'Dot-path field filter')
    .option('--limit <n>', 'Items per page (1-50, default 20)')
    .option('--offset <n>', 'Page offset (default 0)')
    .option('--additional-types <types>', 'Comma-separated: track,episode')
    .action(async (playlistId: string, _opts: unknown, cmd: Command) => {
      const globals = readGlobals(cmd);
      const format = resolveFormat(globals);
      const localOpts = cmd.opts<{
        fields?: string;
        limit?: string;
        offset?: string;
        additionalTypes?: string;
      }>();
      const input: playlists.GetPlaylistItemsInput = { playlist_id: playlistId };
      setOptional(input, 'market', asMarket(globals.market));
      setOptional(input, 'fields', localOpts.fields);
      setOptional(input, 'limit', parseIntOpt(localOpts.limit ?? globals.limit));
      setOptional(input, 'offset', parseIntOpt(localOpts.offset ?? globals.offset));
      setOptional(input, 'additional_types', parseAdditionalTypes(localOpts.additionalTypes));
      const result = await playlists.getPlaylistItems(buildClient(globals), input);
      emit(result, format);
    });

  playlistsCmd
    .command('replace-items <playlist_id>')
    .description('Reorder or replace playlist items (scope: playlist-modify-public/private)')
    .option('--uris <uris>', 'Comma-separated URIs to replace items with (max 100)')
    .option('--range-start <n>', 'Reorder: zero-based start index')
    .option('--insert-before <n>', 'Reorder: zero-based insert-before index')
    .option('--range-length <n>', 'Reorder: number of items in range')
    .option('--snapshot-id <id>', 'Optimistic-concurrency snapshot ID')
    .action(async (playlistId: string, _opts: unknown, cmd: Command) => {
      const globals = readGlobals(cmd);
      const format = resolveFormat(globals);
      const localOpts = cmd.opts<{
        uris?: string;
        rangeStart?: string;
        insertBefore?: string;
        rangeLength?: string;
        snapshotId?: string;
      }>();
      let input: playlists.UpdatePlaylistItemsInput;
      if (localOpts.uris !== undefined) {
        input = {
          playlist_id: playlistId,
          uris: parseUris(localOpts.uris),
        };
      } else {
        const rangeStart = parseIntOpt(localOpts.rangeStart);
        const insertBefore = parseIntOpt(localOpts.insertBefore);
        if (rangeStart === undefined || insertBefore === undefined) {
          throw new Error(
            'replace-items requires either --uris or both --range-start and --insert-before',
          );
        }
        const reorder: {
          playlist_id: string;
          range_start: number;
          insert_before: number;
          range_length?: number;
          snapshot_id?: string;
        } = {
          playlist_id: playlistId,
          range_start: rangeStart,
          insert_before: insertBefore,
        };
        setOptional(reorder, 'range_length', parseIntOpt(localOpts.rangeLength));
        setOptional(reorder, 'snapshot_id', localOpts.snapshotId);
        input = reorder;
      }
      const result = await playlists.updatePlaylistItems(buildClient(globals), input);
      emit(result, format);
    });

  playlistsCmd
    .command('add-items <playlist_id>')
    .description('Add items to a playlist (scope: playlist-modify-public/private)')
    .requiredOption('--uris <uris>', 'Comma-separated track/episode URIs (max 100)')
    .option('--position <n>', 'Zero-based insertion position')
    .action(async (playlistId: string, _opts: unknown, cmd: Command) => {
      const globals = readGlobals(cmd);
      const format = resolveFormat(globals);
      const localOpts = cmd.opts<{ uris: string; position?: string }>();
      const input: playlists.AddItemsToPlaylistInput = {
        playlist_id: playlistId,
        uris: parseUris(localOpts.uris),
      };
      setOptional(input, 'position', parseIntOpt(localOpts.position));
      const result = await playlists.addItemsToPlaylist(buildClient(globals), input);
      emit(result, format);
    });

  playlistsCmd
    .command('remove-items <playlist_id>')
    .description('Remove items from a playlist (scope: playlist-modify-public/private)')
    .requiredOption('--uris <uris>', 'Comma-separated URIs to remove (max 100)')
    .option('--snapshot-id <id>', 'Optimistic-concurrency snapshot ID')
    .action(async (playlistId: string, _opts: unknown, cmd: Command) => {
      const globals = readGlobals(cmd);
      const format = resolveFormat(globals);
      const localOpts = cmd.opts<{ uris: string; snapshotId?: string }>();
      const tracks = parseUris(localOpts.uris).map((uri) => ({ uri }));
      const input: playlists.RemovePlaylistItemsInput = {
        playlist_id: playlistId,
        tracks,
      };
      setOptional(input, 'snapshot_id', localOpts.snapshotId);
      const result = await playlists.removePlaylistItems(buildClient(globals), input);
      emit(result, format);
    });

  playlistsCmd
    .command('mine')
    .description("List the current user's playlists (scope: playlist-read-private)")
    .option('--limit <n>', 'Items per page (1-50, default 20)')
    .option('--offset <n>', 'Page offset (default 0, max 100000)')
    .action(async (_opts: unknown, cmd: Command) => {
      const globals = readGlobals(cmd);
      const format = resolveFormat(globals);
      const localOpts = cmd.opts<{ limit?: string; offset?: string }>();
      const input: playlists.GetCurrentUsersPlaylistsInput = {};
      setOptional(input, 'limit', parseIntOpt(localOpts.limit ?? globals.limit));
      setOptional(input, 'offset', parseIntOpt(localOpts.offset ?? globals.offset));
      const result = await playlists.getCurrentUsersPlaylists(buildClient(globals), input);
      emit(result, format);
    });

  playlistsCmd
    .command('by-user <user_id>')
    .description("List a user's playlists (scope: playlist-read-private, playlist-read-collaborative)")
    .option('--limit <n>', 'Items per page (1-50, default 20)')
    .option('--offset <n>', 'Page offset (default 0, max 100000)')
    .action(async (userId: string, _opts: unknown, cmd: Command) => {
      const globals = readGlobals(cmd);
      const format = resolveFormat(globals);
      const localOpts = cmd.opts<{ limit?: string; offset?: string }>();
      const input: playlists.GetUsersPlaylistsInput = { user_id: userId };
      setOptional(input, 'limit', parseIntOpt(localOpts.limit ?? globals.limit));
      setOptional(input, 'offset', parseIntOpt(localOpts.offset ?? globals.offset));
      const result = await playlists.getUsersPlaylists(buildClient(globals), input);
      emit(result, format);
    });

  playlistsCmd
    .command('create <user_id>')
    .description('Create a new playlist (scope: playlist-modify-public/private)')
    .requiredOption('--name <name>', 'Playlist name')
    .option('--public <boolean>', 'Public flag (default true)')
    .option('--collaborative <boolean>', 'Collaborative flag (requires public=false)')
    .option('--description <text>', 'Playlist description')
    .action(async (userId: string, _opts: unknown, cmd: Command) => {
      const globals = readGlobals(cmd);
      const format = resolveFormat(globals);
      const localOpts = cmd.opts<{
        name: string;
        public?: string;
        collaborative?: string;
        description?: string;
      }>();
      const input: playlists.CreatePlaylistInput = {
        user_id: userId,
        name: localOpts.name,
      };
      setOptional(input, 'public', parseBoolOpt(localOpts.public));
      setOptional(input, 'collaborative', parseBoolOpt(localOpts.collaborative));
      setOptional(input, 'description', localOpts.description);
      const result = await playlists.createPlaylist(buildClient(globals), input);
      emit(result, format);
    });

  playlistsCmd
    .command('cover <playlist_id>')
    .description('Get a playlist cover image')
    .action(async (playlistId: string, _opts: unknown, cmd: Command) => {
      const globals = readGlobals(cmd);
      const format = resolveFormat(globals);
      const result = await playlists.getPlaylistCoverImage(buildClient(globals), {
        playlist_id: playlistId,
      });
      emit(result, format);
    });

  playlistsCmd
    .command('upload-cover <playlist_id> <file>')
    .description(
      'Upload a custom JPEG cover image (scope: ugc-image-upload, playlist-modify-public/private). Max 256 KB.',
    )
    .action(
      async (
        playlistId: string,
        file: string,
        _opts: unknown,
        cmd: Command,
      ) => {
        const globals = readGlobals(cmd);
        const format = resolveFormat(globals);
        const raw = await readFile(file);
        const jpegBase64 = raw.toString('base64');
        await playlists.uploadPlaylistCoverImage(buildClient(globals), {
          playlistId,
          jpegBase64,
        });
        emit({ ok: true }, format);
      },
    );

  return playlistsCmd;
}
