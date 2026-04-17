import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { Command } from 'commander';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { registerPlaylistsCommands } from './playlists.js';
import * as playlists from '../resources/playlists.js';

vi.mock('../resources/playlists.js', () => ({
  getPlaylist: vi.fn(),
  changePlaylistDetails: vi.fn(),
  getPlaylistItems: vi.fn(),
  updatePlaylistItems: vi.fn(),
  addItemsToPlaylist: vi.fn(),
  removePlaylistItems: vi.fn(),
  getCurrentUsersPlaylists: vi.fn(),
  getUsersPlaylists: vi.fn(),
  createPlaylist: vi.fn(),
  getPlaylistCoverImage: vi.fn(),
  addCustomPlaylistCoverImage: vi.fn(),
  uploadPlaylistCoverImage: vi.fn(),
}));

vi.mock('../auth/index.js', () => ({
  createUserTokenProvider: vi.fn(() => ({
    getAccessToken: vi.fn().mockResolvedValue('tok'),
    refresh: vi.fn().mockResolvedValue('tok'),
  })),
  createAppTokenProvider: vi.fn(() => ({
    getAccessToken: vi.fn().mockResolvedValue('tok'),
    refresh: vi.fn().mockResolvedValue('tok'),
  })),
}));

function buildProgram(): Command {
  const program = new Command();
  program
    .option('--format <fmt>', 'Output format (json|table|csv)', 'json')
    .option('--market <code>')
    .option('--limit <n>')
    .option('--offset <n>')
    .option('--app-auth')
    .option('--client-id <id>')
    .option('--client-secret <secret>');
  registerPlaylistsCommands(program);
  return program;
}

let captured = '';
let originalWrite: typeof process.stdout.write;

beforeEach(() => {
  captured = '';
  originalWrite = process.stdout.write.bind(process.stdout);
  process.stdout.write = ((chunk: string | Uint8Array): boolean => {
    captured +=
      typeof chunk === 'string' ? chunk : Buffer.from(chunk).toString('utf8');
    return true;
  }) as typeof process.stdout.write;
});

afterEach(() => {
  process.stdout.write = originalWrite;
  vi.clearAllMocks();
});

describe('playlists commands', () => {
  it('playlists get <id> passes fields and additional-types', async () => {
    vi.mocked(playlists.getPlaylist).mockResolvedValue({ id: 'p1' } as never);
    const program = buildProgram();
    await program.parseAsync([
      'node', 'spotify', 'playlists', 'get', 'p1',
      '--market', 'US',
      '--fields', 'name,owner',
      '--additional-types', 'track,episode',
    ]);
    expect(playlists.getPlaylist).toHaveBeenCalledWith(
      expect.anything(),
      {
        playlist_id: 'p1',
        market: 'US',
        fields: 'name,owner',
        additional_types: ['track', 'episode'],
      },
    );
    expect(JSON.parse(captured)).toEqual({ id: 'p1' });
  });

  it('playlists get <id> omits optional fields when not provided', async () => {
    vi.mocked(playlists.getPlaylist).mockResolvedValue({ id: 'p1' } as never);
    const program = buildProgram();
    await program.parseAsync(['node', 'spotify', 'playlists', 'get', 'p1']);
    const calls = vi.mocked(playlists.getPlaylist).mock.calls;
    expect(calls.length).toBe(1);
    const firstCall = calls[0];
    if (!firstCall) throw new Error('unreachable');
    expect(firstCall[1]).toEqual({ playlist_id: 'p1' });
  });

  it('playlists update <id> parses boolean flags', async () => {
    vi.mocked(playlists.changePlaylistDetails).mockResolvedValue(undefined);
    const program = buildProgram();
    await program.parseAsync([
      'node', 'spotify', 'playlists', 'update', 'p1',
      '--name', 'New',
      '--public', 'false',
      '--collaborative', 'true',
      '--description', 'desc',
    ]);
    expect(playlists.changePlaylistDetails).toHaveBeenCalledWith(
      expect.anything(),
      {
        playlist_id: 'p1',
        name: 'New',
        public: false,
        collaborative: true,
        description: 'desc',
      },
    );
    expect(JSON.parse(captured)).toEqual({ ok: true });
  });

  it('playlists items <id> forwards pagination and filters', async () => {
    vi.mocked(playlists.getPlaylistItems).mockResolvedValue({ items: [] } as never);
    const program = buildProgram();
    await program.parseAsync([
      'node', 'spotify', 'playlists', 'items', 'p1',
      '--market', 'US',
      '--fields', 'items(track(name))',
      '--limit', '10',
      '--offset', '5',
      '--additional-types', 'track',
    ]);
    expect(playlists.getPlaylistItems).toHaveBeenCalledWith(
      expect.anything(),
      {
        playlist_id: 'p1',
        market: 'US',
        fields: 'items(track(name))',
        limit: 10,
        offset: 5,
        additional_types: ['track'],
      },
    );
  });

  it('playlists replace-items with --uris sends replace body', async () => {
    vi.mocked(playlists.updatePlaylistItems).mockResolvedValue({
      snapshot_id: 's',
    });
    const program = buildProgram();
    await program.parseAsync([
      'node', 'spotify', 'playlists', 'replace-items', 'p1',
      '--uris', 'spotify:track:a,spotify:track:b',
    ]);
    expect(playlists.updatePlaylistItems).toHaveBeenCalledWith(
      expect.anything(),
      {
        playlist_id: 'p1',
        uris: ['spotify:track:a', 'spotify:track:b'],
      },
    );
  });

  it('playlists replace-items reorder mode requires range-start/insert-before', async () => {
    vi.mocked(playlists.updatePlaylistItems).mockResolvedValue({
      snapshot_id: 's',
    });
    const program = buildProgram();
    await program.parseAsync([
      'node', 'spotify', 'playlists', 'replace-items', 'p1',
      '--range-start', '1',
      '--insert-before', '3',
      '--range-length', '2',
      '--snapshot-id', 'snap',
    ]);
    expect(playlists.updatePlaylistItems).toHaveBeenCalledWith(
      expect.anything(),
      {
        playlist_id: 'p1',
        range_start: 1,
        insert_before: 3,
        range_length: 2,
        snapshot_id: 'snap',
      },
    );
  });

  it('playlists replace-items throws when neither mode is provided', async () => {
    const program = buildProgram();
    program.exitOverride();
    await expect(
      program.parseAsync([
        'node', 'spotify', 'playlists', 'replace-items', 'p1',
      ]),
    ).rejects.toThrow(/replace-items requires/u);
  });

  it('playlists add-items passes uris and position', async () => {
    vi.mocked(playlists.addItemsToPlaylist).mockResolvedValue({
      snapshot_id: 'x',
    });
    const program = buildProgram();
    await program.parseAsync([
      'node', 'spotify', 'playlists', 'add-items', 'p1',
      '--uris', 'spotify:track:a',
      '--position', '0',
    ]);
    expect(playlists.addItemsToPlaylist).toHaveBeenCalledWith(
      expect.anything(),
      {
        playlist_id: 'p1',
        uris: ['spotify:track:a'],
        position: 0,
      },
    );
  });

  it('playlists remove-items maps uris to {uri} tuples', async () => {
    vi.mocked(playlists.removePlaylistItems).mockResolvedValue({
      snapshot_id: 'x',
    });
    const program = buildProgram();
    await program.parseAsync([
      'node', 'spotify', 'playlists', 'remove-items', 'p1',
      '--uris', 'spotify:track:a,spotify:track:b',
      '--snapshot-id', 'snap',
    ]);
    expect(playlists.removePlaylistItems).toHaveBeenCalledWith(
      expect.anything(),
      {
        playlist_id: 'p1',
        tracks: [{ uri: 'spotify:track:a' }, { uri: 'spotify:track:b' }],
        snapshot_id: 'snap',
      },
    );
  });

  it('playlists mine forwards pagination globals', async () => {
    vi.mocked(playlists.getCurrentUsersPlaylists).mockResolvedValue({
      items: [],
    } as never);
    const program = buildProgram();
    await program.parseAsync([
      'node', 'spotify', 'playlists', 'mine',
      '--limit', '10', '--offset', '5',
    ]);
    expect(playlists.getCurrentUsersPlaylists).toHaveBeenCalledWith(
      expect.anything(),
      { limit: 10, offset: 5 },
    );
  });

  it('playlists by-user <user_id> forwards pagination', async () => {
    vi.mocked(playlists.getUsersPlaylists).mockResolvedValue({
      items: [],
    } as never);
    const program = buildProgram();
    await program.parseAsync([
      'node', 'spotify', 'playlists', 'by-user', 'alice',
      '--limit', '5',
    ]);
    expect(playlists.getUsersPlaylists).toHaveBeenCalledWith(
      expect.anything(),
      { user_id: 'alice', limit: 5 },
    );
  });

  it('playlists create posts canonical /users/{user_id}/playlists body', async () => {
    vi.mocked(playlists.createPlaylist).mockResolvedValue({
      id: 'new',
    } as never);
    const program = buildProgram();
    await program.parseAsync([
      'node', 'spotify', 'playlists', 'create', 'alice',
      '--name', 'Title',
      '--public', 'false',
      '--description', 'd',
    ]);
    expect(playlists.createPlaylist).toHaveBeenCalledWith(
      expect.anything(),
      {
        user_id: 'alice',
        name: 'Title',
        public: false,
        description: 'd',
      },
    );
  });

  it('playlists cover <id> returns the image list', async () => {
    vi.mocked(playlists.getPlaylistCoverImage).mockResolvedValue([
      { url: 'https://img/', height: null, width: null },
    ]);
    const program = buildProgram();
    await program.parseAsync([
      'node', 'spotify', 'playlists', 'cover', 'p1',
    ]);
    expect(playlists.getPlaylistCoverImage).toHaveBeenCalledWith(
      expect.anything(),
      { playlist_id: 'p1' },
    );
    expect(JSON.parse(captured)).toEqual([
      { url: 'https://img/', height: null, width: null },
    ]);
  });

  it('playlists upload-cover reads file, base64-encodes, and calls uploadPlaylistCoverImage', async () => {
    vi.mocked(playlists.uploadPlaylistCoverImage).mockResolvedValue(undefined);
    const tmpDir = mkdtempSync(join(tmpdir(), 'cover-'));
    const filePath = join(tmpDir, 'cover.jpg');
    const raw = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10]);
    writeFileSync(filePath, raw);
    const expectedB64 = raw.toString('base64');
    const program = buildProgram();
    await program.parseAsync([
      'node', 'spotify', 'playlists', 'upload-cover', 'p1', filePath,
    ]);
    expect(playlists.uploadPlaylistCoverImage).toHaveBeenCalledWith(
      expect.anything(),
      { playlistId: 'p1', jpegBase64: expectedB64 },
    );
    expect(JSON.parse(captured)).toEqual({ ok: true });
  });

  it('re-throws resource errors', async () => {
    vi.mocked(playlists.getPlaylist).mockRejectedValue(new Error('boom'));
    const program = buildProgram();
    program.exitOverride();
    await expect(
      program.parseAsync(['node', 'spotify', 'playlists', 'get', 'p1']),
    ).rejects.toThrow('boom');
  });
});
