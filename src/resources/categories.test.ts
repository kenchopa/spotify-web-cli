import { describe, expect, it, vi } from 'vitest';

import {
  getSeveralBrowseCategories,
  getSingleBrowseCategory,
} from './categories.js';
import { type HttpClient } from '../client/http.js';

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

describe('categories resource', () => {
  describe('getSeveralBrowseCategories', () => {
    it('GETs /browse/categories with all query params', async () => {
      const client = mockClient();
      client.get.mockResolvedValue({ categories: { items: [] } });
      await getSeveralBrowseCategories(client, {
        locale: 'en_US',
        limit: 20,
        offset: 10,
      });
      expect(client.get).toHaveBeenCalledWith('/browse/categories', {
        query: { locale: 'en_US', limit: 20, offset: 10 },
      });
    });

    it('handles no input', async () => {
      const client = mockClient();
      client.get.mockResolvedValue({ categories: { items: [] } });
      await getSeveralBrowseCategories(client);
      expect(client.get).toHaveBeenCalledWith('/browse/categories', {
        query: { locale: undefined, limit: undefined, offset: undefined },
      });
    });
  });

  describe('getSingleBrowseCategory', () => {
    it('GETs /browse/categories/{category_id} with locale', async () => {
      const client = mockClient();
      client.get.mockResolvedValue({ id: 'dinner', name: 'Dinner' });
      await getSingleBrowseCategory(client, {
        category_id: 'dinner',
        locale: 'en_US',
      });
      expect(client.get).toHaveBeenCalledWith(
        '/browse/categories/{category_id}',
        {
          pathParams: { category_id: 'dinner' },
          query: { locale: 'en_US' },
        },
      );
    });
  });
});
