import { describe, expect, it, vi } from 'vitest';

import { getChapter, getSeveralChapters } from './chapters.js';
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

describe('chapters resource', () => {
  describe('getChapter', () => {
    it('GETs /chapters/{id} with market', async () => {
      const client = mockClient();
      const fixture = { id: 'c1', name: 'Chapter 1' };
      client.get.mockResolvedValue(fixture);
      const result = await getChapter(client, {
        id: 'c1',
        market: 'US' as Market,
      });
      expect(client.get).toHaveBeenCalledWith('/chapters/{id}', {
        pathParams: { id: 'c1' },
        query: { market: 'US' },
      });
      expect(result).toBe(fixture);
    });

    it('omits market when undefined', async () => {
      const client = mockClient();
      client.get.mockResolvedValue({});
      await getChapter(client, { id: 'c1' });
      expect(client.get).toHaveBeenCalledWith('/chapters/{id}', {
        pathParams: { id: 'c1' },
        query: { market: undefined },
      });
    });
  });

  describe('getSeveralChapters', () => {
    it('GETs /chapters with ids + market', async () => {
      const client = mockClient();
      client.get.mockResolvedValue({ chapters: [] });
      await getSeveralChapters(client, {
        ids: ['c1', 'c2'],
        market: 'CA' as Market,
      });
      expect(client.get).toHaveBeenCalledWith('/chapters', {
        query: { ids: ['c1', 'c2'], market: 'CA' },
      });
    });
  });
});
