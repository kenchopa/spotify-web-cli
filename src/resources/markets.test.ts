import { describe, expect, it, vi } from 'vitest';

import * as markets from './markets.js';
import { type HttpClient } from '../client/http.js';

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

describe('markets.getAvailableMarkets', () => {
  it('GETs /markets and returns { markets: string[] }', async () => {
    const client = makeClient();
    client.get.mockResolvedValue({ markets: ['US', 'BE', 'GB'] });
    const out = await markets.getAvailableMarkets(client);
    expect(client.get).toHaveBeenCalledWith('/markets');
    expect(out).toEqual({ markets: ['US', 'BE', 'GB'] });
  });
});
