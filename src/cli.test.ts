/**
 * End-to-end tests for the root CLI entry point.
 *
 * These tests exercise the full commander program built by `buildProgram()`
 * plus the `run()` process-level wrapper, which means we assert on:
 *   - The composed help output (every sub-program appears).
 *   - `--version` stdout.
 *   - Error → exit-code mapping for every typed Spotify error.
 *   - The auth-gate hint when no token is stored and no `--app-auth` flag
 *     is passed.
 *
 * Resource modules are mocked so no real Spotify HTTP traffic is
 * attempted. The auth module is mocked for the auth-gate path.
 */

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import pkg from '../package.json' with { type: 'json' };
import * as auth from './auth/index.js';
import { buildProgram, mapErrorToExit, run } from './cli.js';
import {
  SpotifyApiError,
  SpotifyAuthError,
  SpotifyBadRequestError,
  SpotifyNotFoundError,
  SpotifyRateLimitError,
} from './client/errors.js';
import * as albums from './resources/albums.js';

vi.mock('./resources/albums.js', () => ({
  getAlbum: vi.fn(),
  getSeveralAlbums: vi.fn(),
  getAlbumTracks: vi.fn(),
  getUsersSavedAlbums: vi.fn(),
  saveAlbumsForCurrentUser: vi.fn(),
  removeUsersSavedAlbums: vi.fn(),
  checkUsersSavedAlbums: vi.fn(),
  getNewReleases: vi.fn(),
}));

vi.mock('./auth/index.js', () => ({
  login: vi.fn(),
  logout: vi.fn(),
  status: vi.fn(() =>
    Promise.resolve({
      mode: null,
      authenticated: false,
      expiresAt: null,
      scopes: [],
    }),
  ),
  createUserTokenProvider: vi.fn(() => ({
    getAccessToken: vi.fn().mockResolvedValue('tok'),
    refresh: vi.fn().mockResolvedValue('tok'),
  })),
  createAppTokenProvider: vi.fn(() => ({
    getAccessToken: vi.fn().mockResolvedValue('tok'),
    refresh: vi.fn().mockResolvedValue('tok'),
  })),
}));

interface CapturedIO {
  stdout: string;
  stderr: string;
}

let io: CapturedIO;
let originalStdoutWrite: typeof process.stdout.write;
let originalStderrWrite: typeof process.stderr.write;
let originalExit: typeof process.exit;
let exitCalls: number[];

beforeEach(() => {
  io = { stdout: '', stderr: '' };
  originalStdoutWrite = process.stdout.write.bind(process.stdout);
  originalStderrWrite = process.stderr.write.bind(process.stderr);
  originalExit = process.exit.bind(process);
  exitCalls = [];
  process.stdout.write = ((chunk: string | Uint8Array): boolean => {
    io.stdout +=
      typeof chunk === 'string' ? chunk : Buffer.from(chunk).toString('utf8');
    return true;
  }) as typeof process.stdout.write;
  process.stderr.write = ((chunk: string | Uint8Array): boolean => {
    io.stderr +=
      typeof chunk === 'string' ? chunk : Buffer.from(chunk).toString('utf8');
    return true;
  }) as typeof process.stderr.write;
  process.exit = ((code?: number): never => {
    exitCalls.push(code ?? 0);
    throw new Error(`__process_exit_${String(code ?? 0)}__`);
  }) as typeof process.exit;
});

afterEach(() => {
  process.stdout.write = originalStdoutWrite;
  process.stderr.write = originalStderrWrite;
  process.exit = originalExit;
  vi.clearAllMocks();
});

async function runCatching(argv: readonly string[]): Promise<number> {
  try {
    await run(argv);
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    const match = /__process_exit_(-?\d+)__/.exec(msg);
    if (match?.[1] !== undefined) {
      return Number.parseInt(match[1], 10);
    }
    throw err;
  }
  return 0;
}

describe('buildProgram()', () => {
  it('--version prints the package.json version', async () => {
    const program = buildProgram();
    program.exitOverride();
    try {
      await program.parseAsync(['node', 'spotify', '--version']);
    } catch {
      // Commander throws on --version with exitOverride; we only care about stdout.
    }
    expect(io.stdout.trim()).toBe((pkg as { version: string }).version);
  });

  it('--help lists every resource group plus auth', () => {
    const program = buildProgram();
    const help = program.helpInformation();
    const groups = [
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
      'auth',
    ];
    for (const group of groups) {
      expect(help).toContain(group);
    }
  });

  it('auth --help lists login/logout/status/whoami', () => {
    const program = buildProgram();
    const authCmd = program.commands.find((c) => c.name() === 'auth');
    expect(authCmd).toBeDefined();
    if (!authCmd) throw new Error('unreachable');
    const help = authCmd.helpInformation();
    expect(help).toContain('login');
    expect(help).toContain('logout');
    expect(help).toContain('status');
    expect(help).toContain('whoami');
  });

  it('registers the shared flags on the root program', () => {
    const program = buildProgram();
    const help = program.helpInformation();
    expect(help).toContain('--format');
    expect(help).toContain('--limit');
    expect(help).toContain('--offset');
    expect(help).toContain('--market');
    expect(help).toContain('--app-auth');
    expect(help).toContain('--client-id');
    expect(help).toContain('--client-secret');
    expect(help).toContain('--redirect-uri');
    expect(help).toContain('--verbose');
  });
});

describe('mapErrorToExit()', () => {
  const fakeRequest = {
    method: 'GET' as const,
    path: '/albums/abc',
  };

  it('maps SpotifyAuthError to 2', () => {
    expect(mapErrorToExit(new SpotifyAuthError('nope'))).toBe(2);
  });

  it('maps SpotifyRateLimitError to 3', () => {
    const err = new SpotifyRateLimitError(1000, null, fakeRequest);
    expect(mapErrorToExit(err)).toBe(3);
  });

  it('maps SpotifyNotFoundError to 4', () => {
    const err = new SpotifyNotFoundError(null, fakeRequest);
    expect(mapErrorToExit(err)).toBe(4);
  });

  it('maps SpotifyBadRequestError to 5', () => {
    const err = new SpotifyBadRequestError(null, fakeRequest);
    expect(mapErrorToExit(err)).toBe(5);
  });

  it('maps other SpotifyApiError to 1', () => {
    const err = new SpotifyApiError(503, null, fakeRequest);
    expect(mapErrorToExit(err)).toBe(1);
  });

  it('maps arbitrary Error to 1', () => {
    expect(mapErrorToExit(new Error('boom'))).toBe(1);
  });

  it('maps non-Error throwables to 1', () => {
    expect(mapErrorToExit('just a string')).toBe(1);
  });
});

describe('run() — happy path', () => {
  it('executes albums get abc with --app-auth and prints the fixture', async () => {
    vi.mocked(albums.getAlbum).mockResolvedValue({
      id: 'abc',
      name: 'Fixture Album',
    } as never);
    const code = await runCatching([
      'node',
      'spotify',
      '--app-auth',
      '--client-id',
      'cid',
      '--client-secret',
      'sec',
      'albums',
      'get',
      'abc',
    ]);
    expect(code).toBe(0);
    expect(io.stdout).toContain('Fixture Album');
    expect(albums.getAlbum).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({ id: 'abc' }),
    );
  });
});

describe('run() — error mapping', () => {
  const fakeRequest = {
    method: 'GET' as const,
    path: '/albums/abc',
  };

  async function runAlbumsGetExpecting(err: Error): Promise<number> {
    vi.mocked(albums.getAlbum).mockRejectedValueOnce(err);
    return runCatching([
      'node',
      'spotify',
      '--app-auth',
      '--client-id',
      'cid',
      '--client-secret',
      'sec',
      'albums',
      'get',
      'abc',
    ]);
  }

  it('SpotifyAuthError → exit 2', async () => {
    const code = await runAlbumsGetExpecting(new SpotifyAuthError('nope'));
    expect(code).toBe(2);
    expect(io.stderr).toContain('spotify:');
  });

  it('SpotifyRateLimitError → exit 3', async () => {
    const code = await runAlbumsGetExpecting(
      new SpotifyRateLimitError(1000, null, fakeRequest),
    );
    expect(code).toBe(3);
  });

  it('SpotifyNotFoundError → exit 4', async () => {
    const code = await runAlbumsGetExpecting(
      new SpotifyNotFoundError(null, fakeRequest),
    );
    expect(code).toBe(4);
  });

  it('SpotifyBadRequestError → exit 5', async () => {
    const code = await runAlbumsGetExpecting(
      new SpotifyBadRequestError(null, fakeRequest),
    );
    expect(code).toBe(5);
  });

  it('generic Error → exit 1', async () => {
    const code = await runAlbumsGetExpecting(new Error('boom'));
    expect(code).toBe(1);
    expect(io.stderr).toContain('boom');
  });
});

describe('run() — auth gate', () => {
  it('prints hint and exits 2 when no token and not --app-auth', async () => {
    vi.mocked(auth.status).mockResolvedValueOnce({
      mode: null,
      authenticated: false,
      expiresAt: null,
      scopes: [],
    });
    const code = await runCatching(['node', 'spotify', 'albums', 'get', 'abc']);
    expect(code).toBe(2);
    expect(io.stderr).toContain("Run 'spotify auth login' first.");
    // Resource should not have been called.
    expect(albums.getAlbum).not.toHaveBeenCalled();
  });

  it('does NOT gate `auth` sub-commands', async () => {
    vi.mocked(auth.status).mockResolvedValue({
      mode: null,
      authenticated: false,
      expiresAt: null,
      scopes: [],
    });
    const code = await runCatching(['node', 'spotify', 'auth', 'status']);
    expect(code).toBe(0);
    // Output should be the status payload, NOT the hint line.
    expect(io.stderr).not.toContain("Run 'spotify auth login' first.");
  });

  it('does NOT gate when --app-auth is present', async () => {
    vi.mocked(albums.getAlbum).mockResolvedValue({ id: 'abc' } as never);
    const code = await runCatching([
      'node',
      'spotify',
      '--app-auth',
      '--client-id',
      'cid',
      '--client-secret',
      'sec',
      'albums',
      'get',
      'abc',
    ]);
    expect(code).toBe(0);
    expect(io.stderr).not.toContain("Run 'spotify auth login' first.");
  });

  it('falls through when auth.status() throws (surfaces real error)', async () => {
    vi.mocked(auth.status).mockImplementationOnce(() =>
      Promise.reject(new Error('disk bust')),
    );
    vi.mocked(albums.getAlbum).mockResolvedValue({ id: 'abc' } as never);
    const code = await runCatching(['node', 'spotify', 'albums', 'get', 'abc']);
    // The auth probe failure is swallowed and the command runs as if gated OK;
    // it then succeeds against the mocked resource.
    expect(code).toBe(0);
  });
});

describe('run() — commander help/version paths', () => {
  it('--help exits 0 without calling any resource', async () => {
    const code = await runCatching(['node', 'spotify', '--help']);
    expect(code).toBe(0);
    expect(albums.getAlbum).not.toHaveBeenCalled();
  });

  it('--version exits 0 and prints the package version', async () => {
    const code = await runCatching(['node', 'spotify', '--version']);
    expect(code).toBe(0);
    expect(io.stdout.trim()).toBe((pkg as { version: string }).version);
  });
});

describe('run() — auth sub-program actions', () => {
  it('auth logout calls auth.logout() and prints ok', async () => {
    vi.mocked(auth.logout).mockResolvedValueOnce(undefined);
    const code = await runCatching(['node', 'spotify', 'auth', 'logout']);
    expect(code).toBe(0);
    expect(auth.logout).toHaveBeenCalled();
    expect(JSON.parse(io.stdout)).toEqual({ ok: true });
  });

  it('auth status prints the result of auth.status()', async () => {
    vi.mocked(auth.status).mockResolvedValueOnce({
      mode: 'user',
      authenticated: true,
      expiresAt: 1234,
      scopes: ['user-read-private'],
    });
    const code = await runCatching(['node', 'spotify', 'auth', 'status']);
    expect(code).toBe(0);
    expect(JSON.parse(io.stdout)).toEqual({
      mode: 'user',
      authenticated: true,
      expiresAt: 1234,
      scopes: ['user-read-private'],
    });
  });

  it('auth login defaults to the union scope set', async () => {
    vi.mocked(auth.login).mockResolvedValueOnce({
      accessToken: 'tok',
      expiresAt: 99,
      mode: 'user',
    });
    const code = await runCatching([
      'node',
      'spotify',
      '--client-id',
      'cid',
      'auth',
      'login',
    ]);
    expect(code).toBe(0);
    const call = vi.mocked(auth.login).mock.calls[0]?.[0];
    expect(call?.scopes.length).toBeGreaterThan(5);
    expect(call?.scopes).toContain('user-read-private');
  });

  it('auth login reads client id from $SPOTIFY_CLIENT_ID', async () => {
    vi.mocked(auth.login).mockResolvedValueOnce({
      accessToken: 'tok',
      expiresAt: 99,
      mode: 'user',
    });
    const savedId = process.env.SPOTIFY_CLIENT_ID;
    const savedRedirect = process.env.SPOTIFY_REDIRECT_URI;
    process.env.SPOTIFY_CLIENT_ID = 'env-cid';
    process.env.SPOTIFY_REDIRECT_URI = 'http://localhost:9999/cb';
    try {
      const code = await runCatching(['node', 'spotify', 'auth', 'login']);
      expect(code).toBe(0);
      const call = vi.mocked(auth.login).mock.calls[0]?.[0];
      expect(call?.clientId).toBe('env-cid');
      expect(call?.redirectUri).toBe('http://localhost:9999/cb');
    } finally {
      if (savedId === undefined) delete process.env.SPOTIFY_CLIENT_ID;
      else process.env.SPOTIFY_CLIENT_ID = savedId;
      if (savedRedirect === undefined) delete process.env.SPOTIFY_REDIRECT_URI;
      else process.env.SPOTIFY_REDIRECT_URI = savedRedirect;
    }
  });

  it('auth login --scopes empty string falls back to defaults', async () => {
    vi.mocked(auth.login).mockResolvedValueOnce({
      accessToken: 'tok',
      expiresAt: 99,
      mode: 'user',
    });
    const code = await runCatching([
      'node',
      'spotify',
      '--client-id',
      'cid',
      'auth',
      'login',
      '--scopes',
      '',
    ]);
    expect(code).toBe(0);
    const call = vi.mocked(auth.login).mock.calls[0]?.[0];
    expect(call?.scopes.length).toBeGreaterThan(5);
  });

  it('auth login --scopes splits on commas', async () => {
    vi.mocked(auth.login).mockResolvedValueOnce({
      accessToken: 'tok',
      expiresAt: 99,
      mode: 'user',
    });
    const code = await runCatching([
      'node',
      'spotify',
      '--client-id',
      'cid',
      'auth',
      'login',
      '--scopes',
      'user-read-private,playlist-read-private',
    ]);
    expect(code).toBe(0);
    const call = vi.mocked(auth.login).mock.calls[0]?.[0];
    expect(call?.scopes).toEqual(['user-read-private', 'playlist-read-private']);
  });

  it('auth login errors when no client id is configured', async () => {
    const saved = process.env.SPOTIFY_CLIENT_ID;
    delete process.env.SPOTIFY_CLIENT_ID;
    try {
      const code = await runCatching(['node', 'spotify', 'auth', 'login']);
      expect(code).toBe(2);
      expect(io.stderr).toContain('missing client id');
    } finally {
      if (saved !== undefined) process.env.SPOTIFY_CLIENT_ID = saved;
    }
  });

  it('auth whoami without stored token returns status + null profile', async () => {
    vi.mocked(auth.status).mockResolvedValueOnce({
      mode: null,
      authenticated: false,
      expiresAt: null,
      scopes: [],
    });
    const code = await runCatching(['node', 'spotify', 'auth', 'whoami']);
    expect(code).toBe(0);
    const parsed = JSON.parse(io.stdout) as {
      authenticated: boolean;
      profile: unknown;
    };
    expect(parsed.authenticated).toBe(false);
    expect(parsed.profile).toBeNull();
  });

  it('auth whoami with a stored user token uses createUserTokenProvider', async () => {
    vi.mocked(auth.status).mockResolvedValueOnce({
      mode: 'user',
      authenticated: true,
      expiresAt: 9999,
      scopes: ['user-read-private'],
    });
    const usersModule = await import('./resources/users.js');
    const getMeSpy = vi
      .spyOn(usersModule, 'getCurrentUsersProfile')
      .mockResolvedValue({
        id: 'me',
        display_name: 'Fixture',
      } as never);
    const code = await runCatching([
      'node',
      'spotify',
      '--client-id',
      'cid',
      'auth',
      'whoami',
    ]);
    expect(code).toBe(0);
    expect(auth.createUserTokenProvider).toHaveBeenCalled();
    expect(getMeSpy).toHaveBeenCalled();
    getMeSpy.mockRestore();
  });

  it('auth whoami with --app-auth reads client secret from env', async () => {
    vi.mocked(auth.status).mockResolvedValueOnce({
      mode: 'app',
      authenticated: true,
      expiresAt: 9999,
      scopes: [],
    });
    const usersModule = await import('./resources/users.js');
    const getMeSpy = vi
      .spyOn(usersModule, 'getCurrentUsersProfile')
      .mockResolvedValue({ id: 'me' } as never);
    const savedId = process.env.SPOTIFY_CLIENT_ID;
    const savedSec = process.env.SPOTIFY_CLIENT_SECRET;
    process.env.SPOTIFY_CLIENT_ID = 'env-cid';
    process.env.SPOTIFY_CLIENT_SECRET = 'env-sec';
    try {
      const code = await runCatching([
        'node',
        'spotify',
        '--app-auth',
        'auth',
        'whoami',
      ]);
      expect(code).toBe(0);
      const call = vi.mocked(auth.createAppTokenProvider).mock.calls.at(-1)?.[0];
      expect(call?.clientId).toBe('env-cid');
      expect(call?.clientSecret).toBe('env-sec');
    } finally {
      if (savedId === undefined) delete process.env.SPOTIFY_CLIENT_ID;
      else process.env.SPOTIFY_CLIENT_ID = savedId;
      if (savedSec === undefined) delete process.env.SPOTIFY_CLIENT_SECRET;
      else process.env.SPOTIFY_CLIENT_SECRET = savedSec;
    }
    getMeSpy.mockRestore();
  });

  it('auth whoami with --app-auth builds an HTTP client via createAppTokenProvider', async () => {
    vi.mocked(auth.status).mockResolvedValueOnce({
      mode: 'app',
      authenticated: true,
      expiresAt: 9999,
      scopes: [],
    });
    // Stub the users resource so no real fetch is attempted.
    const usersModule = await import('./resources/users.js');
    const getMeSpy = vi
      .spyOn(usersModule, 'getCurrentUsersProfile')
      .mockResolvedValue({
        id: 'me',
        display_name: 'Fixture',
      } as never);
    const code = await runCatching([
      'node',
      'spotify',
      '--app-auth',
      '--client-id',
      'cid',
      '--client-secret',
      'sec',
      'auth',
      'whoami',
    ]);
    expect(code).toBe(0);
    expect(getMeSpy).toHaveBeenCalled();
    expect(auth.createAppTokenProvider).toHaveBeenCalled();
    getMeSpy.mockRestore();
  });
});

describe('flag validation', () => {
  it('rejects an unknown --format value (commander choice enforcement)', async () => {
    const code = await runCatching(['node', 'spotify', '--format', 'yaml', 'auth', 'status']);
    expect(code).not.toBe(0);
  });

  it('rejects a non-numeric --limit value', async () => {
    const code = await runCatching([
      'node',
      'spotify',
      '--limit',
      'not-a-number',
      'auth',
      'status',
    ]);
    expect(code).not.toBe(0);
  });
});

describe('run() — verbose + inline-flag parsing', () => {
  it('--verbose sets SPOTIFY_CLI_LOG_LEVEL=debug for the invocation', async () => {
    vi.mocked(albums.getAlbum).mockResolvedValue({ id: 'abc' } as never);
    const saved = process.env.SPOTIFY_CLI_LOG_LEVEL;
    delete process.env.SPOTIFY_CLI_LOG_LEVEL;
    try {
      const code = await runCatching([
        'node',
        'spotify',
        '--verbose',
        '--app-auth',
        '--client-id',
        'cid',
        '--client-secret',
        'sec',
        'albums',
        'get',
        'abc',
      ]);
      expect(code).toBe(0);
      expect(process.env.SPOTIFY_CLI_LOG_LEVEL).toBe('debug');
    } finally {
      if (saved !== undefined) {
        process.env.SPOTIFY_CLI_LOG_LEVEL = saved;
      } else {
        delete process.env.SPOTIFY_CLI_LOG_LEVEL;
      }
    }
  });

  it('invoked with no arguments falls through to commander help', async () => {
    const code = await runCatching(['node', 'spotify']);
    // Commander exits 1 with no args + no default action.
    expect(code).not.toBe(0);
  });

  it('prints a useful message for non-Error throwables (e.g. string)', async () => {
    vi.mocked(albums.getAlbum).mockImplementationOnce(() => {
      // eslint-disable-next-line @typescript-eslint/only-throw-error
      throw 'plain-string-throwable';
    });
    const code = await runCatching([
      'node',
      'spotify',
      '--app-auth',
      '--client-id',
      'cid',
      '--client-secret',
      'sec',
      'albums',
      'get',
      'abc',
    ]);
    expect(code).toBe(1);
    expect(io.stderr).toContain('plain-string-throwable');
  });

  it('handles --flag=value inline form when resolving the sub-command', async () => {
    vi.mocked(albums.getAlbum).mockResolvedValue({ id: 'abc' } as never);
    const code = await runCatching([
      'node',
      'spotify',
      '--format=json',
      '--app-auth',
      '--client-id',
      'cid',
      '--client-secret',
      'sec',
      'albums',
      'get',
      'abc',
    ]);
    expect(code).toBe(0);
    expect(albums.getAlbum).toHaveBeenCalled();
  });
});
