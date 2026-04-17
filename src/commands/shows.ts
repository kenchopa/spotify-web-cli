/**
 * `spotify shows ...` commander sub-program.
 *
 * @module commands/shows
 */

import { type Command } from 'commander';

import { createAppTokenProvider, createUserTokenProvider } from '../auth/index.js';
import { createHttpClient, type HttpClient, type TokenProvider } from '../client/http.js';
import { type Market } from '../client/types.js';
import { render, type OutputFormat } from '../output/format.js';
import * as shows from '../resources/shows.js';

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

function setOptional<T, K extends keyof T>(
  target: T,
  key: K,
  value: T[K] | undefined,
): void {
  if (value !== undefined) {
    target[key] = value;
  }
}

export function registerShowsCommands(program: Command): Command {
  const showsCmd = program
    .command('shows')
    .description('Work with Spotify shows (podcasts)');

  showsCmd
    .command('get <id>')
    .description('Get a single show (scope: user-read-playback-position)')
    .option('--market <code>', 'ISO 3166-1 alpha-2 market')
    .action(async (id: string, _opts: unknown, cmd: Command) => {
      const globals = readGlobals(cmd);
      const format = resolveFormat(globals);
      const input: shows.GetShowInput = { id };
      setOptional(input, 'market', asMarket(globals.market));
      const result = await shows.getShow(buildClient(globals), input);
      emit(result, format);
    });

  showsCmd
    .command('get-several')
    .description('Get multiple shows (max 50 IDs)')
    .requiredOption('--ids <ids>', 'Comma-separated Spotify show IDs (max 50)')
    .option('--market <code>', 'ISO 3166-1 alpha-2 market')
    .action(async (_opts: unknown, cmd: Command) => {
      const globals = readGlobals(cmd);
      const format = resolveFormat(globals);
      const localOpts = cmd.opts<{ ids: string }>();
      const input: shows.GetSeveralShowsInput = { ids: parseIds(localOpts.ids) };
      setOptional(input, 'market', asMarket(globals.market));
      const result = await shows.getSeveralShows(buildClient(globals), input);
      emit(result, format);
    });

  showsCmd
    .command('episodes <id>')
    .description("List a show's episodes (scope: user-read-playback-position)")
    .option('--market <code>', 'ISO 3166-1 alpha-2 market')
    .option('--limit <n>', 'Items per page (1-50, default 20)')
    .option('--offset <n>', 'Page offset (default 0)')
    .action(async (id: string, _opts: unknown, cmd: Command) => {
      const globals = readGlobals(cmd);
      const format = resolveFormat(globals);
      const localOpts = cmd.opts<{ limit?: string; offset?: string }>();
      const input: shows.GetShowEpisodesInput = { id };
      setOptional(input, 'market', asMarket(globals.market));
      setOptional(input, 'limit', parseIntOpt(localOpts.limit ?? globals.limit));
      setOptional(input, 'offset', parseIntOpt(localOpts.offset ?? globals.offset));
      const result = await shows.getShowEpisodes(buildClient(globals), input);
      emit(result, format);
    });

  showsCmd
    .command('saved')
    .description("List the user's saved shows (scope: user-library-read)")
    .option('--limit <n>', 'Items per page (1-50, default 20)')
    .option('--offset <n>', 'Page offset (default 0)')
    .action(async (_opts: unknown, cmd: Command) => {
      const globals = readGlobals(cmd);
      const format = resolveFormat(globals);
      const localOpts = cmd.opts<{ limit?: string; offset?: string }>();
      const input: shows.GetUsersSavedShowsInput = {};
      setOptional(input, 'limit', parseIntOpt(localOpts.limit ?? globals.limit));
      setOptional(input, 'offset', parseIntOpt(localOpts.offset ?? globals.offset));
      const result = await shows.getUsersSavedShows(buildClient(globals), input);
      emit(result, format);
    });

  showsCmd
    .command('save')
    .description('Save shows (scope: user-library-modify)')
    .requiredOption('--ids <ids>', 'Comma-separated Spotify show IDs (max 50)')
    .action(async (_opts: unknown, cmd: Command) => {
      const globals = readGlobals(cmd);
      const format = resolveFormat(globals);
      const localOpts = cmd.opts<{ ids: string }>();
      await shows.saveShowsForCurrentUser(buildClient(globals), {
        ids: parseIds(localOpts.ids),
      });
      emit({ ok: true }, format);
    });

  showsCmd
    .command('unsave')
    .description('Remove saved shows (scope: user-library-modify)')
    .requiredOption('--ids <ids>', 'Comma-separated Spotify show IDs (max 50)')
    .option('--market <code>', 'ISO 3166-1 alpha-2 market')
    .action(async (_opts: unknown, cmd: Command) => {
      const globals = readGlobals(cmd);
      const format = resolveFormat(globals);
      const localOpts = cmd.opts<{ ids: string }>();
      const input: shows.RemoveUsersSavedShowsInput = {
        ids: parseIds(localOpts.ids),
      };
      setOptional(input, 'market', asMarket(globals.market));
      await shows.removeUsersSavedShows(buildClient(globals), input);
      emit({ ok: true }, format);
    });

  showsCmd
    .command('saved-contains')
    .description('Check whether shows are saved (scope: user-library-read)')
    .requiredOption('--ids <ids>', 'Comma-separated Spotify show IDs (max 50)')
    .action(async (_opts: unknown, cmd: Command) => {
      const globals = readGlobals(cmd);
      const format = resolveFormat(globals);
      const localOpts = cmd.opts<{ ids: string }>();
      const result = await shows.checkUsersSavedShows(buildClient(globals), {
        ids: parseIds(localOpts.ids),
      });
      emit(result, format);
    });

  return showsCmd;
}
