import { describe, expect, it, vi } from 'vitest';

import { searchForItem } from './search.js';
import { type HttpClient, type HttpRequest } from '../client/http.js';
import { type Market } from '../client/types.js';

type RequestFn = (req: HttpRequest) => Promise<unknown>;

function makeClient<T = unknown>(result: T = undefined as T): {
  client: HttpClient;
  lastRequest(): HttpRequest;
} {
  const impl: RequestFn = () => Promise.resolve(result);
  const request = vi.fn<RequestFn>(impl);
  const noop = vi.fn(async (): Promise<unknown> => Promise.resolve(result));
  const client: HttpClient = {
    request: request as unknown as HttpClient['request'],
    get: noop as unknown as HttpClient['get'],
    post: noop as unknown as HttpClient['post'],
    put: noop as unknown as HttpClient['put'],
    delete: noop as unknown as HttpClient['delete'],
  };
  return {
    client,
    lastRequest(): HttpRequest {
      const calls = request.mock.calls;
      if (calls.length === 0) throw new Error('no requests captured');
      const last = calls[calls.length - 1];
      if (last === undefined) throw new Error('no requests captured');
      return last[0];
    },
  };
}

describe('searchForItem', () => {
  it('GETs /search with q, comma-joined type, market, limit, offset, include_external', async () => {
    const mock = makeClient({ tracks: { items: [] } });
    const out = await searchForItem(mock.client, {
      q: 'remaster track:Doxy',
      type: ['album', 'track'],
      market: 'US' as Market,
      limit: 20,
      offset: 0,
      include_external: 'audio',
    });
    expect(out).toEqual({ tracks: { items: [] } });
    const req = mock.lastRequest();
    expect(req.method).toBe('GET');
    expect(req.path).toBe('/search');
    expect(req.query).toMatchObject({
      q: 'remaster track:Doxy',
      type: ['album', 'track'],
      market: 'US',
      limit: 20,
      offset: 0,
      include_external: 'audio',
    });
  });

  it('omits optional fields when absent', async () => {
    const mock = makeClient({ tracks: { items: [] } });
    await searchForItem(mock.client, {
      q: 'Doxy',
      type: ['track'],
    });
    const req = mock.lastRequest();
    expect(req.query).toMatchObject({ q: 'Doxy', type: ['track'] });
    // undefined values are not stripped by the resource, the http layer handles it.
    expect((req.query as Record<string, unknown>).market).toBeUndefined();
    expect((req.query as Record<string, unknown>).limit).toBeUndefined();
    expect((req.query as Record<string, unknown>).offset).toBeUndefined();
    expect((req.query as Record<string, unknown>).include_external).toBeUndefined();
  });
});
