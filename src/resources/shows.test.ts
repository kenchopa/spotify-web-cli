import { describe, expect, it, vi } from 'vitest';

import {
  checkUsersSavedShows,
  getSeveralShows,
  getShow,
  getShowEpisodes,
  getUsersSavedShows,
  removeUsersSavedShows,
  saveShowsForCurrentUser,
} from './shows.js';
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

describe('getShow', () => {
  it('GETs /shows/{id} with market', async () => {
    const mock = makeClient({ id: 's1' });
    const out = await getShow(mock.client, { id: 's1', market: 'US' as Market });
    expect(out).toEqual({ id: 's1' });
    const req = mock.lastRequest();
    expect(req.method).toBe('GET');
    expect(req.path).toBe('/shows/{id}');
    expect(req.pathParams).toEqual({ id: 's1' });
    expect(req.query).toMatchObject({ market: 'US' });
  });
});

describe('getSeveralShows', () => {
  it('GETs /shows with ids comma-joined at HTTP layer', async () => {
    const mock = makeClient({ shows: [] });
    await getSeveralShows(mock.client, {
      ids: ['a', 'b', 'c'],
      market: 'GB' as Market,
    });
    const req = mock.lastRequest();
    expect(req.path).toBe('/shows');
    expect(req.query).toMatchObject({ ids: ['a', 'b', 'c'], market: 'GB' });
  });
});

describe('getShowEpisodes', () => {
  it('GETs /shows/{id}/episodes with pagination and market', async () => {
    const mock = makeClient({ items: [] });
    await getShowEpisodes(mock.client, {
      id: 's1',
      market: 'US' as Market,
      limit: 20,
      offset: 0,
    });
    const req = mock.lastRequest();
    expect(req.path).toBe('/shows/{id}/episodes');
    expect(req.pathParams).toEqual({ id: 's1' });
    expect(req.query).toMatchObject({ market: 'US', limit: 20, offset: 0 });
  });
});

describe('getUsersSavedShows', () => {
  it('GETs /me/shows with pagination', async () => {
    const mock = makeClient({ items: [] });
    await getUsersSavedShows(mock.client, { limit: 5, offset: 10 });
    const req = mock.lastRequest();
    expect(req.path).toBe('/me/shows');
    expect(req.query).toMatchObject({ limit: 5, offset: 10 });
  });

  it('works with no input', async () => {
    const mock = makeClient({ items: [] });
    await getUsersSavedShows(mock.client);
    expect(mock.lastRequest().path).toBe('/me/shows');
  });
});

describe('saveShowsForCurrentUser', () => {
  it('PUTs /me/shows with ids query', async () => {
    const mock = makeClient(undefined);
    await saveShowsForCurrentUser(mock.client, { ids: ['a', 'b'] });
    const req = mock.lastRequest();
    expect(req.method).toBe('PUT');
    expect(req.path).toBe('/me/shows');
    expect(req.query).toMatchObject({ ids: ['a', 'b'] });
  });
});

describe('removeUsersSavedShows', () => {
  it('DELETEs /me/shows with ids and market', async () => {
    const mock = makeClient(undefined);
    await removeUsersSavedShows(mock.client, {
      ids: ['a'],
      market: 'US' as Market,
    });
    const req = mock.lastRequest();
    expect(req.method).toBe('DELETE');
    expect(req.path).toBe('/me/shows');
    expect(req.query).toMatchObject({ ids: ['a'], market: 'US' });
  });
});

describe('checkUsersSavedShows', () => {
  it('GETs /me/shows/contains with ids', async () => {
    const mock = makeClient([true, false]);
    const out = await checkUsersSavedShows(mock.client, { ids: ['a', 'b'] });
    expect(out).toEqual([true, false]);
    const req = mock.lastRequest();
    expect(req.path).toBe('/me/shows/contains');
    expect(req.query).toMatchObject({ ids: ['a', 'b'] });
  });
});
