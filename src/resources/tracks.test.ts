import { describe, expect, it, vi } from 'vitest';

import * as tracks from './tracks.js';
import { type HttpClient } from '../client/http.js';
import { type Market } from '../client/types.js';

/** Spy-style HttpClient double; every method returns a typed mock result. */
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

describe('tracks.getTrack', () => {
  it('requests GET /tracks/{id} with market query and returns the body', async () => {
    const client = makeClient();
    client.request.mockResolvedValue({ id: 'abc', name: 'Hello' });
    const out = await tracks.getTrack(client, {
      id: 'abc',
      market: 'US' as Market,
    });
    expect(client.request).toHaveBeenCalledWith({
      method: 'GET',
      path: '/tracks/{id}',
      pathParams: { id: 'abc' },
      query: { market: 'US' },
    });
    expect(out).toEqual({ id: 'abc', name: 'Hello' });
  });

  it('leaves market undefined when not provided', async () => {
    const client = makeClient();
    client.request.mockResolvedValue({ id: 'xyz' });
    await tracks.getTrack(client, { id: 'xyz' });
    expect(client.request).toHaveBeenCalledWith({
      method: 'GET',
      path: '/tracks/{id}',
      pathParams: { id: 'xyz' },
      query: { market: undefined },
    });
  });
});

describe('tracks.getSeveralTracks', () => {
  it('requests GET /tracks with ids + market', async () => {
    const client = makeClient();
    client.request.mockResolvedValue({ tracks: [] });
    await tracks.getSeveralTracks(client, {
      ids: ['a', 'b'],
      market: 'BE' as Market,
    });
    expect(client.request).toHaveBeenCalledWith({
      method: 'GET',
      path: '/tracks',
      query: { ids: ['a', 'b'], market: 'BE' },
    });
  });
});

describe('tracks.getUsersSavedTracks', () => {
  it('requests GET /me/tracks with market/limit/offset', async () => {
    const client = makeClient();
    client.request.mockResolvedValue({ items: [] });
    await tracks.getUsersSavedTracks(client, {
      market: 'US' as Market,
      limit: 10,
      offset: 5,
    });
    expect(client.request).toHaveBeenCalledWith({
      method: 'GET',
      path: '/me/tracks',
      query: { market: 'US', limit: 10, offset: 5 },
    });
  });

  it('works with no input', async () => {
    const client = makeClient();
    client.request.mockResolvedValue({ items: [] });
    await tracks.getUsersSavedTracks(client);
    expect(client.request).toHaveBeenCalledWith({
      method: 'GET',
      path: '/me/tracks',
      query: { market: undefined, limit: undefined, offset: undefined },
    });
  });
});

describe('tracks.saveTracksForCurrentUser', () => {
  it('PUTs /me/tracks with {ids} body when given ids', async () => {
    const client = makeClient();
    client.request.mockResolvedValue(undefined);
    await tracks.saveTracksForCurrentUser(client, { ids: ['t1', 't2'] });
    expect(client.request).toHaveBeenCalledWith({
      method: 'PUT',
      path: '/me/tracks',
      body: { ids: ['t1', 't2'] },
    });
  });

  it('PUTs /me/tracks with {timestamped_ids} body when given timestamps', async () => {
    const client = makeClient();
    client.request.mockResolvedValue(undefined);
    await tracks.saveTracksForCurrentUser(client, {
      timestamped_ids: [{ id: 't1', added_at: '2024-03-01T10:05:00Z' }],
    });
    expect(client.request).toHaveBeenCalledWith({
      method: 'PUT',
      path: '/me/tracks',
      body: {
        timestamped_ids: [{ id: 't1', added_at: '2024-03-01T10:05:00Z' }],
      },
    });
  });
});

describe('tracks.removeUsersSavedTracks', () => {
  it('DELETEs /me/tracks with ids query', async () => {
    const client = makeClient();
    client.request.mockResolvedValue(undefined);
    await tracks.removeUsersSavedTracks(client, { ids: ['t1'] });
    expect(client.request).toHaveBeenCalledWith({
      method: 'DELETE',
      path: '/me/tracks',
      query: { ids: ['t1'] },
    });
  });
});

describe('tracks.checkUsersSavedTracks', () => {
  it('requests GET /me/tracks/contains and returns booleans', async () => {
    const client = makeClient();
    client.request.mockResolvedValue([true, false]);
    const out = await tracks.checkUsersSavedTracks(client, {
      ids: ['t1', 't2'],
    });
    expect(client.request).toHaveBeenCalledWith({
      method: 'GET',
      path: '/me/tracks/contains',
      query: { ids: ['t1', 't2'] },
    });
    expect(out).toEqual([true, false]);
  });
});
