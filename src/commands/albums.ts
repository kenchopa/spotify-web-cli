/**
 * `spotify albums ...` commander sub-program.
 *
 * Every action:
 *  1. Reads shared flags from the command tree root via `cmd.optsWithGlobals()`.
 *  2. Builds a TokenProvider (user by default, app-only with `--app-auth`).
 *  3. Constructs an HttpClient.
 *  4. Calls the matching resource function.
 *  5. Pipes the result through `render(result, format)` to stdout.
 *
 * @module commands/albums
 */

import { type Command } from 'commander';

import { createAppTokenProvider, createUserTokenProvider } from '../auth/index.js';
import { createHttpClient, type HttpClient, type TokenProvider } from '../client/http.js';
import { type Market } from '../client/types.js';
import { render, type OutputFormat } from '../output/format.js';
import * as albums from '../resources/albums.js';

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

function parseIds(raw: string): string[] {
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

function asMarket(value: string | undefined): Market | undefined {
  return value === undefined ? undefined : (value as Market);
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

export function registerAlbumsCommands(program: Command): Command {
  const albumsCmd = program
    .command('albums')
    .description('Work with Spotify albums (catalog, saved library, new releases)');

  albumsCmd
    .command('get <id>')
    .description('Get a single album by Spotify ID (public endpoint)')
    .option('--market <code>', 'ISO 3166-1 alpha-2 market')
    .action(async (id: string, _opts: unknown, cmd: Command) => {
      const globals = readGlobals(cmd);
      const format = resolveFormat(globals);
      const input: albums.GetAlbumInput = { id };
      setOptional(input, 'market', asMarket(globals.market));
      const result = await albums.getAlbum(buildClient(globals), input);
      emit(result, format);
    });

  albumsCmd
    .command('get-several')
    .description('Get multiple albums (max 20 IDs) (public endpoint)')
    .requiredOption('--ids <ids>', 'Comma-separated Spotify album IDs (max 20)')
    .option('--market <code>', 'ISO 3166-1 alpha-2 market')
    .action(async (_opts: unknown, cmd: Command) => {
      const globals = readGlobals(cmd);
      const format = resolveFormat(globals);
      const localOpts = cmd.opts<{ ids: string }>();
      const input: albums.GetSeveralAlbumsInput = { ids: parseIds(localOpts.ids) };
      setOptional(input, 'market', asMarket(globals.market));
      const result = await albums.getSeveralAlbums(buildClient(globals), input);
      emit(result, format);
    });

  albumsCmd
    .command('tracks <id>')
    .description("List an album's tracks (public endpoint)")
    .option('--market <code>', 'ISO 3166-1 alpha-2 market')
    .option('--limit <n>', 'Items per page (1-50, default 20)')
    .option('--offset <n>', 'Page offset (default 0)')
    .action(async (id: string, _opts: unknown, cmd: Command) => {
      const globals = readGlobals(cmd);
      const format = resolveFormat(globals);
      const input: albums.GetAlbumTracksInput = { id };
      setOptional(input, 'market', asMarket(globals.market));
      setOptional(input, 'limit', parseIntOpt(globals.limit));
      setOptional(input, 'offset', parseIntOpt(globals.offset));
      const result = await albums.getAlbumTracks(buildClient(globals), input);
      emit(result, format);
    });

  albumsCmd
    .command('saved')
    .description("List the current user's saved albums (scope: user-library-read)")
    .option('--limit <n>', 'Items per page (1-50, default 20)')
    .option('--offset <n>', 'Page offset (default 0)')
    .option('--market <code>', 'ISO 3166-1 alpha-2 market')
    .action(async (_opts: unknown, cmd: Command) => {
      const globals = readGlobals(cmd);
      const format = resolveFormat(globals);
      const input: albums.GetUsersSavedAlbumsInput = {};
      setOptional(input, 'limit', parseIntOpt(globals.limit));
      setOptional(input, 'offset', parseIntOpt(globals.offset));
      setOptional(input, 'market', asMarket(globals.market));
      const result = await albums.getUsersSavedAlbums(buildClient(globals), input);
      emit(result, format);
    });

  albumsCmd
    .command('save')
    .description("Save albums to the current user's library (scope: user-library-modify)")
    .requiredOption('--ids <ids>', 'Comma-separated Spotify album IDs (max 20)')
    .action(async (_opts: unknown, cmd: Command) => {
      const globals = readGlobals(cmd);
      const format = resolveFormat(globals);
      const localOpts = cmd.opts<{ ids: string }>();
      await albums.saveAlbumsForCurrentUser(buildClient(globals), {
        ids: parseIds(localOpts.ids),
      });
      emit({ ok: true }, format);
    });

  albumsCmd
    .command('unsave')
    .description("Remove albums from the current user's library (scope: user-library-modify)")
    .requiredOption('--ids <ids>', 'Comma-separated Spotify album IDs (max 20)')
    .action(async (_opts: unknown, cmd: Command) => {
      const globals = readGlobals(cmd);
      const format = resolveFormat(globals);
      const localOpts = cmd.opts<{ ids: string }>();
      await albums.removeUsersSavedAlbums(buildClient(globals), {
        ids: parseIds(localOpts.ids),
      });
      emit({ ok: true }, format);
    });

  albumsCmd
    .command('saved-contains')
    .description('Check whether albums are saved (scope: user-library-read)')
    .requiredOption('--ids <ids>', 'Comma-separated Spotify album IDs (max 20)')
    .action(async (_opts: unknown, cmd: Command) => {
      const globals = readGlobals(cmd);
      const format = resolveFormat(globals);
      const localOpts = cmd.opts<{ ids: string }>();
      const result = await albums.checkUsersSavedAlbums(buildClient(globals), {
        ids: parseIds(localOpts.ids),
      });
      emit(result, format);
    });

  albumsCmd
    .command('new-releases')
    .description('List Spotify-featured new album releases (public endpoint)')
    .option('--limit <n>', 'Items per page (1-50, default 20)')
    .option('--offset <n>', 'Page offset (default 0)')
    .action(async (_opts: unknown, cmd: Command) => {
      const globals = readGlobals(cmd);
      const format = resolveFormat(globals);
      const input: albums.GetNewReleasesInput = {};
      setOptional(input, 'limit', parseIntOpt(globals.limit));
      setOptional(input, 'offset', parseIntOpt(globals.offset));
      const result = await albums.getNewReleases(buildClient(globals), input);
      emit(result, format);
    });

  return albumsCmd;
}
