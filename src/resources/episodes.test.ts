import { describe, expect, it, vi } from 'vitest';

import * as episodes from './episodes.js';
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

describe('episodes.getEpisode', () => {
  it('GETs /episodes/{id} with market query', async () => {
    const client = makeClient();
    client.get.mockResolvedValue({ id: 'ep1' });
    const out = await episodes.getEpisode(client, {
      id: 'ep1',
      market: 'US' as Market,
    });
    expect(client.get).toHaveBeenCalledWith('/episodes/{id}', {
      pathParams: { id: 'ep1' },
      query: { market: 'US' },
    });
    expect(out).toEqual({ id: 'ep1' });
  });

  it('omits market when not supplied', async () => {
    const client = makeClient();
    client.get.mockResolvedValue({});
    await episodes.getEpisode(client, { id: 'ep2' });
    expect(client.get).toHaveBeenCalledWith('/episodes/{id}', {
      pathParams: { id: 'ep2' },
      query: { market: undefined },
    });
  });
});

describe('episodes.getSeveralEpisodes', () => {
  it('GETs /episodes with comma-joined ids and market', async () => {
    const client = makeClient();
    client.get.mockResolvedValue({ episodes: [] });
    await episodes.getSeveralEpisodes(client, {
      ids: ['a', 'b'],
      market: 'BE' as Market,
    });
    expect(client.get).toHaveBeenCalledWith('/episodes', {
      query: { ids: ['a', 'b'], market: 'BE' },
    });
  });
});

describe('episodes.getUsersSavedEpisodes', () => {
  it('GETs /me/episodes with market/limit/offset', async () => {
    const client = makeClient();
    client.get.mockResolvedValue({ items: [] });
    await episodes.getUsersSavedEpisodes(client, {
      market: 'US' as Market,
      limit: 10,
      offset: 5,
    });
    expect(client.get).toHaveBeenCalledWith('/me/episodes', {
      query: { market: 'US', limit: 10, offset: 5 },
    });
  });

  it('works with no input', async () => {
    const client = makeClient();
    client.get.mockResolvedValue({ items: [] });
    await episodes.getUsersSavedEpisodes(client);
    expect(client.get).toHaveBeenCalledWith('/me/episodes', {
      query: { market: undefined, limit: undefined, offset: undefined },
    });
  });
});

describe('episodes.saveEpisodesForCurrentUser', () => {
  it('PUTs /me/episodes with ids query', async () => {
    const client = makeClient();
    client.put.mockResolvedValue(undefined);
    await episodes.saveEpisodesForCurrentUser(client, { ids: ['e1', 'e2'] });
    expect(client.put).toHaveBeenCalledWith('/me/episodes', undefined, {
      query: { ids: ['e1', 'e2'] },
    });
  });
});

describe('episodes.removeUsersSavedEpisodes', () => {
  it('DELETEs /me/episodes with ids query', async () => {
    const client = makeClient();
    client.delete.mockResolvedValue(undefined);
    await episodes.removeUsersSavedEpisodes(client, { ids: ['e1'] });
    expect(client.delete).toHaveBeenCalledWith('/me/episodes', {
      query: { ids: ['e1'] },
    });
  });
});

describe('episodes.checkUsersSavedEpisodes', () => {
  it('GETs /me/episodes/contains and returns booleans', async () => {
    const client = makeClient();
    client.get.mockResolvedValue([true, false]);
    const out = await episodes.checkUsersSavedEpisodes(client, {
      ids: ['e1', 'e2'],
    });
    expect(client.get).toHaveBeenCalledWith('/me/episodes/contains', {
      query: { ids: ['e1', 'e2'] },
    });
    expect(out).toEqual([true, false]);
  });
});
