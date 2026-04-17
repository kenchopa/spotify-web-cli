/**
 * `spotify artists ...` commander sub-program.
 *
 * @module commands/artists
 */

import { type Command } from 'commander';

import { createAppTokenProvider, createUserTokenProvider } from '../auth/index.js';
import { createHttpClient, type HttpClient, type TokenProvider } from '../client/http.js';
import { type AlbumGroup, type Market } from '../client/types.js';
import { render, type OutputFormat } from '../output/format.js';
import * as artists from '../resources/artists.js';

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

function parseAlbumGroups(raw: string | undefined): AlbumGroup[] | undefined {
  if (raw === undefined) return undefined;
  return raw
    .split(',')
    .map((part) => part.trim())
    .filter((part) => part.length > 0) as AlbumGroup[];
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

export function registerArtistsCommands(program: Command): Command {
  const artistsCmd = program
    .command('artists')
    .description('Work with Spotify artists (catalog, albums, top tracks)');

  artistsCmd
    .command('get <id>')
    .description('Get a single artist by Spotify ID (public endpoint)')
    .action(async (id: string, _opts: unknown, cmd: Command) => {
      const globals = readGlobals(cmd);
      const format = resolveFormat(globals);
      const result = await artists.getArtist(buildClient(globals), { id });
      emit(result, format);
    });

  artistsCmd
    .command('get-several')
    .description('Get multiple artists (max 50 IDs) (public endpoint)')
    .requiredOption('--ids <ids>', 'Comma-separated Spotify artist IDs (max 50)')
    .action(async (_opts: unknown, cmd: Command) => {
      const globals = readGlobals(cmd);
      const format = resolveFormat(globals);
      const localOpts = cmd.opts<{ ids: string }>();
      const result = await artists.getSeveralArtists(buildClient(globals), {
        ids: parseIds(localOpts.ids),
      });
      emit(result, format);
    });

  artistsCmd
    .command('albums <id>')
    .description("List an artist's albums (public endpoint)")
    .option(
      '--include-groups <groups>',
      'Comma-separated subset of album,single,appears_on,compilation',
    )
    .option('--market <code>', 'ISO 3166-1 alpha-2 market')
    .option('--limit <n>', 'Items per page (1-50, default 20)')
    .option('--offset <n>', 'Page offset (default 0)')
    .action(async (id: string, _opts: unknown, cmd: Command) => {
      const globals = readGlobals(cmd);
      const format = resolveFormat(globals);
      const localOpts = cmd.opts<{ includeGroups?: string }>();
      const input: artists.GetArtistsAlbumsInput = { id };
      setOptional(input, 'include_groups', parseAlbumGroups(localOpts.includeGroups));
      setOptional(input, 'market', asMarket(globals.market));
      setOptional(input, 'limit', parseIntOpt(globals.limit));
      setOptional(input, 'offset', parseIntOpt(globals.offset));
      const result = await artists.getArtistsAlbums(buildClient(globals), input);
      emit(result, format);
    });

  artistsCmd
    .command('top-tracks <id>')
    .description("List an artist's top tracks (public endpoint)")
    .option('--market <code>', 'ISO 3166-1 alpha-2 market (strongly recommended)')
    .action(async (id: string, _opts: unknown, cmd: Command) => {
      const globals = readGlobals(cmd);
      const format = resolveFormat(globals);
      const input: artists.GetArtistsTopTracksInput = { id };
      setOptional(input, 'market', asMarket(globals.market));
      const result = await artists.getArtistsTopTracks(buildClient(globals), input);
      emit(result, format);
    });

  return artistsCmd;
}
