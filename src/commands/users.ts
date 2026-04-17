/**
 * `spotify users ...` commander sub-program.
 *
 * Every action:
 *  1. Reads shared flags from the command tree root via `cmd.optsWithGlobals()`.
 *  2. Builds a TokenProvider (user by default, app-only with `--app-auth`).
 *  3. Constructs an HttpClient.
 *  4. Calls the matching resource function.
 *  5. Pipes the result through `render(result, format)` to stdout.
 *
 * @module commands/users
 */

import { type Command } from 'commander';

import { createAppTokenProvider, createUserTokenProvider } from '../auth/index.js';
import { createHttpClient, type HttpClient, type TokenProvider } from '../client/http.js';
import { render, type OutputFormat } from '../output/format.js';
import * as users from '../resources/users.js';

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

function parseBoolOpt(value: string | boolean | undefined): boolean | undefined {
  if (value === undefined) return undefined;
  if (typeof value === 'boolean') return value;
  const lower = value.trim().toLowerCase();
  if (lower === 'true' || lower === '1' || lower === 'yes') return true;
  if (lower === 'false' || lower === '0' || lower === 'no') return false;
  return undefined;
}

function assertTopType(value: string): asserts value is users.TopItemType {
  if (value !== 'artists' && value !== 'tracks') {
    throw new Error(
      `Invalid top-items type "${value}". Expected "artists" or "tracks".`,
    );
  }
}

function assertFollowType(value: string): asserts value is users.FollowTargetType {
  if (value !== 'artist' && value !== 'user') {
    throw new Error(
      `Invalid follow type "${value}". Expected "artist" or "user".`,
    );
  }
}

function assertTimeRange(value: string): asserts value is users.TimeRange {
  if (
    value !== 'long_term' &&
    value !== 'medium_term' &&
    value !== 'short_term'
  ) {
    throw new Error(
      `Invalid time-range "${value}". Expected long_term, medium_term, or short_term.`,
    );
  }
}

export function registerUsersCommands(program: Command): Command {
  const usersCmd = program
    .command('users')
    .description(
      'Work with Spotify user profiles, top items, and follow relationships',
    );

  usersCmd
    .command('me')
    .description(
      "Get the current user's profile (scope: user-read-private, user-read-email)",
    )
    .action(async (_opts, cmd: Command) => {
      const globals = readGlobals(cmd);
      const format = resolveFormat(globals);
      const result = await users.getCurrentUsersProfile(buildClient(globals));
      emit(result, format);
    });

  usersCmd
    .command('top <type>')
    .description("Get the user's top artists or tracks (scope: user-top-read)")
    .option('--time-range <range>', 'long_term, medium_term (default), short_term')
    .option('--limit <n>', 'Items per page (1-50, default 20)')
    .option('--offset <n>', 'Page offset (default 0)')
    .action(async (type: string, _opts, cmd: Command) => {
      assertTopType(type);
      const globals = readGlobals(cmd);
      const format = resolveFormat(globals);
      const localOpts = cmd.opts<{ timeRange?: string }>();
      const limit = parseIntOpt(globals.limit);
      const offset = parseIntOpt(globals.offset);
      let timeRange: users.TimeRange | undefined;
      if (localOpts.timeRange !== undefined) {
        assertTimeRange(localOpts.timeRange);
        timeRange = localOpts.timeRange;
      }
      const result = await users.getUsersTopItems(buildClient(globals), {
        type,
        ...(timeRange !== undefined ? { time_range: timeRange } : {}),
        ...(limit !== undefined ? { limit } : {}),
        ...(offset !== undefined ? { offset } : {}),
      });
      emit(result, format);
    });

  usersCmd
    .command('get <user_id>')
    .description("Get a user's public profile (public endpoint)")
    .action(async (userId: string, _opts, cmd: Command) => {
      const globals = readGlobals(cmd);
      const format = resolveFormat(globals);
      const result = await users.getUsersProfile(buildClient(globals), {
        user_id: userId,
      });
      emit(result, format);
    });

  usersCmd
    .command('follow-playlist <playlist_id>')
    .description('Follow a playlist (scope: playlist-modify-public/private)')
    .option('--public <boolean>', 'Public follow flag (default true)')
    .action(async (playlistId: string, _opts, cmd: Command) => {
      const globals = readGlobals(cmd);
      const format = resolveFormat(globals);
      const localOpts = cmd.opts<{ public?: string | boolean }>();
      const isPublic = parseBoolOpt(localOpts.public);
      await users.followPlaylist(buildClient(globals), {
        playlist_id: playlistId,
        ...(isPublic !== undefined ? { public: isPublic } : {}),
      });
      emit({ ok: true }, format);
    });

  usersCmd
    .command('unfollow-playlist <playlist_id>')
    .description('Unfollow a playlist (scope: playlist-modify-public/private)')
    .action(async (playlistId: string, _opts, cmd: Command) => {
      const globals = readGlobals(cmd);
      const format = resolveFormat(globals);
      await users.unfollowPlaylist(buildClient(globals), {
        playlist_id: playlistId,
      });
      emit({ ok: true }, format);
    });

  usersCmd
    .command('following')
    .description('List followed artists (scope: user-follow-read)')
    .option('--type <type>', "Target type (currently only 'artist')", 'artist')
    .option('--after <id>', 'Cursor: last artist ID of previous page')
    .option('--limit <n>', 'Items per page (1-50, default 20)')
    .action(async (_opts, cmd: Command) => {
      const globals = readGlobals(cmd);
      const format = resolveFormat(globals);
      const localOpts = cmd.opts<{ type?: string; after?: string }>();
      const typeRaw = localOpts.type ?? 'artist';
      if (typeRaw !== 'artist') {
        throw new Error(
          `Invalid following type "${typeRaw}". Only "artist" is supported.`,
        );
      }
      const limit = parseIntOpt(globals.limit);
      const after = localOpts.after;
      const result = await users.getFollowedArtists(buildClient(globals), {
        type: 'artist',
        ...(after !== undefined ? { after } : {}),
        ...(limit !== undefined ? { limit } : {}),
      });
      emit(result, format);
    });

  usersCmd
    .command('follow')
    .description('Follow artists or users (scope: user-follow-modify)')
    .requiredOption('--type <type>', 'artist or user')
    .requiredOption('--ids <ids>', 'Comma-separated IDs (max 50)')
    .action(async (_opts, cmd: Command) => {
      const globals = readGlobals(cmd);
      const format = resolveFormat(globals);
      const localOpts = cmd.opts<{ type: string; ids: string }>();
      assertFollowType(localOpts.type);
      await users.followArtistsOrUsers(buildClient(globals), {
        type: localOpts.type,
        ids: parseIds(localOpts.ids),
      });
      emit({ ok: true }, format);
    });

  usersCmd
    .command('unfollow')
    .description('Unfollow artists or users (scope: user-follow-modify)')
    .requiredOption('--type <type>', 'artist or user')
    .requiredOption('--ids <ids>', 'Comma-separated IDs (max 50)')
    .action(async (_opts, cmd: Command) => {
      const globals = readGlobals(cmd);
      const format = resolveFormat(globals);
      const localOpts = cmd.opts<{ type: string; ids: string }>();
      assertFollowType(localOpts.type);
      await users.unfollowArtistsOrUsers(buildClient(globals), {
        type: localOpts.type,
        ids: parseIds(localOpts.ids),
      });
      emit({ ok: true }, format);
    });

  usersCmd
    .command('following-contains')
    .description(
      'Check whether the user follows artists or users (scope: user-follow-read)',
    )
    .requiredOption('--type <type>', 'artist or user')
    .requiredOption('--ids <ids>', 'Comma-separated IDs (max 50)')
    .action(async (_opts, cmd: Command) => {
      const globals = readGlobals(cmd);
      const format = resolveFormat(globals);
      const localOpts = cmd.opts<{ type: string; ids: string }>();
      assertFollowType(localOpts.type);
      const result = await users.checkIfCurrentUserFollows(buildClient(globals), {
        type: localOpts.type,
        ids: parseIds(localOpts.ids),
      });
      emit(result, format);
    });

  return usersCmd;
}
