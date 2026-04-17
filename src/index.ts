/**
 * Library entry point for `spotify-web-cli`.
 *
 * Consumers of the programmatic API (i.e. anyone using this package as a
 * library instead of the CLI) import from here.
 */

export * from './client/types.js';
export * from './client/http.js';
export * from './client/errors.js';
export * from './client/pagination.js';

export * as auth from './auth/index.js';

export * as albums from './resources/albums.js';
export * as artists from './resources/artists.js';
export * as audiobooks from './resources/audiobooks.js';
export * as categories from './resources/categories.js';
export * as chapters from './resources/chapters.js';
export * as episodes from './resources/episodes.js';
export * as markets from './resources/markets.js';
export * as player from './resources/player.js';
export * as playlists from './resources/playlists.js';
export * as search from './resources/search.js';
export * as shows from './resources/shows.js';
export * as tracks from './resources/tracks.js';
export * as users from './resources/users.js';
