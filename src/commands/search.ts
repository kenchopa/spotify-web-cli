/**
 * `spotify search ...` commander sub-program.
 *
 * @module commands/search
 */

import { type Command } from 'commander';

import { createAppTokenProvider, createUserTokenProvider } from '../auth/index.js';
import { createHttpClient, type HttpClient, type TokenProvider } from '../client/http.js';
import { type Market } from '../client/types.js';
import { render, type OutputFormat } from '../output/format.js';
import * as search from '../resources/search.js';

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

function parseIntOpt(value: string | undefined): number | undefined {
  if (value === undefined) return undefined;
  const n = Number.parseInt(value, 10);
  return Number.isNaN(n) ? undefined : n;
}

function asMarket(value: string | undefined): Market | undefined {
  return value === undefined ? undefined : (value as Market);
}

const SEARCH_TYPES = new Set<search.SearchType>([
  'album',
  'artist',
  'playlist',
  'track',
  'show',
  'episode',
  'audiobook',
]);

function parseSearchTypes(raw: string): readonly search.SearchType[] {
  const out: search.SearchType[] = [];
  for (const token of raw.split(',')) {
    const trimmed = token.trim();
    if (isSearchType(trimmed)) {
      out.push(trimmed);
    }
  }
  if (out.length === 0) {
    throw new Error(
      `--type must include at least one of: ${[...SEARCH_TYPES].join(', ')}`,
    );
  }
  return out;
}

function isSearchType(value: string): value is search.SearchType {
  return (SEARCH_TYPES as Set<string>).has(value);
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

export function registerSearchCommands(program: Command): Command {
  const searchCmd = program
    .command('search')
    .description('Search the Spotify catalog');

  searchCmd
    .command('query <q>')
    .description(
      'Search for items. Type filter is required (comma-separated: album,artist,playlist,track,show,episode,audiobook).',
    )
    .requiredOption(
      '--type <types>',
      'Comma-separated: album,artist,playlist,track,show,episode,audiobook',
    )
    .option('--market <code>', 'ISO 3166-1 alpha-2 market')
    .option('--limit <n>', 'Items per page per type (0-50, default 20)')
    .option('--offset <n>', 'Page offset (0-1000, default 0)')
    .option('--include-external <value>', "Set to 'audio' to surface externally hosted content")
    .action(async (q: string, _opts: unknown, cmd: Command) => {
      const globals = readGlobals(cmd);
      const format = resolveFormat(globals);
      const localOpts = cmd.opts<{
        type: string;
        limit?: string;
        offset?: string;
        includeExternal?: string;
      }>();
      const input: search.SearchForItemInput = {
        q,
        type: parseSearchTypes(localOpts.type),
      };
      setOptional(input, 'market', asMarket(globals.market));
      setOptional(input, 'limit', parseIntOpt(localOpts.limit ?? globals.limit));
      setOptional(input, 'offset', parseIntOpt(localOpts.offset ?? globals.offset));
      if (localOpts.includeExternal === 'audio') {
        input.include_external = 'audio';
      }
      const result = await search.searchForItem(buildClient(globals), input);
      emit(result, format);
    });

  return searchCmd;
}
