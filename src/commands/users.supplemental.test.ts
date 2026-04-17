/**
 * Supplemental unit tests for the `users` command group.
 *
 * Covers branches the primary test file does not hit:
 *   - `--app-auth` selects `createAppTokenProvider`.
 *   - parseBoolOpt with "true" / "yes" / "1" / "no" and unrecognized values.
 *   - Validator throws for unknown top-items type, follow type, time-range.
 *   - `following --type foo` non-artist rejection.
 */

import { Command } from 'commander';
import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  vi,
  type MockInstance,
} from 'vitest';

import { registerUsersCommands } from './users.js';
import * as auth from '../auth/index.js';
import * as users from '../resources/users.js';

import type * as httpModule from '../client/http.js';

vi.mock('../auth/index.js', () => ({
  createUserTokenProvider: vi.fn(() => ({
    getAccessToken: vi.fn(),
    refresh: vi.fn(),
  })),
  createAppTokenProvider: vi.fn(() => ({
    getAccessToken: vi.fn(),
    refresh: vi.fn(),
  })),
}));

vi.mock('../client/http.js', async (importOriginal) => {
  const actual = await importOriginal<typeof httpModule>();
  return {
    ...actual,
    createHttpClient: vi.fn(() => ({
      get: vi.fn(),
      post: vi.fn(),
      put: vi.fn(),
      delete: vi.fn(),
      request: vi.fn(),
    })),
  };
});

vi.mock('../resources/users.js', () => ({
  getCurrentUsersProfile: vi.fn(),
  getUsersTopItems: vi.fn(),
  getUsersProfile: vi.fn(),
  followPlaylist: vi.fn(),
  unfollowPlaylist: vi.fn(),
  getFollowedArtists: vi.fn(),
  followArtistsOrUsers: vi.fn(),
  unfollowArtistsOrUsers: vi.fn(),
  checkIfCurrentUserFollows: vi.fn(),
}));

function buildProgram(): Command {
  const program = new Command();
  program.exitOverride();
  program
    .option('--format <fmt>')
    .option('--market <code>')
    .option('--limit <n>')
    .option('--offset <n>')
    .option('--app-auth')
    .option('--client-id <id>')
    .option('--client-secret <secret>');
  registerUsersCommands(program);
  return program;
}

const captured: { stdout: string } = { stdout: '' };
let writeSpy: MockInstance;

beforeEach(() => {
  captured.stdout = '';
  writeSpy = vi
    .spyOn(process.stdout, 'write')
    .mockImplementation(((chunk: string | Uint8Array): boolean => {
      captured.stdout +=
        typeof chunk === 'string' ? chunk : Buffer.from(chunk).toString('utf8');
      return true;
    }) as typeof process.stdout.write);
});

afterEach(() => {
  writeSpy.mockRestore();
  vi.clearAllMocks();
});

describe('users --app-auth branch', () => {
  it('selects createAppTokenProvider when --app-auth is set', async () => {
    const mock = vi.mocked(users.getCurrentUsersProfile);
    mock.mockResolvedValue({ id: 'me' } as never);
    const program = buildProgram();
    await program.parseAsync(
      [
        'node',
        'spotify',
        '--app-auth',
        '--client-id',
        'cid',
        '--client-secret',
        'secret',
        'users',
        'me',
      ],
      { from: 'node' },
    );
    expect(auth.createAppTokenProvider).toHaveBeenCalledWith({
      clientId: 'cid',
      clientSecret: 'secret',
    });
  });
});

describe('users follow-playlist boolean parsing', () => {
  it('parses --public true', async () => {
    const mock = vi.mocked(users.followPlaylist);
    mock.mockResolvedValue(undefined);
    const program = buildProgram();
    await program.parseAsync(
      [
        'node',
        'spotify',
        'users',
        'follow-playlist',
        'pl1',
        '--public',
        'true',
      ],
      { from: 'node' },
    );
    expect(mock).toHaveBeenCalledWith(expect.anything(), {
      playlist_id: 'pl1',
      public: true,
    });
  });

  it('parses --public yes', async () => {
    const mock = vi.mocked(users.followPlaylist);
    mock.mockResolvedValue(undefined);
    const program = buildProgram();
    await program.parseAsync(
      [
        'node',
        'spotify',
        'users',
        'follow-playlist',
        'pl1',
        '--public',
        'yes',
      ],
      { from: 'node' },
    );
    expect(mock).toHaveBeenCalledWith(expect.anything(), {
      playlist_id: 'pl1',
      public: true,
    });
  });

  it('parses --public no', async () => {
    const mock = vi.mocked(users.followPlaylist);
    mock.mockResolvedValue(undefined);
    const program = buildProgram();
    await program.parseAsync(
      ['node', 'spotify', 'users', 'follow-playlist', 'pl1', '--public', 'no'],
      { from: 'node' },
    );
    expect(mock).toHaveBeenCalledWith(expect.anything(), {
      playlist_id: 'pl1',
      public: false,
    });
  });

  it('drops --public when the value is unrecognized', async () => {
    const mock = vi.mocked(users.followPlaylist);
    mock.mockResolvedValue(undefined);
    const program = buildProgram();
    await program.parseAsync(
      [
        'node',
        'spotify',
        'users',
        'follow-playlist',
        'pl1',
        '--public',
        'maybe',
      ],
      { from: 'node' },
    );
    const args = mock.mock.calls[0]?.[1] ?? {};
    expect(args).not.toHaveProperty('public');
  });
});

describe('users input validation throws', () => {
  it('rejects unknown top-items type', async () => {
    const program = buildProgram();
    await expect(
      program.parseAsync(
        ['node', 'spotify', 'users', 'top', 'playlists'],
        { from: 'node' },
      ),
    ).rejects.toThrow(/Invalid top-items type/);
  });

  it('rejects unknown time-range', async () => {
    const program = buildProgram();
    await expect(
      program.parseAsync(
        [
          'node',
          'spotify',
          'users',
          'top',
          'artists',
          '--time-range',
          'forever',
        ],
        { from: 'node' },
      ),
    ).rejects.toThrow(/Invalid time-range/);
  });

  it('rejects unknown follow type', async () => {
    const program = buildProgram();
    await expect(
      program.parseAsync(
        [
          'node',
          'spotify',
          'users',
          'follow',
          '--type',
          'playlist',
          '--ids',
          'a1',
        ],
        { from: 'node' },
      ),
    ).rejects.toThrow(/Invalid follow type/);
  });

  it('rejects following --type user (only artist is supported)', async () => {
    const program = buildProgram();
    await expect(
      program.parseAsync(
        ['node', 'spotify', 'users', 'following', '--type', 'user'],
        { from: 'node' },
      ),
    ).rejects.toThrow(/Only "artist" is supported/);
  });
});
