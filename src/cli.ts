/**
 * Root CLI assembly.
 *
 * Responsibilities:
 *  - Build a commander program with the shared flags documented in
 *    `docs/architecture.md` §4.
 *  - Register every resource sub-program (albums, artists, …) plus the
 *    synthetic `auth` sub-program (login/logout/status/whoami).
 *  - Provide {@link run} — a process-oriented wrapper that maps typed
 *    Spotify errors to the exit-code taxonomy in §3 and prints a single
 *    diagnostic line to stderr.
 *  - Guard non-auth user commands with a stored-token check so first-time
 *    users get a friendly "run `spotify auth login`" hint instead of an
 *    obscure 401.
 *
 * @module cli
 */

import { Command, CommanderError, InvalidArgumentError, Option } from 'commander';

import pkg from '../package.json' with { type: 'json' };
import * as auth from './auth/index.js';
import {
  SpotifyApiError,
  SpotifyAuthError,
  SpotifyBadRequestError,
  SpotifyNotFoundError,
  SpotifyRateLimitError,
} from './client/errors.js';
import { createHttpClient, type HttpClient, type TokenProvider } from './client/http.js';
import { registerAlbumsCommands } from './commands/albums.js';
import { registerArtistsCommands } from './commands/artists.js';
import { registerAudiobooksCommands } from './commands/audiobooks.js';
import { registerCategoriesCommands } from './commands/categories.js';
import { registerChaptersCommands } from './commands/chapters.js';
import { registerEpisodesCommands } from './commands/episodes.js';
import { registerMarketsCommands } from './commands/markets.js';
import { registerPlayerCommands } from './commands/player.js';
import { registerPlaylistsCommands } from './commands/playlists.js';
import { registerSearchCommands } from './commands/search.js';
import { registerShowsCommands } from './commands/shows.js';
import { registerTracksCommands } from './commands/tracks.js';
import { registerUsersCommands } from './commands/users.js';
import { render, type OutputFormat } from './output/format.js';
import * as users from './resources/users.js';

const PACKAGE_VERSION: string =
  typeof (pkg as { version?: unknown }).version === 'string'
    ? (pkg as { version: string }).version
    : '0.0.0';

/**
 * Union of every scope requested by any CLI command. Kept here so
 * `spotify auth login` (no `--scopes`) grants a single wide token that works
 * for every other sub-command. Users who want a narrower grant can pass
 * `--scopes <csv>`.
 */
const DEFAULT_LOGIN_SCOPES: readonly string[] = [
  'user-read-private',
  'user-read-email',
  'user-library-read',
  'user-library-modify',
  'user-top-read',
  'user-read-recently-played',
  'user-follow-read',
  'user-follow-modify',
  'user-read-playback-state',
  'user-modify-playback-state',
  'user-read-currently-playing',
  'playlist-read-private',
  'playlist-read-collaborative',
  'playlist-modify-private',
  'playlist-modify-public',
  'ugc-image-upload',
  'streaming',
];

const DEFAULT_REDIRECT_URI = 'http://127.0.0.1:8888/callback';

/** Every registered resource group, used for the auth-gate allowlist. */
const RESOURCE_GROUPS: readonly string[] = [
  'albums',
  'artists',
  'audiobooks',
  'categories',
  'chapters',
  'episodes',
  'markets',
  'player',
  'playlists',
  'search',
  'shows',
  'tracks',
  'users',
];

/**
 * Resource groups that reach public endpoints and can run under app-auth
 * (client-credentials) without a stored user token. The auth-gate skips
 * these so first-time users can invoke them with just `SPOTIFY_CLIENT_ID`
 * + `SPOTIFY_CLIENT_SECRET` configured in the environment.
 */
const PUBLIC_RESOURCE_GROUPS: readonly string[] = ['markets'];

interface RootGlobalOpts {
  format?: OutputFormat;
  limit?: string;
  offset?: string;
  market?: string;
  appAuth?: boolean;
  clientId?: string;
  clientSecret?: string;
  redirectUri?: string;
  verbose?: boolean;
}

function parseFormat(value: string): OutputFormat {
  if (value === 'json' || value === 'table' || value === 'csv') {
    return value;
  }
  throw new InvalidArgumentError(
    `Unknown format "${value}". Expected one of: json, table, csv.`,
  );
}

function parsePositiveInt(value: string): string {
  const n = Number.parseInt(value, 10);
  if (Number.isNaN(n)) {
    throw new InvalidArgumentError(`Not a valid integer: ${value}`);
  }
  // Preserve as string so downstream command code (which expects string) can
  // parse it the same way. Normalizes things like " 10 " → "10".
  return String(n);
}

function emit(data: unknown, format: OutputFormat): void {
  const text = render(data, format);
  process.stdout.write(text);
  if (!text.endsWith('\n')) process.stdout.write('\n');
}

function buildAuthCommand(program: Command): Command {
  const authCmd = program
    .command('auth')
    .description('Manage Spotify user authentication (PKCE flow)');

  authCmd
    .command('login')
    .description('Complete the Authorization Code + PKCE flow and store tokens on disk')
    .option('--scopes <csv>', 'Comma-separated OAuth scopes (default: union of every CLI scope)')
    .action(async (_opts: unknown, cmd: Command) => {
      const globals = cmd.optsWithGlobals<RootGlobalOpts>();
      const localOpts = cmd.opts<{ scopes?: string }>();
      const scopes =
        localOpts.scopes !== undefined && localOpts.scopes.length > 0
          ? localOpts.scopes
              .split(',')
              .map((s) => s.trim())
              .filter((s) => s.length > 0)
          : DEFAULT_LOGIN_SCOPES;
      const clientId = globals.clientId ?? process.env.SPOTIFY_CLIENT_ID ?? '';
      if (clientId === '') {
        throw new SpotifyAuthError(
          'missing client id — pass --client-id or set SPOTIFY_CLIENT_ID',
        );
      }
      const redirectUri =
        globals.redirectUri ?? process.env.SPOTIFY_REDIRECT_URI ?? DEFAULT_REDIRECT_URI;
      await auth.login({ clientId, scopes, redirectUri });
      emit({ ok: true, scopes }, globals.format ?? 'json');
    });

  authCmd
    .command('logout')
    .description('Delete the persisted token record from disk')
    .action(async (_opts: unknown, cmd: Command) => {
      const globals = cmd.optsWithGlobals<RootGlobalOpts>();
      await auth.logout();
      emit({ ok: true }, globals.format ?? 'json');
    });

  authCmd
    .command('status')
    .description('Report whether the CLI has a usable token and when it expires')
    .action(async (_opts: unknown, cmd: Command) => {
      const globals = cmd.optsWithGlobals<RootGlobalOpts>();
      const result = await auth.status();
      emit(result, globals.format ?? 'json');
    });

  authCmd
    .command('whoami')
    .description('Print auth status plus the current user profile from /me')
    .action(async (_opts: unknown, cmd: Command) => {
      const globals = cmd.optsWithGlobals<RootGlobalOpts>();
      const format = globals.format ?? 'json';
      const s = await auth.status();
      if (!s.authenticated) {
        emit({ ...s, profile: null }, format);
        return;
      }
      const client = buildClientFromGlobals(globals);
      const profile = await users.getCurrentUsersProfile(client);
      emit({ ...s, profile }, format);
    });

  return authCmd;
}

function buildClientFromGlobals(opts: RootGlobalOpts): HttpClient {
  const clientId = opts.clientId ?? process.env.SPOTIFY_CLIENT_ID ?? '';
  const provider: TokenProvider =
    opts.appAuth === true
      ? auth.createAppTokenProvider({
          clientId,
          clientSecret:
            opts.clientSecret ?? process.env.SPOTIFY_CLIENT_SECRET ?? '',
        })
      : auth.createUserTokenProvider({ clientId });
  return createHttpClient({ tokenProvider: provider });
}

/**
 * Build and return the root commander program.
 *
 * Safe to call multiple times — every invocation produces a fresh `Command`.
 * Tests rely on that so they can introspect `helpInformation()` without
 * clobbering shared state.
 */
export function buildProgram(): Command {
  const program = new Command();
  program
    .name('spotify')
    .description('Command-line interface for the Spotify Web API')
    .version(PACKAGE_VERSION, '-v, --version', 'Print the CLI version and exit')
    .addOption(
      new Option(
        '--format <format>',
        'Output format for command results',
      )
        .choices(['json', 'table', 'csv'])
        .default('json')
        .argParser(parseFormat),
    )
    .option('--limit <n>', 'Items per page (list endpoints only)', parsePositiveInt)
    .option('--offset <n>', 'Page offset (list endpoints only)', parsePositiveInt)
    .option('--market <code>', 'ISO 3166-1 alpha-2 market code')
    .option('--app-auth', 'Use client-credentials (app-only) instead of user token', false)
    .option(
      '--client-id <id>',
      'Spotify client ID (defaults to $SPOTIFY_CLIENT_ID)',
    )
    .option(
      '--client-secret <secret>',
      'Spotify client secret (only with --app-auth; defaults to $SPOTIFY_CLIENT_SECRET)',
    )
    .option(
      '--redirect-uri <uri>',
      'OAuth redirect URI (defaults to $SPOTIFY_REDIRECT_URI or http://127.0.0.1:8888/callback)',
    )
    .option('--verbose', 'Set SPOTIFY_CLI_LOG_LEVEL=debug for this invocation', false);

  // `--verbose` toggles the log-level env var before any sub-command runs.
  program.hook('preAction', (thisCommand, actionCommand) => {
    const globals = actionCommand.optsWithGlobals<RootGlobalOpts>();
    if (globals.verbose === true) {
      process.env.SPOTIFY_CLI_LOG_LEVEL = 'debug';
    }
    return undefined;
  });

  registerAlbumsCommands(program);
  registerArtistsCommands(program);
  registerAudiobooksCommands(program);
  registerCategoriesCommands(program);
  registerChaptersCommands(program);
  registerEpisodesCommands(program);
  registerMarketsCommands(program);
  registerPlayerCommands(program);
  registerPlaylistsCommands(program);
  registerSearchCommands(program);
  registerShowsCommands(program);
  registerTracksCommands(program);
  registerUsersCommands(program);
  buildAuthCommand(program);

  return program;
}

/**
 * Map an unknown error to a CLI exit code per `docs/architecture.md` §3.
 *
 * Order matters: subclasses (`SpotifyRateLimitError`, `SpotifyNotFoundError`,
 * `SpotifyBadRequestError`) must be checked BEFORE the `SpotifyApiError`
 * base class, otherwise they collapse to `1`.
 */
export function mapErrorToExit(err: unknown): number {
  if (err instanceof SpotifyAuthError) return 2;
  if (err instanceof SpotifyRateLimitError) return 3;
  if (err instanceof SpotifyNotFoundError) return 4;
  if (err instanceof SpotifyBadRequestError) return 5;
  if (err instanceof SpotifyApiError) return 1;
  return 1;
}

function isCommanderExit(err: unknown): err is CommanderError {
  return err instanceof CommanderError;
}

/**
 * Return the first non-flag token after the program name. Used by the
 * auth-gate hint to decide whether the invoked sub-program is `auth`.
 *
 * `argv` is expected to be the full `process.argv`, i.e. includes the
 * Node binary and script path.
 */
function firstSubcommand(argv: readonly string[]): string | undefined {
  // Skip `node` and the script path; find the first arg that does NOT start
  // with `-`. Shared flags like `--format json` can legally appear before the
  // sub-command, so we must also skip their values. We keep this heuristic
  // conservative: we know every shared flag either takes a single value or
  // is a boolean, which is plenty for the auth-gate decision.
  const FLAGS_WITH_VALUE = new Set([
    '--format',
    '--limit',
    '--offset',
    '--market',
    '--client-id',
    '--client-secret',
    '--redirect-uri',
  ]);
  let i = 2;
  while (i < argv.length) {
    const arg = argv[i];
    if (arg === undefined) break;
    if (!arg.startsWith('-')) return arg;
    if (arg.includes('=')) {
      i += 1;
      continue;
    }
    if (FLAGS_WITH_VALUE.has(arg)) {
      i += 2;
      continue;
    }
    i += 1;
  }
  return undefined;
}

/**
 * Return `true` when the invocation targets a real resource sub-command
 * (i.e. something that will attempt a Spotify API call). Flags-only
 * invocations (`--help`, `--version`), the `auth` group, and public
 * resource groups (e.g. `markets`) that can run under app-auth without a
 * stored user token are excluded.
 */
function needsAuthGate(argv: readonly string[]): boolean {
  const first = firstSubcommand(argv);
  if (first === undefined) return false;
  if (first === 'auth') return false;
  if (PUBLIC_RESOURCE_GROUPS.includes(first)) return false;
  return RESOURCE_GROUPS.includes(first);
}

function hasAppAuthFlag(argv: readonly string[]): boolean {
  return argv.includes('--app-auth');
}

function isHelpOrVersion(argv: readonly string[]): boolean {
  return argv.includes('--help') || argv.includes('-h') || argv.includes('--version') || argv.includes('-v');
}

/**
 * Parse `argv` and run the matched command. On error, print a single
 * diagnostic line to stderr and exit with the mapped code. Never throws —
 * always terminates the process with a meaningful exit status.
 */
export async function run(argv: readonly string[]): Promise<void> {
  // Auth gate: if the user invokes a resource command without `--app-auth`
  // AND no stored user token exists, print the one-liner from
  // `docs/architecture.md` §5 and bail. This is intentionally explicit —
  // we NEVER auto-launch the browser.
  if (needsAuthGate(argv) && !hasAppAuthFlag(argv) && !isHelpOrVersion(argv)) {
    let authenticated: boolean | null = null;
    try {
      const s = await auth.status();
      authenticated = s.authenticated;
    } catch {
      // Status probe failures (e.g. unreadable token file) fall through to
      // the command itself so the user sees a real error message.
      authenticated = null;
    }
    if (authenticated === false) {
      process.stderr.write("Run 'spotify auth login' first.\n");
      process.exit(2);
    }
  }

  const program = buildProgram();
  program.exitOverride();

  try {
    await program.parseAsync(argv as string[]);
  } catch (err) {
    if (isCommanderExit(err)) {
      // Commander already wrote its own help/error text. Just propagate the
      // intended exit code (0 for --help/--version, non-zero otherwise).
      process.exit(err.exitCode);
    }
    const code = mapErrorToExit(err);
    const message = err instanceof Error ? err.message : String(err);
    process.stderr.write(`spotify: ${message}\n`);
    process.exit(code);
  }
}
