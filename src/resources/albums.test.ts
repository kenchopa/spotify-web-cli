import { describe, expect, it, vi } from 'vitest';

import {
  checkUsersSavedAlbums,
  getAlbum,
  getAlbumTracks,
  getNewReleases,
  getSeveralAlbums,
  getUsersSavedAlbums,
  removeUsersSavedAlbums,
  saveAlbumsForCurrentUser,
} from './albums.js';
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

describe('albums resource', () => {
  describe('getAlbum', () => {
    it('GETs /albums/{id} with market', async () => {
      const client = mockClient();
      const fixture = { id: 'abc', name: 'Album' };
      client.get.mockResolvedValue(fixture);
      const result = await getAlbum(client, {
        id: 'abc',
        market: 'US' as Market,
      });
      expect(client.get).toHaveBeenCalledWith('/albums/{id}', {
        pathParams: { id: 'abc' },
        query: { market: 'US' },
      });
      expect(result).toBe(fixture);
    });

    it('omits market when undefined', async () => {
      const client = mockClient();
      client.get.mockResolvedValue({});
      await getAlbum(client, { id: 'abc' });
      expect(client.get).toHaveBeenCalledWith('/albums/{id}', {
        pathParams: { id: 'abc' },
        query: { market: undefined },
      });
    });
  });

  describe('getSeveralAlbums', () => {
    it('GETs /albums with ids + market', async () => {
      const client = mockClient();
      const fixture = { albums: [] };
      client.get.mockResolvedValue(fixture);
      const result = await getSeveralAlbums(client, {
        ids: ['a', 'b'],
        market: 'US' as Market,
      });
      expect(client.get).toHaveBeenCalledWith('/albums', {
        query: { ids: ['a', 'b'], market: 'US' },
      });
      expect(result).toBe(fixture);
    });
  });

  describe('getAlbumTracks', () => {
    it('GETs /albums/{id}/tracks with all pagination', async () => {
      const client = mockClient();
      client.get.mockResolvedValue({ items: [] });
      await getAlbumTracks(client, {
        id: 'abc',
        market: 'GB' as Market,
        limit: 20,
        offset: 40,
      });
      expect(client.get).toHaveBeenCalledWith('/albums/{id}/tracks', {
        pathParams: { id: 'abc' },
        query: { market: 'GB', limit: 20, offset: 40 },
      });
    });
  });

  describe('getUsersSavedAlbums', () => {
    it('GETs /me/albums with defaults', async () => {
      const client = mockClient();
      client.get.mockResolvedValue({ items: [] });
      await getUsersSavedAlbums(client);
      expect(client.get).toHaveBeenCalledWith('/me/albums', {
        query: { limit: undefined, offset: undefined, market: undefined },
      });
    });

    it('passes pagination options', async () => {
      const client = mockClient();
      client.get.mockResolvedValue({ items: [] });
      await getUsersSavedAlbums(client, {
        limit: 10,
        offset: 5,
        market: 'BE' as Market,
      });
      expect(client.get).toHaveBeenCalledWith('/me/albums', {
        query: { limit: 10, offset: 5, market: 'BE' },
      });
    });
  });

  describe('saveAlbumsForCurrentUser', () => {
    it('PUTs /me/albums with ids query', async () => {
      const client = mockClient();
      client.put.mockResolvedValue(undefined);
      await saveAlbumsForCurrentUser(client, { ids: ['a', 'b'] });
      expect(client.put).toHaveBeenCalledWith('/me/albums', undefined, {
        query: { ids: ['a', 'b'] },
      });
    });
  });

  describe('removeUsersSavedAlbums', () => {
    it('DELETEs /me/albums with ids query', async () => {
      const client = mockClient();
      client.delete.mockResolvedValue(undefined);
      await removeUsersSavedAlbums(client, { ids: ['a', 'b'] });
      expect(client.delete).toHaveBeenCalledWith('/me/albums', {
        query: { ids: ['a', 'b'] },
      });
    });
  });

  describe('checkUsersSavedAlbums', () => {
    it('GETs /me/albums/contains and returns booleans', async () => {
      const client = mockClient();
      client.get.mockResolvedValue([true, false]);
      const result = await checkUsersSavedAlbums(client, { ids: ['a', 'b'] });
      expect(client.get).toHaveBeenCalledWith('/me/albums/contains', {
        query: { ids: ['a', 'b'] },
      });
      expect(result).toEqual([true, false]);
    });
  });

  describe('getNewReleases', () => {
    it('GETs /browse/new-releases with pagination', async () => {
      const client = mockClient();
      client.get.mockResolvedValue({ albums: { items: [] } });
      await getNewReleases(client, { limit: 5, offset: 0 });
      expect(client.get).toHaveBeenCalledWith('/browse/new-releases', {
        query: { limit: 5, offset: 0 },
      });
    });

    it('defaults to no args', async () => {
      const client = mockClient();
      client.get.mockResolvedValue({ albums: { items: [] } });
      await getNewReleases(client);
      expect(client.get).toHaveBeenCalledWith('/browse/new-releases', {
        query: { limit: undefined, offset: undefined },
      });
    });
  });
});
