import { describe, expect, it, vi } from 'vitest';

import * as player from './player.js';
import { type HttpClient } from '../client/http.js';
import { type Market } from '../client/types.js';

function makeClient(): HttpClient & {
  get: ReturnType<typeof vi.fn>;
  post: ReturnType<typeof vi.fn>;
  put: ReturnType<typeof vi.fn>;
  delete: ReturnType<typeof vi.fn>;
  request: ReturnType<typeof vi.fn>;
} {
  return {
    get: vi.fn(),
    post: vi.fn(),
    put: vi.fn(),
    delete: vi.fn(),
    request: vi.fn(),
  };
}

describe('player.getPlaybackState', () => {
  it('GETs /me/player with market + additional_types', async () => {
    const client = makeClient();
    client.get.mockResolvedValue({ is_playing: true });
    const out = await player.getPlaybackState(client, {
      market: 'US' as Market,
      additional_types: ['track', 'episode'],
    });
    expect(client.get).toHaveBeenCalledWith('/me/player', {
      query: { market: 'US', additional_types: ['track', 'episode'] },
    });
    expect(out).toEqual({ is_playing: true });
  });

  it('returns null when HTTP client returns undefined (204)', async () => {
    const client = makeClient();
    client.get.mockResolvedValue(undefined);
    const out = await player.getPlaybackState(client);
    expect(out).toBeNull();
  });
});

describe('player.transferPlayback', () => {
  it('PUTs /me/player with device_ids + play', async () => {
    const client = makeClient();
    client.put.mockResolvedValue(undefined);
    await player.transferPlayback(client, {
      device_ids: ['dev-1'],
      play: true,
    });
    expect(client.put).toHaveBeenCalledWith('/me/player', {
      device_ids: ['dev-1'],
      play: true,
    });
  });

  it('omits play when not supplied', async () => {
    const client = makeClient();
    client.put.mockResolvedValue(undefined);
    await player.transferPlayback(client, { device_ids: ['dev-2'] });
    expect(client.put).toHaveBeenCalledWith('/me/player', {
      device_ids: ['dev-2'],
    });
  });
});

describe('player.getAvailableDevices', () => {
  it('GETs /me/player/devices', async () => {
    const client = makeClient();
    client.get.mockResolvedValue({ devices: [] });
    const out = await player.getAvailableDevices(client);
    expect(client.get).toHaveBeenCalledWith('/me/player/devices');
    expect(out).toEqual({ devices: [] });
  });
});

describe('player.getCurrentlyPlayingTrack', () => {
  it('GETs /me/player/currently-playing with passthrough query', async () => {
    const client = makeClient();
    client.get.mockResolvedValue({ is_playing: false });
    await player.getCurrentlyPlayingTrack(client, {
      market: 'GB' as Market,
      additional_types: ['track'],
    });
    expect(client.get).toHaveBeenCalledWith('/me/player/currently-playing', {
      query: { market: 'GB', additional_types: ['track'] },
    });
  });

  it('returns null on 204-like undefined response', async () => {
    const client = makeClient();
    client.get.mockResolvedValue(undefined);
    const out = await player.getCurrentlyPlayingTrack(client);
    expect(out).toBeNull();
  });
});

describe('player.startResumePlayback', () => {
  it('PUTs /me/player/play with full body + device_id query', async () => {
    const client = makeClient();
    client.put.mockResolvedValue(undefined);
    await player.startResumePlayback(client, {
      device_id: 'd1',
      context_uri: 'spotify:album:abc',
      offset: { position: 5 },
      position_ms: 1000,
    });
    expect(client.put).toHaveBeenCalledWith(
      '/me/player/play',
      {
        context_uri: 'spotify:album:abc',
        offset: { position: 5 },
        position_ms: 1000,
      },
      { query: { device_id: 'd1' } },
    );
  });

  it('sends undefined body when no body fields provided', async () => {
    const client = makeClient();
    client.put.mockResolvedValue(undefined);
    await player.startResumePlayback(client, { device_id: 'd2' });
    expect(client.put).toHaveBeenCalledWith('/me/player/play', undefined, {
      query: { device_id: 'd2' },
    });
  });

  it('sends uris in the body', async () => {
    const client = makeClient();
    client.put.mockResolvedValue(undefined);
    await player.startResumePlayback(client, {
      uris: ['spotify:track:x', 'spotify:track:y'],
    });
    expect(client.put).toHaveBeenCalledWith(
      '/me/player/play',
      { uris: ['spotify:track:x', 'spotify:track:y'] },
      { query: { device_id: undefined } },
    );
  });

  it('works with no input', async () => {
    const client = makeClient();
    client.put.mockResolvedValue(undefined);
    await player.startResumePlayback(client);
    expect(client.put).toHaveBeenCalledWith('/me/player/play', undefined, {
      query: { device_id: undefined },
    });
  });
});

describe('player.pausePlayback', () => {
  it('PUTs /me/player/pause with device_id query', async () => {
    const client = makeClient();
    client.put.mockResolvedValue(undefined);
    await player.pausePlayback(client, { device_id: 'd1' });
    expect(client.put).toHaveBeenCalledWith('/me/player/pause', undefined, {
      query: { device_id: 'd1' },
    });
  });

  it('works with no input', async () => {
    const client = makeClient();
    client.put.mockResolvedValue(undefined);
    await player.pausePlayback(client);
    expect(client.put).toHaveBeenCalledWith('/me/player/pause', undefined, {
      query: { device_id: undefined },
    });
  });
});

describe('player.skipToNext', () => {
  it('POSTs /me/player/next', async () => {
    const client = makeClient();
    client.post.mockResolvedValue(undefined);
    await player.skipToNext(client, { device_id: 'd1' });
    expect(client.post).toHaveBeenCalledWith('/me/player/next', undefined, {
      query: { device_id: 'd1' },
    });
  });
});

describe('player.skipToPrevious', () => {
  it('POSTs /me/player/previous', async () => {
    const client = makeClient();
    client.post.mockResolvedValue(undefined);
    await player.skipToPrevious(client, { device_id: 'd1' });
    expect(client.post).toHaveBeenCalledWith('/me/player/previous', undefined, {
      query: { device_id: 'd1' },
    });
  });
});

describe('player.seekToPosition', () => {
  it('PUTs /me/player/seek with position_ms query', async () => {
    const client = makeClient();
    client.put.mockResolvedValue(undefined);
    await player.seekToPosition(client, { position_ms: 25_000, device_id: 'd' });
    expect(client.put).toHaveBeenCalledWith('/me/player/seek', undefined, {
      query: { position_ms: 25_000, device_id: 'd' },
    });
  });
});

describe('player.setRepeatMode', () => {
  it('PUTs /me/player/repeat with state query', async () => {
    const client = makeClient();
    client.put.mockResolvedValue(undefined);
    await player.setRepeatMode(client, { state: 'context' });
    expect(client.put).toHaveBeenCalledWith('/me/player/repeat', undefined, {
      query: { state: 'context', device_id: undefined },
    });
  });
});

describe('player.setPlaybackVolume', () => {
  it('PUTs /me/player/volume with volume_percent query', async () => {
    const client = makeClient();
    client.put.mockResolvedValue(undefined);
    await player.setPlaybackVolume(client, { volume_percent: 50 });
    expect(client.put).toHaveBeenCalledWith('/me/player/volume', undefined, {
      query: { volume_percent: 50, device_id: undefined },
    });
  });
});

describe('player.togglePlaybackShuffle', () => {
  it('PUTs /me/player/shuffle with state boolean', async () => {
    const client = makeClient();
    client.put.mockResolvedValue(undefined);
    await player.togglePlaybackShuffle(client, { state: true });
    expect(client.put).toHaveBeenCalledWith('/me/player/shuffle', undefined, {
      query: { state: true, device_id: undefined },
    });
  });
});

describe('player.getRecentlyPlayedTracks', () => {
  it('GETs /me/player/recently-played with all cursor params', async () => {
    const client = makeClient();
    client.get.mockResolvedValue({ items: [] });
    await player.getRecentlyPlayedTracks(client, {
      limit: 25,
      after: 1700000000000,
      before: 1800000000000,
    });
    expect(client.get).toHaveBeenCalledWith('/me/player/recently-played', {
      query: { limit: 25, after: 1700000000000, before: 1800000000000 },
    });
  });

  it('works with no input', async () => {
    const client = makeClient();
    client.get.mockResolvedValue({ items: [] });
    await player.getRecentlyPlayedTracks(client);
    expect(client.get).toHaveBeenCalledWith('/me/player/recently-played', {
      query: { limit: undefined, after: undefined, before: undefined },
    });
  });
});

describe('player.getUsersQueue', () => {
  it('GETs /me/player/queue', async () => {
    const client = makeClient();
    client.get.mockResolvedValue({ queue: [], currently_playing: null });
    const out = await player.getUsersQueue(client);
    expect(client.get).toHaveBeenCalledWith('/me/player/queue');
    expect(out).toEqual({ queue: [], currently_playing: null });
  });
});

describe('player.addItemToPlaybackQueue', () => {
  it('POSTs /me/player/queue with uri query', async () => {
    const client = makeClient();
    client.post.mockResolvedValue(undefined);
    await player.addItemToPlaybackQueue(client, {
      uri: 'spotify:track:xyz',
      device_id: 'd',
    });
    expect(client.post).toHaveBeenCalledWith('/me/player/queue', undefined, {
      query: { uri: 'spotify:track:xyz', device_id: 'd' },
    });
  });
});
