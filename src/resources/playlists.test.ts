import { describe, expect, it, vi } from 'vitest';

import {
  addCustomPlaylistCoverImage,
  addItemsToPlaylist,
  changePlaylistDetails,
  createPlaylist,
  getCurrentUsersPlaylists,
  getPlaylist,
  getPlaylistCoverImage,
  getPlaylistItems,
  getUsersPlaylists,
  removePlaylistItems,
  updatePlaylistItems,
  uploadPlaylistCoverImage,
} from './playlists.js';
import { type HttpClient, type HttpRequest } from '../client/http.js';
import { type Market } from '../client/types.js';

interface MockClient {
  client: HttpClient;
  request: ReturnType<typeof vi.fn>;
  get: ReturnType<typeof vi.fn>;
  post: ReturnType<typeof vi.fn>;
  put: ReturnType<typeof vi.fn>;
  del: ReturnType<typeof vi.fn>;
  lastRequest(): HttpRequest;
}

type RequestFn = (req: HttpRequest) => Promise<unknown>;

function makeClient<T = unknown>(result: T = undefined as T): MockClient {
  const impl: RequestFn = () => Promise.resolve(result);
  const request = vi.fn<RequestFn>(impl);
  const get = vi.fn(async (): Promise<unknown> => Promise.resolve(result));
  const post = vi.fn(async (): Promise<unknown> => Promise.resolve(result));
  const put = vi.fn(async (): Promise<unknown> => Promise.resolve(result));
  const del = vi.fn(async (): Promise<unknown> => Promise.resolve(result));
  const client: HttpClient = {
    request: request as unknown as HttpClient['request'],
    get: get as unknown as HttpClient['get'],
    post: post as unknown as HttpClient['post'],
    put: put as unknown as HttpClient['put'],
    delete: del as unknown as HttpClient['delete'],
  };
  return {
    client,
    request,
    get,
    post,
    put,
    del,
    lastRequest(): HttpRequest {
      const calls = request.mock.calls;
      if (calls.length === 0) {
        throw new Error('no requests captured');
      }
      const last = calls[calls.length - 1];
      if (last === undefined) {
        throw new Error('no requests captured');
      }
      return last[0];
    },
  };
}

describe('getPlaylist', () => {
  it('issues GET /playlists/{id} with query params', async () => {
    const mock = makeClient({ id: 'p1', name: 'My' });
    const out = await getPlaylist(mock.client, {
      playlist_id: 'p1',
      market: 'US' as Market,
      fields: 'name,owner',
      additional_types: ['track', 'episode'],
    });
    expect(out).toEqual({ id: 'p1', name: 'My' });
    const req = mock.lastRequest();
    expect(req.method).toBe('GET');
    expect(req.path).toBe('/playlists/{playlist_id}');
    expect(req.pathParams).toEqual({ playlist_id: 'p1' });
    expect(req.query).toMatchObject({
      market: 'US',
      fields: 'name,owner',
      additional_types: ['track', 'episode'],
    });
  });
});

describe('changePlaylistDetails', () => {
  it('PUTs only defined fields', async () => {
    const mock = makeClient(undefined);
    await changePlaylistDetails(mock.client, {
      playlist_id: 'p1',
      name: 'New name',
      public: false,
    });
    const req = mock.lastRequest();
    expect(req.method).toBe('PUT');
    expect(req.path).toBe('/playlists/{playlist_id}');
    expect(req.body).toEqual({ name: 'New name', public: false });
  });

  it('omits all fields when none are provided', async () => {
    const mock = makeClient(undefined);
    await changePlaylistDetails(mock.client, { playlist_id: 'p1' });
    expect(mock.lastRequest().body).toEqual({});
  });

  it('includes collaborative and description when set', async () => {
    const mock = makeClient(undefined);
    await changePlaylistDetails(mock.client, {
      playlist_id: 'p1',
      collaborative: true,
      description: 'desc',
    });
    expect(mock.lastRequest().body).toEqual({ collaborative: true, description: 'desc' });
  });
});

describe('getPlaylistItems', () => {
  it('GETs /playlists/{id}/tracks with pagination + fields', async () => {
    const mock = makeClient({ items: [] });
    await getPlaylistItems(mock.client, {
      playlist_id: 'p1',
      market: 'GB' as Market,
      fields: 'items(track(name))',
      limit: 20,
      offset: 40,
      additional_types: ['track'],
    });
    const req = mock.lastRequest();
    expect(req.method).toBe('GET');
    expect(req.path).toBe('/playlists/{playlist_id}/tracks');
    expect(req.query).toMatchObject({
      market: 'GB',
      fields: 'items(track(name))',
      limit: 20,
      offset: 40,
      additional_types: ['track'],
    });
  });
});

describe('updatePlaylistItems', () => {
  it('sends { uris } body in replace mode', async () => {
    const mock = makeClient({ snapshot_id: 's' });
    const out = await updatePlaylistItems(mock.client, {
      playlist_id: 'p1',
      uris: ['spotify:track:1', 'spotify:track:2'],
    });
    expect(out).toEqual({ snapshot_id: 's' });
    const req = mock.lastRequest();
    expect(req.method).toBe('PUT');
    expect(req.path).toBe('/playlists/{playlist_id}/tracks');
    expect(req.body).toEqual({ uris: ['spotify:track:1', 'spotify:track:2'] });
  });

  it('sends reorder body with required + optional fields', async () => {
    const mock = makeClient({ snapshot_id: 's' });
    await updatePlaylistItems(mock.client, {
      playlist_id: 'p1',
      range_start: 1,
      insert_before: 3,
      range_length: 2,
      snapshot_id: 'snap',
    });
    expect(mock.lastRequest().body).toEqual({
      range_start: 1,
      insert_before: 3,
      range_length: 2,
      snapshot_id: 'snap',
    });
  });

  it('omits optional reorder fields when not provided', async () => {
    const mock = makeClient({ snapshot_id: 's' });
    await updatePlaylistItems(mock.client, {
      playlist_id: 'p1',
      range_start: 0,
      insert_before: 5,
    });
    expect(mock.lastRequest().body).toEqual({ range_start: 0, insert_before: 5 });
  });
});

describe('addItemsToPlaylist', () => {
  it('POSTs body with uris and optional position', async () => {
    const mock = makeClient({ snapshot_id: 'x' });
    await addItemsToPlaylist(mock.client, {
      playlist_id: 'p1',
      uris: ['spotify:track:abc'],
      position: 0,
    });
    const req = mock.lastRequest();
    expect(req.method).toBe('POST');
    expect(req.body).toEqual({ uris: ['spotify:track:abc'], position: 0 });
  });

  it('omits position when undefined', async () => {
    const mock = makeClient({ snapshot_id: 'x' });
    await addItemsToPlaylist(mock.client, {
      playlist_id: 'p1',
      uris: ['spotify:track:abc'],
    });
    expect(mock.lastRequest().body).toEqual({ uris: ['spotify:track:abc'] });
  });
});

describe('removePlaylistItems', () => {
  it('DELETEs with body.tracks and optional snapshot_id', async () => {
    const mock = makeClient({ snapshot_id: 'x' });
    await removePlaylistItems(mock.client, {
      playlist_id: 'p1',
      tracks: [{ uri: 'spotify:track:a' }, { uri: 'spotify:track:b' }],
      snapshot_id: 'snap',
    });
    const req = mock.lastRequest();
    expect(req.method).toBe('DELETE');
    expect(req.path).toBe('/playlists/{playlist_id}/tracks');
    expect(req.body).toEqual({
      tracks: [{ uri: 'spotify:track:a' }, { uri: 'spotify:track:b' }],
      snapshot_id: 'snap',
    });
  });

  it('omits snapshot_id when not provided', async () => {
    const mock = makeClient({ snapshot_id: 'x' });
    await removePlaylistItems(mock.client, {
      playlist_id: 'p1',
      tracks: [{ uri: 'spotify:track:a' }],
    });
    expect(mock.lastRequest().body).toEqual({
      tracks: [{ uri: 'spotify:track:a' }],
    });
  });
});

describe('getCurrentUsersPlaylists', () => {
  it('GETs /me/playlists with pagination', async () => {
    const mock = makeClient({ items: [] });
    await getCurrentUsersPlaylists(mock.client, { limit: 10, offset: 0 });
    const req = mock.lastRequest();
    expect(req.path).toBe('/me/playlists');
    expect(req.query).toMatchObject({ limit: 10, offset: 0 });
  });

  it('works with no input', async () => {
    const mock = makeClient({ items: [] });
    await getCurrentUsersPlaylists(mock.client);
    expect(mock.lastRequest().path).toBe('/me/playlists');
  });
});

describe('getUsersPlaylists', () => {
  it('GETs /users/{id}/playlists', async () => {
    const mock = makeClient({ items: [] });
    await getUsersPlaylists(mock.client, { user_id: 'alice', limit: 5, offset: 10 });
    const req = mock.lastRequest();
    expect(req.path).toBe('/users/{user_id}/playlists');
    expect(req.pathParams).toEqual({ user_id: 'alice' });
    expect(req.query).toMatchObject({ limit: 5, offset: 10 });
  });
});

describe('createPlaylist', () => {
  it('POSTs canonical /users/{user_id}/playlists with required name and optional flags', async () => {
    const mock = makeClient({ id: 'new' });
    await createPlaylist(mock.client, {
      user_id: 'alice',
      name: 'Title',
      public: false,
      collaborative: true,
      description: 'desc',
    });
    const req = mock.lastRequest();
    expect(req.method).toBe('POST');
    expect(req.path).toBe('/users/{user_id}/playlists');
    expect(req.pathParams).toEqual({ user_id: 'alice' });
    expect(req.body).toEqual({
      name: 'Title',
      public: false,
      collaborative: true,
      description: 'desc',
    });
  });

  it('sends only name when other fields omitted', async () => {
    const mock = makeClient({ id: 'new' });
    await createPlaylist(mock.client, { user_id: 'alice', name: 'Title' });
    expect(mock.lastRequest().body).toEqual({ name: 'Title' });
  });
});

describe('getPlaylistCoverImage', () => {
  it('GETs /playlists/{id}/images', async () => {
    const mock = makeClient<{ url: string }[]>([{ url: 'https://img/' }]);
    const out = await getPlaylistCoverImage(mock.client, { playlist_id: 'p1' });
    expect(out).toEqual([{ url: 'https://img/' }]);
    const req = mock.lastRequest();
    expect(req.method).toBe('GET');
    expect(req.path).toBe('/playlists/{playlist_id}/images');
  });
});

describe('addCustomPlaylistCoverImage', () => {
  it('PUTs base64 body with image/jpeg content type', async () => {
    const mock = makeClient(undefined);
    const base64 = Buffer.from('fake-jpeg').toString('base64');
    await addCustomPlaylistCoverImage(mock.client, {
      playlist_id: 'p1',
      image: base64,
    });
    const req = mock.lastRequest();
    expect(req.method).toBe('PUT');
    expect(req.path).toBe('/playlists/{playlist_id}/images');
    expect(req.body).toBe(base64);
    expect(req.contentType).toBe('image/jpeg');
  });
});

describe('uploadPlaylistCoverImage', () => {
  it('delegates to addCustomPlaylistCoverImage with shape-mapped arguments', async () => {
    const mock = makeClient(undefined);
    const jpegBase64 = 'QkFTRTY0';
    await uploadPlaylistCoverImage(mock.client, {
      playlistId: 'p1',
      jpegBase64,
    });
    const req = mock.lastRequest();
    expect(req.method).toBe('PUT');
    expect(req.path).toBe('/playlists/{playlist_id}/images');
    expect(req.pathParams).toEqual({ playlist_id: 'p1' });
    expect(req.body).toBe(jpegBase64);
    expect(req.contentType).toBe('image/jpeg');
  });
});
