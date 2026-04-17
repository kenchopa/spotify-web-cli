/**
 * `spotify episodes ...` commander sub-program.
 *
 * Each action:
 *  1. Reads shared flags from the command tree root via `cmd.optsWithGlobals()`.
 *  2. Builds a TokenProvider (user by default, app-only with `--app-auth`).
 *  3. Constructs an HttpClient.
 *  4. Calls the matching resource function.
 *  5. Pipes the result through `render(result, format)` to stdout.
 *
 * @module commands/episodes
 */

import { type Command } from 'commander';

import { createAppTokenProvider, createUserTokenProvider } from '../auth/index.js';
import {
  createHttpClient,
  type HttpClient,
  type TokenProvider,
} from '../client/http.js';
import { type Market } from '../client/types.js';
import { render, type OutputFormat } from '../output/format.js';
import * as episodes from '../resources/episodes.js';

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
 * Build an input object, omitting keys whose values are `undefined`. Works
 * under `exactOptionalPropertyTypes: true`.
 */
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

export function registerEpisodesCommands(program: Command): Command {
  const episodesCmd = program
    .command('episodes')
    .description('Work with Spotify podcast episodes');

  episodesCmd
    .command('get <id>')
    .description('Get a single episode (scope: user-read-playback-position)')
    .option('--market <code>', 'ISO 3166-1 alpha-2 market')
    .action(async (id: string, _opts, cmd: Command) => {
      const globals = readGlobals(cmd);
      const format = resolveFormat(globals);
      const result = await episodes.getEpisode(
        buildClient(globals),
        compact({ id, market: asMarket(globals.market) }) as episodes.GetEpisodeInput,
      );
      emit(result, format);
    });

  episodesCmd
    .command('get-several')
    .description(
      'Get multiple episodes (scope: user-read-playback-position, max 50 IDs)',
    )
    .requiredOption('--ids <ids>', 'Comma-separated Spotify episode IDs (max 50)')
    .option('--market <code>', 'ISO 3166-1 alpha-2 market')
    .action(async (_opts, cmd: Command) => {
      const globals = readGlobals(cmd);
      const format = resolveFormat(globals);
      const localOpts = cmd.opts<{ ids: string }>();
      const result = await episodes.getSeveralEpisodes(
        buildClient(globals),
        compact({
          ids: parseIds(localOpts.ids),
          market: asMarket(globals.market),
        }) as episodes.GetSeveralEpisodesInput,
      );
      emit(result, format);
    });

  episodesCmd
    .command('saved')
    .description(
      "List the user's saved episodes (scope: user-library-read, user-read-playback-position)",
    )
    .option('--market <code>', 'ISO 3166-1 alpha-2 market')
    .option('--limit <n>', 'Items per page (1-50, default 20)')
    .option('--offset <n>', 'Page offset (default 0)')
    .action(async (_opts, cmd: Command) => {
      const globals = readGlobals(cmd);
      const format = resolveFormat(globals);
      const result = await episodes.getUsersSavedEpisodes(
        buildClient(globals),
        compact({
          market: asMarket(globals.market),
          limit: parseIntOpt(globals.limit),
          offset: parseIntOpt(globals.offset),
        }) as episodes.GetUsersSavedEpisodesInput,
      );
      emit(result, format);
    });

  episodesCmd
    .command('save')
    .description('Save episodes (scope: user-library-modify)')
    .requiredOption('--ids <ids>', 'Comma-separated Spotify episode IDs (max 50)')
    .action(async (_opts, cmd: Command) => {
      const globals = readGlobals(cmd);
      const format = resolveFormat(globals);
      const localOpts = cmd.opts<{ ids: string }>();
      await episodes.saveEpisodesForCurrentUser(buildClient(globals), {
        ids: parseIds(localOpts.ids),
      });
      emit({ ok: true }, format);
    });

  episodesCmd
    .command('unsave')
    .description('Remove saved episodes (scope: user-library-modify)')
    .requiredOption('--ids <ids>', 'Comma-separated Spotify episode IDs (max 50)')
    .action(async (_opts, cmd: Command) => {
      const globals = readGlobals(cmd);
      const format = resolveFormat(globals);
      const localOpts = cmd.opts<{ ids: string }>();
      await episodes.removeUsersSavedEpisodes(buildClient(globals), {
        ids: parseIds(localOpts.ids),
      });
      emit({ ok: true }, format);
    });

  episodesCmd
    .command('saved-contains')
    .description('Check whether episodes are saved (scope: user-library-read)')
    .requiredOption('--ids <ids>', 'Comma-separated Spotify episode IDs (max 50)')
    .action(async (_opts, cmd: Command) => {
      const globals = readGlobals(cmd);
      const format = resolveFormat(globals);
      const localOpts = cmd.opts<{ ids: string }>();
      const result = await episodes.checkUsersSavedEpisodes(buildClient(globals), {
        ids: parseIds(localOpts.ids),
      });
      emit(result, format);
    });

  return episodesCmd;
}
