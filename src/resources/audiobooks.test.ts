import { describe, expect, it, vi } from 'vitest';

import {
  checkUsersSavedAudiobooks,
  getAudiobook,
  getAudiobookChapters,
  getSeveralAudiobooks,
  getUsersSavedAudiobooks,
  removeUsersSavedAudiobooks,
  saveAudiobooksForCurrentUser,
} from './audiobooks.js';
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

describe('audiobooks resource', () => {
  describe('getAudiobook', () => {
    it('GETs /audiobooks/{id} with market', async () => {
      const client = mockClient();
      const fixture = { id: 'b1', name: 'Book' };
      client.get.mockResolvedValue(fixture);
      const result = await getAudiobook(client, {
        id: 'b1',
        market: 'US' as Market,
      });
      expect(client.get).toHaveBeenCalledWith('/audiobooks/{id}', {
        pathParams: { id: 'b1' },
        query: { market: 'US' },
      });
      expect(result).toBe(fixture);
    });
  });

  describe('getSeveralAudiobooks', () => {
    it('GETs /audiobooks with ids + market', async () => {
      const client = mockClient();
      client.get.mockResolvedValue({ audiobooks: [] });
      await getSeveralAudiobooks(client, {
        ids: ['b1', 'b2'],
        market: 'GB' as Market,
      });
      expect(client.get).toHaveBeenCalledWith('/audiobooks', {
        query: { ids: ['b1', 'b2'], market: 'GB' },
      });
    });
  });

  describe('getAudiobookChapters', () => {
    it('GETs /audiobooks/{id}/chapters with pagination', async () => {
      const client = mockClient();
      client.get.mockResolvedValue({ items: [] });
      await getAudiobookChapters(client, {
        id: 'b1',
        market: 'US' as Market,
        limit: 20,
        offset: 0,
      });
      expect(client.get).toHaveBeenCalledWith('/audiobooks/{id}/chapters', {
        pathParams: { id: 'b1' },
        query: { market: 'US', limit: 20, offset: 0 },
      });
    });
  });

  describe('getUsersSavedAudiobooks', () => {
    it('GETs /me/audiobooks with defaults', async () => {
      const client = mockClient();
      client.get.mockResolvedValue({ items: [] });
      await getUsersSavedAudiobooks(client);
      expect(client.get).toHaveBeenCalledWith('/me/audiobooks', {
        query: { limit: undefined, offset: undefined },
      });
    });

    it('passes pagination', async () => {
      const client = mockClient();
      client.get.mockResolvedValue({ items: [] });
      await getUsersSavedAudiobooks(client, { limit: 10, offset: 2 });
      expect(client.get).toHaveBeenCalledWith('/me/audiobooks', {
        query: { limit: 10, offset: 2 },
      });
    });
  });

  describe('saveAudiobooksForCurrentUser', () => {
    it('PUTs /me/audiobooks with ids', async () => {
      const client = mockClient();
      client.put.mockResolvedValue(undefined);
      await saveAudiobooksForCurrentUser(client, { ids: ['b1', 'b2'] });
      expect(client.put).toHaveBeenCalledWith('/me/audiobooks', undefined, {
        query: { ids: ['b1', 'b2'] },
      });
    });
  });

  describe('removeUsersSavedAudiobooks', () => {
    it('DELETEs /me/audiobooks with ids', async () => {
      const client = mockClient();
      client.delete.mockResolvedValue(undefined);
      await removeUsersSavedAudiobooks(client, { ids: ['b1'] });
      expect(client.delete).toHaveBeenCalledWith('/me/audiobooks', {
        query: { ids: ['b1'] },
      });
    });
  });

  describe('checkUsersSavedAudiobooks', () => {
    it('GETs /me/audiobooks/contains', async () => {
      const client = mockClient();
      client.get.mockResolvedValue([true]);
      const result = await checkUsersSavedAudiobooks(client, { ids: ['b1'] });
      expect(client.get).toHaveBeenCalledWith('/me/audiobooks/contains', {
        query: { ids: ['b1'] },
      });
      expect(result).toEqual([true]);
    });
  });
});
