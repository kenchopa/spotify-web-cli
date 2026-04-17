import { describe, expect, it, vi } from 'vitest';

import {
  getArtist,
  getArtistsAlbums,
  getArtistsTopTracks,
  getSeveralArtists,
} from './artists.js';
import { type HttpClient } from '../client/http.js';
import { type Market } from '../client/types.js';

function mockClient(): HttpClient & {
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

describe('artists resource', () => {
  describe('getArtist', () => {
    it('GETs /artists/{id}', async () => {
      const client = mockClient();
      const fixture = { id: 'x', name: 'Artist' };
      client.get.mockResolvedValue(fixture);
      const result = await getArtist(client, { id: 'x' });
      expect(client.get).toHaveBeenCalledWith('/artists/{id}', {
        pathParams: { id: 'x' },
      });
      expect(result).toBe(fixture);
    });
  });

  describe('getSeveralArtists', () => {
    it('GETs /artists with ids', async () => {
      const client = mockClient();
      client.get.mockResolvedValue({ artists: [] });
      await getSeveralArtists(client, { ids: ['a', 'b', 'c'] });
      expect(client.get).toHaveBeenCalledWith('/artists', {
        query: { ids: ['a', 'b', 'c'] },
      });
    });
  });

  describe('getArtistsAlbums', () => {
    it('GETs /artists/{id}/albums with all query params', async () => {
      const client = mockClient();
      client.get.mockResolvedValue({ items: [] });
      await getArtistsAlbums(client, {
        id: 'x',
        include_groups: ['single', 'appears_on'],
        market: 'US' as Market,
        limit: 10,
        offset: 20,
      });
      expect(client.get).toHaveBeenCalledWith('/artists/{id}/albums', {
        pathParams: { id: 'x' },
        query: {
          include_groups: ['single', 'appears_on'],
          market: 'US',
          limit: 10,
          offset: 20,
        },
      });
    });

    it('passes undefined for omitted filters', async () => {
      const client = mockClient();
      client.get.mockResolvedValue({ items: [] });
      await getArtistsAlbums(client, { id: 'x' });
      expect(client.get).toHaveBeenCalledWith('/artists/{id}/albums', {
        pathParams: { id: 'x' },
        query: {
          include_groups: undefined,
          market: undefined,
          limit: undefined,
          offset: undefined,
        },
      });
    });
  });

  describe('getArtistsTopTracks', () => {
    it('GETs /artists/{id}/top-tracks with market', async () => {
      const client = mockClient();
      client.get.mockResolvedValue({ tracks: [] });
      await getArtistsTopTracks(client, { id: 'x', market: 'DE' as Market });
      expect(client.get).toHaveBeenCalledWith('/artists/{id}/top-tracks', {
        pathParams: { id: 'x' },
        query: { market: 'DE' },
      });
    });
  });
});
