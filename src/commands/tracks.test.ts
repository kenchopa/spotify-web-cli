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

import { registerTracksCommands } from './tracks.js';
import * as tracks from '../resources/tracks.js';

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

vi.mock('../resources/tracks.js', () => ({
  getTrack: vi.fn(),
  getSeveralTracks: vi.fn(),
  getUsersSavedTracks: vi.fn(),
  saveTracksForCurrentUser: vi.fn(),
  removeUsersSavedTracks: vi.fn(),
  checkUsersSavedTracks: vi.fn(),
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
  registerTracksCommands(program);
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

describe('tracks get', () => {
  it('calls tracks.getTrack with id + market', async () => {
    const mock = vi.mocked(tracks.getTrack);
    mock.mockResolvedValue({ id: 't1', name: 'Song' } as never);
    const program = buildProgram();
    await program.parseAsync(
      ['node', 'spotify', '--market', 'US', 'tracks', 'get', 't1'],
      { from: 'node' },
    );
    expect(mock).toHaveBeenCalledWith(expect.anything(), {
      id: 't1',
      market: 'US',
    });
    expect(captured.stdout).toContain('t1');
  });
});

describe('tracks get-several', () => {
  it('splits comma-separated ids', async () => {
    const mock = vi.mocked(tracks.getSeveralTracks);
    mock.mockResolvedValue({ tracks: [] });
    const program = buildProgram();
    await program.parseAsync(
      ['node', 'spotify', 'tracks', 'get-several', '--ids', 'a,b,c'],
      { from: 'node' },
    );
    expect(mock).toHaveBeenCalledWith(expect.anything(), {
      ids: ['a', 'b', 'c'],
    });
  });
});

describe('tracks saved', () => {
  it('parses limit/offset/market from globals', async () => {
    const mock = vi.mocked(tracks.getUsersSavedTracks);
    mock.mockResolvedValue({ items: [] } as never);
    const program = buildProgram();
    await program.parseAsync(
      [
        'node',
        'spotify',
        '--market',
        'BE',
        '--limit',
        '10',
        '--offset',
        '5',
        'tracks',
        'saved',
      ],
      { from: 'node' },
    );
    expect(mock).toHaveBeenCalledWith(expect.anything(), {
      market: 'BE',
      limit: 10,
      offset: 5,
    });
  });
});

describe('tracks save', () => {
  it('sends ids and prints ok', async () => {
    const mock = vi.mocked(tracks.saveTracksForCurrentUser);
    mock.mockResolvedValue(undefined);
    const program = buildProgram();
    await program.parseAsync(
      ['node', 'spotify', 'tracks', 'save', '--ids', 't1,t2'],
      { from: 'node' },
    );
    expect(mock).toHaveBeenCalledWith(expect.anything(), {
      ids: ['t1', 't2'],
    });
    expect(captured.stdout).toContain('ok');
  });
});

describe('tracks unsave', () => {
  it('sends ids to removeUsersSavedTracks', async () => {
    const mock = vi.mocked(tracks.removeUsersSavedTracks);
    mock.mockResolvedValue(undefined);
    const program = buildProgram();
    await program.parseAsync(
      ['node', 'spotify', 'tracks', 'unsave', '--ids', 't1,t2'],
      { from: 'node' },
    );
    expect(mock).toHaveBeenCalledWith(expect.anything(), {
      ids: ['t1', 't2'],
    });
  });
});

describe('tracks saved-contains', () => {
  it('sends ids to checkUsersSavedTracks and prints booleans', async () => {
    const mock = vi.mocked(tracks.checkUsersSavedTracks);
    mock.mockResolvedValue([true, false]);
    const program = buildProgram();
    await program.parseAsync(
      ['node', 'spotify', 'tracks', 'saved-contains', '--ids', 't1,t2'],
      { from: 'node' },
    );
    expect(mock).toHaveBeenCalledWith(expect.anything(), {
      ids: ['t1', 't2'],
    });
    expect(captured.stdout).toContain('true');
  });
});
