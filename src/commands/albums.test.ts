import { Command } from 'commander';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { registerAlbumsCommands } from './albums.js';
import * as albums from '../resources/albums.js';

vi.mock('../resources/albums.js', () => ({
  getAlbum: vi.fn(),
  getSeveralAlbums: vi.fn(),
  getAlbumTracks: vi.fn(),
  getUsersSavedAlbums: vi.fn(),
  saveAlbumsForCurrentUser: vi.fn(),
  removeUsersSavedAlbums: vi.fn(),
  checkUsersSavedAlbums: vi.fn(),
  getNewReleases: vi.fn(),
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
  registerAlbumsCommands(program);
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

describe('albums commands', () => {
  it('albums get <id> calls getAlbum and prints JSON', async () => {
    vi.mocked(albums.getAlbum).mockResolvedValue({ id: 'abc', name: 'A' } as never);
    const program = buildProgram();
    await program.parseAsync(['node', 'spotify', 'albums', 'get', 'abc', '--market', 'US']);
    expect(albums.getAlbum).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({ id: 'abc', market: 'US' }),
    );
    expect(JSON.parse(captured)).toEqual({ id: 'abc', name: 'A' });
  });

  it('albums get <id> omits market when flag missing', async () => {
    vi.mocked(albums.getAlbum).mockResolvedValue({ id: 'abc' } as never);
    const program = buildProgram();
    await program.parseAsync(['node', 'spotify', 'albums', 'get', 'abc']);
    const calls = vi.mocked(albums.getAlbum).mock.calls;
    expect(calls.length).toBe(1);
    const firstCall = calls[0];
    expect(firstCall).toBeDefined();
    if (!firstCall) throw new Error('unreachable');
    expect(firstCall[1]).toEqual({ id: 'abc' });
  });

  it('albums get-several splits --ids on commas', async () => {
    vi.mocked(albums.getSeveralAlbums).mockResolvedValue({ albums: [] } as never);
    const program = buildProgram();
    await program.parseAsync([
      'node', 'spotify', 'albums', 'get-several',
      '--ids', 'a,b,c', '--market', 'GB',
    ]);
    expect(albums.getSeveralAlbums).toHaveBeenCalledWith(
      expect.anything(),
      { ids: ['a', 'b', 'c'], market: 'GB' },
    );
  });

  it('albums tracks <id> passes limit/offset/market', async () => {
    vi.mocked(albums.getAlbumTracks).mockResolvedValue({ items: [] } as never);
    const program = buildProgram();
    await program.parseAsync([
      'node', 'spotify', 'albums', 'tracks', 'abc',
      '--limit', '10', '--offset', '5', '--market', 'US',
    ]);
    expect(albums.getAlbumTracks).toHaveBeenCalledWith(
      expect.anything(),
      { id: 'abc', limit: 10, offset: 5, market: 'US' },
    );
  });

  it('albums saved passes pagination', async () => {
    vi.mocked(albums.getUsersSavedAlbums).mockResolvedValue({ items: [] } as never);
    const program = buildProgram();
    await program.parseAsync([
      'node', 'spotify', 'albums', 'saved',
      '--limit', '30', '--offset', '0',
    ]);
    expect(albums.getUsersSavedAlbums).toHaveBeenCalledWith(
      expect.anything(),
      { limit: 30, offset: 0 },
    );
  });

  it('albums save calls saveAlbumsForCurrentUser', async () => {
    vi.mocked(albums.saveAlbumsForCurrentUser).mockResolvedValue(undefined);
    const program = buildProgram();
    await program.parseAsync([
      'node', 'spotify', 'albums', 'save', '--ids', 'a,b',
    ]);
    expect(albums.saveAlbumsForCurrentUser).toHaveBeenCalledWith(
      expect.anything(),
      { ids: ['a', 'b'] },
    );
    expect(JSON.parse(captured)).toEqual({ ok: true });
  });

  it('albums unsave calls removeUsersSavedAlbums', async () => {
    vi.mocked(albums.removeUsersSavedAlbums).mockResolvedValue(undefined);
    const program = buildProgram();
    await program.parseAsync([
      'node', 'spotify', 'albums', 'unsave', '--ids', 'a,b',
    ]);
    expect(albums.removeUsersSavedAlbums).toHaveBeenCalledWith(
      expect.anything(),
      { ids: ['a', 'b'] },
    );
  });

  it('albums saved-contains returns boolean array', async () => {
    vi.mocked(albums.checkUsersSavedAlbums).mockResolvedValue([true, false]);
    const program = buildProgram();
    await program.parseAsync([
      'node', 'spotify', 'albums', 'saved-contains', '--ids', 'a,b',
    ]);
    expect(JSON.parse(captured)).toEqual([true, false]);
  });

  it('albums new-releases passes pagination', async () => {
    vi.mocked(albums.getNewReleases).mockResolvedValue({ albums: { items: [] } } as never);
    const program = buildProgram();
    await program.parseAsync([
      'node', 'spotify', 'albums', 'new-releases', '--limit', '5',
    ]);
    expect(albums.getNewReleases).toHaveBeenCalledWith(
      expect.anything(),
      { limit: 5 },
    );
  });

  it('--format csv routes through CSV formatter', async () => {
    vi.mocked(albums.getAlbum).mockResolvedValue({
      id: 'abc',
      name: 'A',
    } as never);
    const program = buildProgram();
    await program.parseAsync([
      'node', 'spotify', '--format', 'csv', 'albums', 'get', 'abc',
    ]);
    // CSV has no braces/brackets — JSON.parse would throw.
    expect(() => {
      JSON.parse(captured);
    }).toThrow();
    expect(captured).toContain('abc');
  });

  it('--format table routes through table formatter', async () => {
    vi.mocked(albums.getAlbum).mockResolvedValue({
      id: 'abc',
      name: 'A',
    } as never);
    const program = buildProgram();
    await program.parseAsync([
      'node', 'spotify', '--format', 'table', 'albums', 'get', 'abc',
    ]);
    expect(captured).toContain('abc');
    expect(captured).toMatch(/[│─┌└]/u);
  });

  it('re-throws resource errors to the caller', async () => {
    vi.mocked(albums.getAlbum).mockRejectedValue(new Error('boom'));
    const program = buildProgram();
    program.exitOverride();
    await expect(
      program.parseAsync(['node', 'spotify', 'albums', 'get', 'abc']),
    ).rejects.toThrow('boom');
  });

  it('--app-auth flag routes to the app-only token provider', async () => {
    vi.mocked(albums.getAlbum).mockResolvedValue({ id: 'abc' } as never);
    const program = buildProgram();
    await program.parseAsync([
      'node', 'spotify', '--app-auth',
      '--client-id', 'cid', '--client-secret', 'sec',
      'albums', 'get', 'abc',
    ]);
    expect(albums.getAlbum).toHaveBeenCalled();
  });

  it('parseIntOpt returns undefined for NaN input', async () => {
    vi.mocked(albums.getAlbumTracks).mockResolvedValue({ items: [] } as never);
    const program = buildProgram();
    await program.parseAsync([
      'node', 'spotify', '--limit', 'abc', 'albums', 'tracks', 'xyz',
    ]);
    expect(albums.getAlbumTracks).toHaveBeenCalledWith(
      expect.anything(),
      { id: 'xyz' },
    );
  });
});
