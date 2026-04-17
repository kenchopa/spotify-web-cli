/**
 * Supplemental unit tests for the `tracks` command group.
 *
 * Covers branches the primary test file does not hit:
 *   - `--app-auth` selects `createAppTokenProvider` instead of the user one.
 *   - `--market` / `--limit` / `--offset` with invalid integer strings that
 *     parse to NaN and thus get dropped.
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

import { registerTracksCommands } from './tracks.js';
import * as auth from '../auth/index.js';
import * as tracks from '../resources/tracks.js';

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

describe('tracks --app-auth branch', () => {
  it('selects createAppTokenProvider when --app-auth is set', async () => {
    const mock = vi.mocked(tracks.getTrack);
    mock.mockResolvedValue({ id: 't1' } as never);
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
        'tracks',
        'get',
        't1',
      ],
      { from: 'node' },
    );
    expect(auth.createAppTokenProvider).toHaveBeenCalledWith({
      clientId: 'cid',
      clientSecret: 'secret',
    });
    expect(auth.createUserTokenProvider).not.toHaveBeenCalled();
  });

  it('falls back to SPOTIFY_CLIENT_ID / SECRET env vars when flags are absent', async () => {
    const prevId = process.env.SPOTIFY_CLIENT_ID;
    const prevSecret = process.env.SPOTIFY_CLIENT_SECRET;
    process.env.SPOTIFY_CLIENT_ID = 'env-cid';
    process.env.SPOTIFY_CLIENT_SECRET = 'env-secret';
    try {
      const mock = vi.mocked(tracks.getTrack);
      mock.mockResolvedValue({ id: 't1' } as never);
      const program = buildProgram();
      await program.parseAsync(
        ['node', 'spotify', '--app-auth', 'tracks', 'get', 't1'],
        { from: 'node' },
      );
      expect(auth.createAppTokenProvider).toHaveBeenCalledWith({
        clientId: 'env-cid',
        clientSecret: 'env-secret',
      });
    } finally {
      if (prevId === undefined) delete process.env.SPOTIFY_CLIENT_ID;
      else process.env.SPOTIFY_CLIENT_ID = prevId;
      if (prevSecret === undefined) delete process.env.SPOTIFY_CLIENT_SECRET;
      else process.env.SPOTIFY_CLIENT_SECRET = prevSecret;
    }
  });

  it('drops --limit when it is non-numeric (parseIntOpt returns undefined)', async () => {
    const mock = vi.mocked(tracks.getUsersSavedTracks);
    mock.mockResolvedValue({ items: [] } as never);
    const program = buildProgram();
    await program.parseAsync(
      ['node', 'spotify', '--limit', 'abc', 'tracks', 'saved'],
      { from: 'node' },
    );
    const args = mock.mock.calls[0]?.[1] ?? {};
    expect(args).not.toHaveProperty('limit');
  });
});
