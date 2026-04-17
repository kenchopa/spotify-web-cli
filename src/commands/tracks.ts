/**
 * `spotify tracks ...` commander sub-program.
 *
 * Every action:
 *  1. Reads shared flags from the command tree root via `cmd.optsWithGlobals()`.
 *  2. Builds a TokenProvider (user by default, app-only with `--app-auth`).
 *  3. Constructs an HttpClient.
 *  4. Calls the matching resource function.
 *  5. Pipes the result through `render(result, format)` to stdout.
 *
 * @module commands/tracks
 */

import { type Command } from 'commander';

import { createAppTokenProvider, createUserTokenProvider } from '../auth/index.js';
import { createHttpClient, type HttpClient, type TokenProvider } from '../client/http.js';
import { type Market } from '../client/types.js';
import { render, type OutputFormat } from '../output/format.js';
import * as tracks from '../resources/tracks.js';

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
  return cmd.optsWithGlobals();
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

export function registerTracksCommands(program: Command): Command {
  const tracksCmd = program
    .command('tracks')
    .description('Work with Spotify tracks (catalog, saved library)');

  tracksCmd
    .command('get <id>')
    .description('Get a single track (public endpoint)')
    .option('--market <code>', 'ISO 3166-1 alpha-2 market')
    .action(async (id: string, _opts, cmd: Command) => {
      const globals = readGlobals(cmd);
      const format = resolveFormat(globals);
      const market = asMarket(globals.market);
      const result = await tracks.getTrack(buildClient(globals), {
        id,
        ...(market !== undefined ? { market } : {}),
      });
      emit(result, format);
    });

  tracksCmd
    .command('get-several')
    .description('Get multiple tracks (max 50 IDs) (public endpoint)')
    .requiredOption('--ids <ids>', 'Comma-separated Spotify track IDs (max 50)')
    .option('--market <code>', 'ISO 3166-1 alpha-2 market')
    .action(async (_opts, cmd: Command) => {
      const globals = readGlobals(cmd);
      const format = resolveFormat(globals);
      const localOpts = cmd.opts<{ ids: string }>();
      const market = asMarket(globals.market);
      const result = await tracks.getSeveralTracks(buildClient(globals), {
        ids: parseIds(localOpts.ids),
        ...(market !== undefined ? { market } : {}),
      });
      emit(result, format);
    });

  tracksCmd
    .command('saved')
    .description("List the user's saved tracks (scope: user-library-read)")
    .option('--market <code>', 'ISO 3166-1 alpha-2 market')
    .option('--limit <n>', 'Items per page (1-50, default 20)')
    .option('--offset <n>', 'Page offset (default 0)')
    .action(async (_opts, cmd: Command) => {
      const globals = readGlobals(cmd);
      const format = resolveFormat(globals);
      const market = asMarket(globals.market);
      const limit = parseIntOpt(globals.limit);
      const offset = parseIntOpt(globals.offset);
      const result = await tracks.getUsersSavedTracks(buildClient(globals), {
        ...(market !== undefined ? { market } : {}),
        ...(limit !== undefined ? { limit } : {}),
        ...(offset !== undefined ? { offset } : {}),
      });
      emit(result, format);
    });

  tracksCmd
    .command('save')
    .description('Save tracks (scope: user-library-modify)')
    .requiredOption('--ids <ids>', 'Comma-separated Spotify track IDs (max 50)')
    .action(async (_opts, cmd: Command) => {
      const globals = readGlobals(cmd);
      const format = resolveFormat(globals);
      const localOpts = cmd.opts<{ ids: string }>();
      await tracks.saveTracksForCurrentUser(buildClient(globals), {
        ids: parseIds(localOpts.ids),
      });
      emit({ ok: true }, format);
    });

  tracksCmd
    .command('unsave')
    .description('Remove saved tracks (scope: user-library-modify)')
    .requiredOption('--ids <ids>', 'Comma-separated Spotify track IDs (max 50)')
    .action(async (_opts, cmd: Command) => {
      const globals = readGlobals(cmd);
      const format = resolveFormat(globals);
      const localOpts = cmd.opts<{ ids: string }>();
      await tracks.removeUsersSavedTracks(buildClient(globals), {
        ids: parseIds(localOpts.ids),
      });
      emit({ ok: true }, format);
    });

  tracksCmd
    .command('saved-contains')
    .description('Check whether tracks are saved (scope: user-library-read)')
    .requiredOption('--ids <ids>', 'Comma-separated Spotify track IDs (max 50)')
    .action(async (_opts, cmd: Command) => {
      const globals = readGlobals(cmd);
      const format = resolveFormat(globals);
      const localOpts = cmd.opts<{ ids: string }>();
      const result = await tracks.checkUsersSavedTracks(buildClient(globals), {
        ids: parseIds(localOpts.ids),
      });
      emit(result, format);
    });

  return tracksCmd;
}
