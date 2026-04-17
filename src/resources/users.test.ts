import { describe, expect, it, vi } from 'vitest';

import * as users from './users.js';
import { type HttpClient } from '../client/http.js';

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

describe('users.getCurrentUsersProfile', () => {
  it('requests GET /me and returns the body', async () => {
    const client = makeClient();
    client.request.mockResolvedValue({ id: 'me' });
    const out = await users.getCurrentUsersProfile(client);
    expect(client.request).toHaveBeenCalledWith({
      method: 'GET',
      path: '/me',
    });
    expect(out).toEqual({ id: 'me' });
  });
});

describe('users.getUsersTopItems', () => {
  it('resolves the {type} path param to "artists"', async () => {
    const client = makeClient();
    client.request.mockResolvedValue({ items: [] });
    await users.getUsersTopItems(client, {
      type: 'artists',
      time_range: 'medium_term',
      limit: 10,
      offset: 0,
    });
    expect(client.request).toHaveBeenCalledWith({
      method: 'GET',
      path: '/me/top/{type}',
      pathParams: { type: 'artists' },
      query: { time_range: 'medium_term', limit: 10, offset: 0 },
    });
  });

  it('resolves the {type} path param to "tracks"', async () => {
    const client = makeClient();
    client.request.mockResolvedValue({ items: [] });
    await users.getUsersTopItems(client, { type: 'tracks' });
    expect(client.request).toHaveBeenCalledWith({
      method: 'GET',
      path: '/me/top/{type}',
      pathParams: { type: 'tracks' },
      query: { time_range: undefined, limit: undefined, offset: undefined },
    });
  });
});

describe('users.getUsersProfile', () => {
  it('requests GET /users/{user_id}', async () => {
    const client = makeClient();
    client.request.mockResolvedValue({ id: 'user1' });
    const out = await users.getUsersProfile(client, { user_id: 'user1' });
    expect(client.request).toHaveBeenCalledWith({
      method: 'GET',
      path: '/users/{user_id}',
      pathParams: { user_id: 'user1' },
    });
    expect(out).toEqual({ id: 'user1' });
  });
});

describe('users.followPlaylist', () => {
  it('PUTs /playlists/{id}/followers with default public=true body', async () => {
    const client = makeClient();
    client.request.mockResolvedValue(undefined);
    await users.followPlaylist(client, { playlist_id: 'pl1' });
    expect(client.request).toHaveBeenCalledWith({
      method: 'PUT',
      path: '/playlists/{playlist_id}/followers',
      pathParams: { playlist_id: 'pl1' },
      body: { public: true },
    });
  });

  it('PUTs with explicit public=false when provided', async () => {
    const client = makeClient();
    client.request.mockResolvedValue(undefined);
    await users.followPlaylist(client, { playlist_id: 'pl2', public: false });
    expect(client.request).toHaveBeenCalledWith({
      method: 'PUT',
      path: '/playlists/{playlist_id}/followers',
      pathParams: { playlist_id: 'pl2' },
      body: { public: false },
    });
  });
});

describe('users.unfollowPlaylist', () => {
  it('DELETEs /playlists/{id}/followers', async () => {
    const client = makeClient();
    client.request.mockResolvedValue(undefined);
    await users.unfollowPlaylist(client, { playlist_id: 'pl1' });
    expect(client.request).toHaveBeenCalledWith({
      method: 'DELETE',
      path: '/playlists/{playlist_id}/followers',
      pathParams: { playlist_id: 'pl1' },
    });
  });
});

describe('users.getFollowedArtists', () => {
  it('requests GET /me/following with type=artist + cursor + limit', async () => {
    const client = makeClient();
    client.request.mockResolvedValue({ artists: { items: [] } });
    await users.getFollowedArtists(client, {
      type: 'artist',
      after: 'lastId',
      limit: 20,
    });
    expect(client.request).toHaveBeenCalledWith({
      method: 'GET',
      path: '/me/following',
      query: { type: 'artist', after: 'lastId', limit: 20 },
    });
  });

  it('omits optional cursor/limit when not given', async () => {
    const client = makeClient();
    client.request.mockResolvedValue({ artists: { items: [] } });
    await users.getFollowedArtists(client, { type: 'artist' });
    expect(client.request).toHaveBeenCalledWith({
      method: 'GET',
      path: '/me/following',
      query: { type: 'artist', after: undefined, limit: undefined },
    });
  });
});

describe('users.followArtistsOrUsers', () => {
  it('PUTs /me/following with type+ids query AND {ids} body', async () => {
    const client = makeClient();
    client.request.mockResolvedValue(undefined);
    await users.followArtistsOrUsers(client, {
      type: 'artist',
      ids: ['a1', 'a2'],
    });
    expect(client.request).toHaveBeenCalledWith({
      method: 'PUT',
      path: '/me/following',
      query: { type: 'artist', ids: ['a1', 'a2'] },
      body: { ids: ['a1', 'a2'] },
    });
  });

  it('works for type=user', async () => {
    const client = makeClient();
    client.request.mockResolvedValue(undefined);
    await users.followArtistsOrUsers(client, {
      type: 'user',
      ids: ['u1'],
    });
    expect(client.request).toHaveBeenCalledWith({
      method: 'PUT',
      path: '/me/following',
      query: { type: 'user', ids: ['u1'] },
      body: { ids: ['u1'] },
    });
  });
});

describe('users.unfollowArtistsOrUsers', () => {
  it('DELETEs /me/following with type+ids query AND {ids} body', async () => {
    const client = makeClient();
    client.request.mockResolvedValue(undefined);
    await users.unfollowArtistsOrUsers(client, {
      type: 'artist',
      ids: ['a1', 'a2'],
    });
    expect(client.request).toHaveBeenCalledWith({
      method: 'DELETE',
      path: '/me/following',
      query: { type: 'artist', ids: ['a1', 'a2'] },
      body: { ids: ['a1', 'a2'] },
    });
  });
});

describe('users.checkIfCurrentUserFollows', () => {
  it('requests GET /me/following/contains with type+ids and returns booleans', async () => {
    const client = makeClient();
    client.request.mockResolvedValue([true, false]);
    const out = await users.checkIfCurrentUserFollows(client, {
      type: 'artist',
      ids: ['a1', 'a2'],
    });
    expect(client.request).toHaveBeenCalledWith({
      method: 'GET',
      path: '/me/following/contains',
      query: { type: 'artist', ids: ['a1', 'a2'] },
    });
    expect(out).toEqual([true, false]);
  });
});
