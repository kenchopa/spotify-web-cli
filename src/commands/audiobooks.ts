/**
 * `spotify audiobooks ...` commander sub-program.
 *
 * @module commands/audiobooks
 */

import { type Command } from 'commander';

import { createAppTokenProvider, createUserTokenProvider } from '../auth/index.js';
import { createHttpClient, type HttpClient, type TokenProvider } from '../client/http.js';
import { type Market } from '../client/types.js';
import { render, type OutputFormat } from '../output/format.js';
import * as audiobooks from '../resources/audiobooks.js';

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

export function registerAudiobooksCommands(program: Command): Command {
  const audiobooksCmd = program
    .command('audiobooks')
    .description('Work with Spotify audiobooks (catalog, chapters, saved library)');

  audiobooksCmd
    .command('get <id>')
    .description('Get a single audiobook by Spotify ID (public endpoint)')
    .option('--market <code>', 'ISO 3166-1 alpha-2 market')
    .action(async (id: string, _opts: unknown, cmd: Command) => {
      const globals = readGlobals(cmd);
      const format = resolveFormat(globals);
      const input: audiobooks.GetAudiobookInput = { id };
      setOptional(input, 'market', asMarket(globals.market));
      const result = await audiobooks.getAudiobook(buildClient(globals), input);
      emit(result, format);
    });

  audiobooksCmd
    .command('get-several')
    .description('Get multiple audiobooks (max 50 IDs) (public endpoint)')
    .requiredOption('--ids <ids>', 'Comma-separated Spotify audiobook IDs (max 50)')
    .option('--market <code>', 'ISO 3166-1 alpha-2 market')
    .action(async (_opts: unknown, cmd: Command) => {
      const globals = readGlobals(cmd);
      const format = resolveFormat(globals);
      const localOpts = cmd.opts<{ ids: string }>();
      const input: audiobooks.GetSeveralAudiobooksInput = {
        ids: parseIds(localOpts.ids),
      };
      setOptional(input, 'market', asMarket(globals.market));
      const result = await audiobooks.getSeveralAudiobooks(buildClient(globals), input);
      emit(result, format);
    });

  audiobooksCmd
    .command('chapters <id>')
    .description("List an audiobook's chapters (public endpoint)")
    .option('--market <code>', 'ISO 3166-1 alpha-2 market')
    .option('--limit <n>', 'Items per page (1-50, default 20)')
    .option('--offset <n>', 'Page offset (default 0)')
    .action(async (id: string, _opts: unknown, cmd: Command) => {
      const globals = readGlobals(cmd);
      const format = resolveFormat(globals);
      const input: audiobooks.GetAudiobookChaptersInput = { id };
      setOptional(input, 'market', asMarket(globals.market));
      setOptional(input, 'limit', parseIntOpt(globals.limit));
      setOptional(input, 'offset', parseIntOpt(globals.offset));
      const result = await audiobooks.getAudiobookChapters(buildClient(globals), input);
      emit(result, format);
    });

  audiobooksCmd
    .command('saved')
    .description("List the current user's saved audiobooks (scope: user-library-read)")
    .option('--limit <n>', 'Items per page (1-50, default 20)')
    .option('--offset <n>', 'Page offset (default 0)')
    .action(async (_opts: unknown, cmd: Command) => {
      const globals = readGlobals(cmd);
      const format = resolveFormat(globals);
      const input: audiobooks.GetUsersSavedAudiobooksInput = {};
      setOptional(input, 'limit', parseIntOpt(globals.limit));
      setOptional(input, 'offset', parseIntOpt(globals.offset));
      const result = await audiobooks.getUsersSavedAudiobooks(buildClient(globals), input);
      emit(result, format);
    });

  audiobooksCmd
    .command('save')
    .description('Save audiobooks (scope: user-library-modify)')
    .requiredOption('--ids <ids>', 'Comma-separated Spotify audiobook IDs (max 50)')
    .action(async (_opts: unknown, cmd: Command) => {
      const globals = readGlobals(cmd);
      const format = resolveFormat(globals);
      const localOpts = cmd.opts<{ ids: string }>();
      await audiobooks.saveAudiobooksForCurrentUser(buildClient(globals), {
        ids: parseIds(localOpts.ids),
      });
      emit({ ok: true }, format);
    });

  audiobooksCmd
    .command('unsave')
    .description('Remove saved audiobooks (scope: user-library-modify)')
    .requiredOption('--ids <ids>', 'Comma-separated Spotify audiobook IDs (max 50)')
    .action(async (_opts: unknown, cmd: Command) => {
      const globals = readGlobals(cmd);
      const format = resolveFormat(globals);
      const localOpts = cmd.opts<{ ids: string }>();
      await audiobooks.removeUsersSavedAudiobooks(buildClient(globals), {
        ids: parseIds(localOpts.ids),
      });
      emit({ ok: true }, format);
    });

  audiobooksCmd
    .command('saved-contains')
    .description('Check whether audiobooks are saved (scope: user-library-read)')
    .requiredOption('--ids <ids>', 'Comma-separated Spotify audiobook IDs (max 50)')
    .action(async (_opts: unknown, cmd: Command) => {
      const globals = readGlobals(cmd);
      const format = resolveFormat(globals);
      const localOpts = cmd.opts<{ ids: string }>();
      const result = await audiobooks.checkUsersSavedAudiobooks(buildClient(globals), {
        ids: parseIds(localOpts.ids),
      });
      emit(result, format);
    });

  return audiobooksCmd;
}
