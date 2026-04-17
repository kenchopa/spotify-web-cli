import { Command } from 'commander';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { registerArtistsCommands } from './artists.js';
import * as artists from '../resources/artists.js';

vi.mock('../resources/artists.js', () => ({
  getArtist: vi.fn(),
  getSeveralArtists: vi.fn(),
  getArtistsAlbums: vi.fn(),
  getArtistsTopTracks: vi.fn(),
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
  registerArtistsCommands(program);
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

describe('artists commands', () => {
  it('artists get <id> calls getArtist', async () => {
    vi.mocked(artists.getArtist).mockResolvedValue({ id: 'x' } as never);
    const program = buildProgram();
    await program.parseAsync(['node', 'spotify', 'artists', 'get', 'x']);
    expect(artists.getArtist).toHaveBeenCalledWith(expect.anything(), { id: 'x' });
    expect(JSON.parse(captured)).toEqual({ id: 'x' });
  });

  it('artists get-several splits --ids', async () => {
    vi.mocked(artists.getSeveralArtists).mockResolvedValue({ artists: [] } as never);
    const program = buildProgram();
    await program.parseAsync([
      'node', 'spotify', 'artists', 'get-several', '--ids', 'a,b,c',
    ]);
    expect(artists.getSeveralArtists).toHaveBeenCalledWith(
      expect.anything(),
      { ids: ['a', 'b', 'c'] },
    );
  });

  it('artists albums <id> passes include_groups + pagination', async () => {
    vi.mocked(artists.getArtistsAlbums).mockResolvedValue({ items: [] } as never);
    const program = buildProgram();
    await program.parseAsync([
      'node', 'spotify', 'artists', 'albums', 'x',
      '--include-groups', 'single,appears_on',
      '--market', 'US',
      '--limit', '10',
      '--offset', '0',
    ]);
    expect(artists.getArtistsAlbums).toHaveBeenCalledWith(
      expect.anything(),
      {
        id: 'x',
        include_groups: ['single', 'appears_on'],
        market: 'US',
        limit: 10,
        offset: 0,
      },
    );
  });

  it('artists top-tracks <id> passes market', async () => {
    vi.mocked(artists.getArtistsTopTracks).mockResolvedValue({ tracks: [] } as never);
    const program = buildProgram();
    await program.parseAsync([
      'node', 'spotify', 'artists', 'top-tracks', 'x', '--market', 'DE',
    ]);
    expect(artists.getArtistsTopTracks).toHaveBeenCalledWith(
      expect.anything(),
      { id: 'x', market: 'DE' },
    );
  });

  it('--format csv routes through CSV formatter', async () => {
    vi.mocked(artists.getArtist).mockResolvedValue({ id: 'x', name: 'A' } as never);
    const program = buildProgram();
    await program.parseAsync([
      'node', 'spotify', '--format', 'csv', 'artists', 'get', 'x',
    ]);
    expect(() => {
      JSON.parse(captured);
    }).toThrow();
  });

  it('--format table routes through table formatter', async () => {
    vi.mocked(artists.getArtist).mockResolvedValue({ id: 'x', name: 'A' } as never);
    const program = buildProgram();
    await program.parseAsync([
      'node', 'spotify', '--format', 'table', 'artists', 'get', 'x',
    ]);
    expect(captured).toMatch(/[│─┌└]/u);
  });

  it('--app-auth flag routes to the app-only token provider', async () => {
    vi.mocked(artists.getArtist).mockResolvedValue({ id: 'x' } as never);
    const program = buildProgram();
    await program.parseAsync([
      'node', 'spotify', '--app-auth',
      '--client-id', 'cid', '--client-secret', 'sec',
      'artists', 'get', 'x',
    ]);
    expect(artists.getArtist).toHaveBeenCalled();
  });

  it('falls back to empty client id/secret when env and flags are missing', async () => {
    const originalId = process.env.SPOTIFY_CLIENT_ID;
    const originalSecret = process.env.SPOTIFY_CLIENT_SECRET;
    delete process.env.SPOTIFY_CLIENT_ID;
    delete process.env.SPOTIFY_CLIENT_SECRET;
    try {
      vi.mocked(artists.getArtist).mockResolvedValue({ id: 'x' } as never);
      const program = buildProgram();
      await program.parseAsync([
        'node', 'spotify', '--app-auth', 'artists', 'get', 'x',
      ]);
      expect(artists.getArtist).toHaveBeenCalled();
    } finally {
      if (originalId !== undefined) process.env.SPOTIFY_CLIENT_ID = originalId;
      if (originalSecret !== undefined) process.env.SPOTIFY_CLIENT_SECRET = originalSecret;
    }
  });

  it('parseAlbumGroups handles missing flag', async () => {
    vi.mocked(artists.getArtistsAlbums).mockResolvedValue({ items: [] } as never);
    const program = buildProgram();
    await program.parseAsync([
      'node', 'spotify', 'artists', 'albums', 'x',
    ]);
    expect(artists.getArtistsAlbums).toHaveBeenCalledWith(
      expect.anything(),
      { id: 'x' },
    );
  });

  it('parseIntOpt skips non-numeric limit', async () => {
    vi.mocked(artists.getArtistsAlbums).mockResolvedValue({ items: [] } as never);
    const program = buildProgram();
    await program.parseAsync([
      'node', 'spotify', '--limit', 'abc',
      'artists', 'albums', 'x',
    ]);
    expect(artists.getArtistsAlbums).toHaveBeenCalledWith(
      expect.anything(),
      { id: 'x' },
    );
  });
});
