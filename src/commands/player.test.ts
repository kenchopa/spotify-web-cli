import { Command } from 'commander';
import { afterEach, beforeEach, describe, expect, it, vi, type MockInstance } from 'vitest';

import { registerPlayerCommands } from './player.js';
import * as player from '../resources/player.js';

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

vi.mock('../resources/player.js', () => ({
  getPlaybackState: vi.fn(),
  transferPlayback: vi.fn(),
  getAvailableDevices: vi.fn(),
  getCurrentlyPlayingTrack: vi.fn(),
  startResumePlayback: vi.fn(),
  pausePlayback: vi.fn(),
  skipToNext: vi.fn(),
  skipToPrevious: vi.fn(),
  seekToPosition: vi.fn(),
  setRepeatMode: vi.fn(),
  setPlaybackVolume: vi.fn(),
  togglePlaybackShuffle: vi.fn(),
  getRecentlyPlayedTracks: vi.fn(),
  getUsersQueue: vi.fn(),
  addItemToPlaybackQueue: vi.fn(),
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
  registerPlayerCommands(program);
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

describe('player state', () => {
  it('calls getPlaybackState with market and additional_types', async () => {
    const mock = vi.mocked(player.getPlaybackState);
    mock.mockResolvedValue({ is_playing: true } as never);
    const program = buildProgram();
    await program.parseAsync(
      [
        'node',
        'spotify',
        '--market',
        'US',
        'player',
        'state',
        '--additional-types',
        'track,episode',
      ],
      { from: 'node' },
    );
    expect(mock).toHaveBeenCalledWith(expect.anything(), {
      market: 'US',
      additional_types: ['track', 'episode'],
    });
  });

  it('works with no flags', async () => {
    const mock = vi.mocked(player.getPlaybackState);
    mock.mockResolvedValue(null);
    const program = buildProgram();
    await program.parseAsync(['node', 'spotify', 'player', 'state'], {
      from: 'node',
    });
    expect(mock).toHaveBeenCalledWith(expect.anything(), {});
  });

  it('rejects invalid additional-types', async () => {
    const mock = vi.mocked(player.getPlaybackState);
    mock.mockResolvedValue(null);
    const program = buildProgram();
    await expect(
      program.parseAsync(
        [
          'node',
          'spotify',
          'player',
          'state',
          '--additional-types',
          'bogus',
        ],
        { from: 'node' },
      ),
    ).rejects.toThrow(/additional_types/);
  });
});

describe('player transfer', () => {
  it('sends device_ids only (no play flag)', async () => {
    const mock = vi.mocked(player.transferPlayback);
    mock.mockResolvedValue(undefined);
    const program = buildProgram();
    await program.parseAsync(
      ['node', 'spotify', 'player', 'transfer', '--device-id', 'dev-1'],
      { from: 'node' },
    );
    expect(mock).toHaveBeenCalledWith(expect.anything(), {
      device_ids: ['dev-1'],
    });
  });

  it('sends play=true when --play passed', async () => {
    const mock = vi.mocked(player.transferPlayback);
    mock.mockResolvedValue(undefined);
    const program = buildProgram();
    await program.parseAsync(
      [
        'node',
        'spotify',
        'player',
        'transfer',
        '--device-id',
        'dev-2',
        '--play',
      ],
      { from: 'node' },
    );
    expect(mock).toHaveBeenCalledWith(expect.anything(), {
      device_ids: ['dev-2'],
      play: true,
    });
  });
});

describe('player devices', () => {
  it('calls getAvailableDevices', async () => {
    const mock = vi.mocked(player.getAvailableDevices);
    mock.mockResolvedValue({ devices: [] });
    const program = buildProgram();
    await program.parseAsync(['node', 'spotify', 'player', 'devices'], {
      from: 'node',
    });
    expect(mock).toHaveBeenCalled();
  });
});

describe('player now-playing', () => {
  it('calls getCurrentlyPlayingTrack with passthrough flags', async () => {
    const mock = vi.mocked(player.getCurrentlyPlayingTrack);
    mock.mockResolvedValue({ is_playing: true } as never);
    const program = buildProgram();
    await program.parseAsync(
      [
        'node',
        'spotify',
        '--market',
        'GB',
        'player',
        'now-playing',
        '--additional-types',
        'track',
      ],
      { from: 'node' },
    );
    expect(mock).toHaveBeenCalledWith(expect.anything(), {
      market: 'GB',
      additional_types: ['track'],
    });
  });
});

describe('player play', () => {
  it('sends a full body (context_uri + offset-position + position-ms)', async () => {
    const mock = vi.mocked(player.startResumePlayback);
    mock.mockResolvedValue(undefined);
    const program = buildProgram();
    await program.parseAsync(
      [
        'node',
        'spotify',
        'player',
        'play',
        '--device-id',
        'd1',
        '--context-uri',
        'spotify:album:abc',
        '--offset-position',
        '5',
        '--position-ms',
        '1000',
      ],
      { from: 'node' },
    );
    expect(mock).toHaveBeenCalledWith(expect.anything(), {
      device_id: 'd1',
      context_uri: 'spotify:album:abc',
      offset: { position: 5 },
      position_ms: 1000,
    });
  });

  it('sends uris when --uris passed', async () => {
    const mock = vi.mocked(player.startResumePlayback);
    mock.mockResolvedValue(undefined);
    const program = buildProgram();
    await program.parseAsync(
      [
        'node',
        'spotify',
        'player',
        'play',
        '--uris',
        'spotify:track:a,spotify:track:b',
      ],
      { from: 'node' },
    );
    expect(mock).toHaveBeenCalledWith(expect.anything(), {
      uris: ['spotify:track:a', 'spotify:track:b'],
    });
  });

  it('offset-uri takes precedence over offset-position', async () => {
    const mock = vi.mocked(player.startResumePlayback);
    mock.mockResolvedValue(undefined);
    const program = buildProgram();
    await program.parseAsync(
      [
        'node',
        'spotify',
        'player',
        'play',
        '--offset-uri',
        'spotify:track:x',
        '--offset-position',
        '3',
      ],
      { from: 'node' },
    );
    expect(mock).toHaveBeenCalledWith(expect.anything(), {
      offset: { uri: 'spotify:track:x' },
    });
  });

  it('works with no flags', async () => {
    const mock = vi.mocked(player.startResumePlayback);
    mock.mockResolvedValue(undefined);
    const program = buildProgram();
    await program.parseAsync(['node', 'spotify', 'player', 'play'], {
      from: 'node',
    });
    expect(mock).toHaveBeenCalledWith(expect.anything(), {});
  });
});

describe('player pause', () => {
  it('sends device_id', async () => {
    const mock = vi.mocked(player.pausePlayback);
    mock.mockResolvedValue(undefined);
    const program = buildProgram();
    await program.parseAsync(
      ['node', 'spotify', 'player', 'pause', '--device-id', 'd1'],
      { from: 'node' },
    );
    expect(mock).toHaveBeenCalledWith(expect.anything(), { device_id: 'd1' });
  });

  it('works without device_id', async () => {
    const mock = vi.mocked(player.pausePlayback);
    mock.mockResolvedValue(undefined);
    const program = buildProgram();
    await program.parseAsync(['node', 'spotify', 'player', 'pause'], {
      from: 'node',
    });
    expect(mock).toHaveBeenCalledWith(expect.anything(), {});
  });
});

describe('player next/previous', () => {
  it('next calls skipToNext', async () => {
    const mock = vi.mocked(player.skipToNext);
    mock.mockResolvedValue(undefined);
    const program = buildProgram();
    await program.parseAsync(
      ['node', 'spotify', 'player', 'next', '--device-id', 'd1'],
      { from: 'node' },
    );
    expect(mock).toHaveBeenCalledWith(expect.anything(), { device_id: 'd1' });
  });

  it('previous calls skipToPrevious', async () => {
    const mock = vi.mocked(player.skipToPrevious);
    mock.mockResolvedValue(undefined);
    const program = buildProgram();
    await program.parseAsync(['node', 'spotify', 'player', 'previous'], {
      from: 'node',
    });
    expect(mock).toHaveBeenCalledWith(expect.anything(), {});
  });
});

describe('player seek', () => {
  it('parses position-ms', async () => {
    const mock = vi.mocked(player.seekToPosition);
    mock.mockResolvedValue(undefined);
    const program = buildProgram();
    await program.parseAsync(
      ['node', 'spotify', 'player', 'seek', '--position-ms', '25000'],
      { from: 'node' },
    );
    expect(mock).toHaveBeenCalledWith(expect.anything(), {
      position_ms: 25000,
    });
  });

  it('throws on non-integer position-ms', async () => {
    const program = buildProgram();
    await expect(
      program.parseAsync(
        ['node', 'spotify', 'player', 'seek', '--position-ms', 'abc'],
        { from: 'node' },
      ),
    ).rejects.toThrow(/--position-ms/);
  });
});

describe('player repeat', () => {
  it('parses --state=context', async () => {
    const mock = vi.mocked(player.setRepeatMode);
    mock.mockResolvedValue(undefined);
    const program = buildProgram();
    await program.parseAsync(
      ['node', 'spotify', 'player', 'repeat', '--state', 'context'],
      { from: 'node' },
    );
    expect(mock).toHaveBeenCalledWith(expect.anything(), { state: 'context' });
  });

  it('rejects invalid state', async () => {
    const program = buildProgram();
    await expect(
      program.parseAsync(
        ['node', 'spotify', 'player', 'repeat', '--state', 'loud'],
        { from: 'node' },
      ),
    ).rejects.toThrow(/--state/);
  });
});

describe('player volume', () => {
  it('parses --volume-percent', async () => {
    const mock = vi.mocked(player.setPlaybackVolume);
    mock.mockResolvedValue(undefined);
    const program = buildProgram();
    await program.parseAsync(
      ['node', 'spotify', 'player', 'volume', '--volume-percent', '50'],
      { from: 'node' },
    );
    expect(mock).toHaveBeenCalledWith(expect.anything(), {
      volume_percent: 50,
    });
  });
});

describe('player shuffle', () => {
  it('parses --state=true', async () => {
    const mock = vi.mocked(player.togglePlaybackShuffle);
    mock.mockResolvedValue(undefined);
    const program = buildProgram();
    await program.parseAsync(
      ['node', 'spotify', 'player', 'shuffle', '--state', 'true'],
      { from: 'node' },
    );
    expect(mock).toHaveBeenCalledWith(expect.anything(), { state: true });
  });

  it('parses --state=false', async () => {
    const mock = vi.mocked(player.togglePlaybackShuffle);
    mock.mockResolvedValue(undefined);
    const program = buildProgram();
    await program.parseAsync(
      ['node', 'spotify', 'player', 'shuffle', '--state', 'false'],
      { from: 'node' },
    );
    expect(mock).toHaveBeenCalledWith(expect.anything(), { state: false });
  });

  it('rejects non-boolean state', async () => {
    const program = buildProgram();
    await expect(
      program.parseAsync(
        ['node', 'spotify', 'player', 'shuffle', '--state', 'maybe'],
        { from: 'node' },
      ),
    ).rejects.toThrow(/--state/);
  });
});

describe('player recently-played', () => {
  it('parses limit/after/before', async () => {
    const mock = vi.mocked(player.getRecentlyPlayedTracks);
    mock.mockResolvedValue({ items: [] } as never);
    const program = buildProgram();
    await program.parseAsync(
      [
        'node',
        'spotify',
        'player',
        'recently-played',
        '--limit',
        '25',
        '--after',
        '1700000000000',
      ],
      { from: 'node' },
    );
    expect(mock).toHaveBeenCalledWith(expect.anything(), {
      limit: 25,
      after: 1700000000000,
    });
  });

  it('falls back to global --limit', async () => {
    const mock = vi.mocked(player.getRecentlyPlayedTracks);
    mock.mockResolvedValue({ items: [] } as never);
    const program = buildProgram();
    await program.parseAsync(
      [
        'node',
        'spotify',
        '--limit',
        '15',
        'player',
        'recently-played',
      ],
      { from: 'node' },
    );
    expect(mock).toHaveBeenCalledWith(expect.anything(), { limit: 15 });
  });
});

describe('player queue', () => {
  it('calls getUsersQueue', async () => {
    const mock = vi.mocked(player.getUsersQueue);
    mock.mockResolvedValue({
      currently_playing: null,
      queue: [],
    } as never);
    const program = buildProgram();
    await program.parseAsync(['node', 'spotify', 'player', 'queue'], {
      from: 'node',
    });
    expect(mock).toHaveBeenCalled();
  });
});

describe('player queue-add', () => {
  it('sends uri and device_id', async () => {
    const mock = vi.mocked(player.addItemToPlaybackQueue);
    mock.mockResolvedValue(undefined);
    const program = buildProgram();
    await program.parseAsync(
      [
        'node',
        'spotify',
        'player',
        'queue-add',
        '--uri',
        'spotify:track:abc',
        '--device-id',
        'd1',
      ],
      { from: 'node' },
    );
    expect(mock).toHaveBeenCalledWith(expect.anything(), {
      uri: 'spotify:track:abc',
      device_id: 'd1',
    });
  });
});
