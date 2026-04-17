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
import * as users from '../resources/users.js';

import type * as httpModule from '../client/http.js';

// The command module calls createHttpClient + the auth token providers; we
// stub both so no real network / token work happens.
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

describe('users me', () => {
  it('calls users.getCurrentUsersProfile', async () => {
    const mock = vi.mocked(users.getCurrentUsersProfile);
    mock.mockResolvedValue({ id: 'me' } as never);
    const program = buildProgram();
    await program.parseAsync(['node', 'spotify', 'users', 'me'], {
      from: 'node',
    });
    expect(mock).toHaveBeenCalledWith(expect.anything());
    expect(captured.stdout).toContain('me');
  });
});

describe('users top', () => {
  it('calls users.getUsersTopItems with type=artists + time_range + paging', async () => {
    const mock = vi.mocked(users.getUsersTopItems);
    mock.mockResolvedValue({ items: [] } as never);
    const program = buildProgram();
    await program.parseAsync(
      [
        'node',
        'spotify',
        '--limit',
        '5',
        '--offset',
        '0',
        'users',
        'top',
        'artists',
        '--time-range',
        'short_term',
      ],
      { from: 'node' },
    );
    expect(mock).toHaveBeenCalledWith(expect.anything(), {
      type: 'artists',
      time_range: 'short_term',
      limit: 5,
      offset: 0,
    });
  });

  it('accepts type=tracks', async () => {
    const mock = vi.mocked(users.getUsersTopItems);
    mock.mockResolvedValue({ items: [] } as never);
    const program = buildProgram();
    await program.parseAsync(
      ['node', 'spotify', 'users', 'top', 'tracks'],
      { from: 'node' },
    );
    expect(mock).toHaveBeenCalledWith(expect.anything(), {
      type: 'tracks',
    });
  });
});

describe('users get', () => {
  it('calls users.getUsersProfile with user_id', async () => {
    const mock = vi.mocked(users.getUsersProfile);
    mock.mockResolvedValue({ id: 'user1' } as never);
    const program = buildProgram();
    await program.parseAsync(
      ['node', 'spotify', 'users', 'get', 'user1'],
      { from: 'node' },
    );
    expect(mock).toHaveBeenCalledWith(expect.anything(), {
      user_id: 'user1',
    });
  });
});

describe('users follow-playlist', () => {
  it('calls users.followPlaylist with playlist_id (no public flag)', async () => {
    const mock = vi.mocked(users.followPlaylist);
    mock.mockResolvedValue(undefined);
    const program = buildProgram();
    await program.parseAsync(
      ['node', 'spotify', 'users', 'follow-playlist', 'pl1'],
      { from: 'node' },
    );
    expect(mock).toHaveBeenCalledWith(expect.anything(), {
      playlist_id: 'pl1',
    });
    expect(captured.stdout).toContain('ok');
  });

  it('parses --public false', async () => {
    const mock = vi.mocked(users.followPlaylist);
    mock.mockResolvedValue(undefined);
    const program = buildProgram();
    await program.parseAsync(
      [
        'node',
        'spotify',
        'users',
        'follow-playlist',
        'pl2',
        '--public',
        'false',
      ],
      { from: 'node' },
    );
    expect(mock).toHaveBeenCalledWith(expect.anything(), {
      playlist_id: 'pl2',
      public: false,
    });
  });
});

describe('users unfollow-playlist', () => {
  it('calls users.unfollowPlaylist with playlist_id', async () => {
    const mock = vi.mocked(users.unfollowPlaylist);
    mock.mockResolvedValue(undefined);
    const program = buildProgram();
    await program.parseAsync(
      ['node', 'spotify', 'users', 'unfollow-playlist', 'pl1'],
      { from: 'node' },
    );
    expect(mock).toHaveBeenCalledWith(expect.anything(), {
      playlist_id: 'pl1',
    });
  });
});

describe('users following', () => {
  it('calls users.getFollowedArtists with type=artist + cursor + limit', async () => {
    const mock = vi.mocked(users.getFollowedArtists);
    mock.mockResolvedValue({ artists: { items: [] } } as never);
    const program = buildProgram();
    await program.parseAsync(
      [
        'node',
        'spotify',
        '--limit',
        '20',
        'users',
        'following',
        '--after',
        'lastId',
      ],
      { from: 'node' },
    );
    expect(mock).toHaveBeenCalledWith(expect.anything(), {
      type: 'artist',
      after: 'lastId',
      limit: 20,
    });
  });
});

describe('users follow', () => {
  it('calls users.followArtistsOrUsers with type + ids', async () => {
    const mock = vi.mocked(users.followArtistsOrUsers);
    mock.mockResolvedValue(undefined);
    const program = buildProgram();
    await program.parseAsync(
      [
        'node',
        'spotify',
        'users',
        'follow',
        '--type',
        'artist',
        '--ids',
        'a1,a2',
      ],
      { from: 'node' },
    );
    expect(mock).toHaveBeenCalledWith(expect.anything(), {
      type: 'artist',
      ids: ['a1', 'a2'],
    });
    expect(captured.stdout).toContain('ok');
  });
});

describe('users unfollow', () => {
  it('calls users.unfollowArtistsOrUsers with type=user + ids', async () => {
    const mock = vi.mocked(users.unfollowArtistsOrUsers);
    mock.mockResolvedValue(undefined);
    const program = buildProgram();
    await program.parseAsync(
      [
        'node',
        'spotify',
        'users',
        'unfollow',
        '--type',
        'user',
        '--ids',
        'u1,u2',
      ],
      { from: 'node' },
    );
    expect(mock).toHaveBeenCalledWith(expect.anything(), {
      type: 'user',
      ids: ['u1', 'u2'],
    });
  });
});

describe('users following-contains', () => {
  it('calls users.checkIfCurrentUserFollows and prints booleans', async () => {
    const mock = vi.mocked(users.checkIfCurrentUserFollows);
    mock.mockResolvedValue([true, false]);
    const program = buildProgram();
    await program.parseAsync(
      [
        'node',
        'spotify',
        'users',
        'following-contains',
        '--type',
        'artist',
        '--ids',
        'a1,a2',
      ],
      { from: 'node' },
    );
    expect(mock).toHaveBeenCalledWith(expect.anything(), {
      type: 'artist',
      ids: ['a1', 'a2'],
    });
    expect(captured.stdout).toContain('true');
  });
});
