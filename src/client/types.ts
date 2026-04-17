/**
 * Shared primitive types used by every resource module.
 *
 * These mirror the object shapes documented in `docs/api/<group>.md`. Fields
 * only — no methods. Resource modules extend / alias these interfaces.
 *
 * @module client/types
 */

// ---------------------------------------------------------------------------
// Branded / opaque primitives
// ---------------------------------------------------------------------------

declare const __brand: unique symbol;
type Brand<T, B> = T & { readonly [__brand]: B };

/**
 * ISO 3166-1 alpha-2 uppercase country code (e.g. `"US"`, `"GB"`, `"BE"`).
 *
 * Modeled as a branded string so callers must go through a validator if they
 * want to convert a raw string into a {@link Market}. The CLI layer is free
 * to cast after its own validation.
 */
export type Market = Brand<string, 'Market'>;

/**
 * Spotify base62 ID (typically 22 chars). Opaque — do not build URIs by
 * string concatenation; use the `uri` field on response objects instead.
 */
export type SpotifyId = Brand<string, 'SpotifyId'>;

/**
 * Spotify URI — e.g. `"spotify:track:4iV5W9uYEdYUVa79Axb7Rh"`.
 */
export type SpotifyUri = Brand<string, 'SpotifyUri'>;

/**
 * Release date precision reported by Spotify alongside a release_date string.
 */
export type ReleaseDatePrecision = 'year' | 'month' | 'day';

// ---------------------------------------------------------------------------
// Shared value objects
// ---------------------------------------------------------------------------

export interface ExternalUrls {
  spotify: string;
  /** Other URL providers Spotify may add. */
  [provider: string]: string | undefined;
}

export interface ExternalIds {
  isrc?: string;
  ean?: string;
  upc?: string;
}

export interface Image {
  url: string;
  height: number | null;
  width: number | null;
}

export interface Followers {
  href: string | null;
  total: number;
}

export interface Restrictions {
  reason: string;
}

export interface Copyright {
  text: string;
  type: 'C' | 'P';
}

export interface ResumePointObject {
  fully_played: boolean;
  resume_position_ms: number;
}

// ---------------------------------------------------------------------------
// Paging
// ---------------------------------------------------------------------------

export interface Paging<T> {
  href: string;
  items: T[];
  limit: number;
  next: string | null;
  offset: number;
  previous: string | null;
  total: number;
}

export interface CursorPaging<T> {
  href: string;
  items: T[];
  limit: number;
  next: string | null;
  cursors: {
    after?: string;
    before?: string;
  };
  total?: number;
}

// ---------------------------------------------------------------------------
// Common request option shapes
// ---------------------------------------------------------------------------

export interface ListOptions {
  market?: Market;
  limit?: number;
  offset?: number;
}

export interface CursorListOptions {
  after?: string;
  before?: string;
  limit?: number;
}

// ---------------------------------------------------------------------------
// Artists
// ---------------------------------------------------------------------------

export interface SimplifiedArtistObject {
  external_urls: ExternalUrls;
  href: string;
  id: string;
  name: string;
  type: 'artist';
  uri: string;
}

export interface ArtistObject extends SimplifiedArtistObject {
  followers: Followers;
  genres: string[];
  images: Image[];
  popularity: number;
}

// ---------------------------------------------------------------------------
// Albums
// ---------------------------------------------------------------------------

export type AlbumType = 'album' | 'single' | 'compilation';
export type AlbumGroup = 'album' | 'single' | 'compilation' | 'appears_on';

export interface SimplifiedAlbumObject {
  album_type: AlbumType;
  /** Present on responses returned from `/artists/{id}/albums`. */
  album_group?: AlbumGroup;
  total_tracks: number;
  available_markets?: string[];
  external_urls: ExternalUrls;
  href: string;
  id: string;
  images: Image[];
  name: string;
  release_date: string;
  release_date_precision: ReleaseDatePrecision;
  restrictions?: Restrictions;
  type: 'album';
  uri: string;
  artists: SimplifiedArtistObject[];
}

export interface AlbumObject extends SimplifiedAlbumObject {
  tracks: Paging<SimplifiedTrackObject>;
  copyrights: Copyright[];
  external_ids: ExternalIds;
  genres: string[];
  label: string;
  popularity: number;
}

// ---------------------------------------------------------------------------
// Tracks
// ---------------------------------------------------------------------------

export interface LinkedTrackObject {
  external_urls: ExternalUrls;
  href: string;
  id: string;
  type: 'track';
  uri: string;
}

export interface SimplifiedTrackObject {
  artists: SimplifiedArtistObject[];
  available_markets?: string[];
  disc_number: number;
  duration_ms: number;
  explicit: boolean;
  external_urls: ExternalUrls;
  href: string;
  id: string;
  is_playable?: boolean;
  linked_from?: LinkedTrackObject;
  restrictions?: Restrictions;
  name: string;
  /** @deprecated Spotify has stopped populating the 30-second preview URL. Treat as always nullable. */
  preview_url: string | null;
  track_number: number;
  type: 'track';
  uri: string;
  is_local: boolean;
}

export interface TrackObject extends SimplifiedTrackObject {
  album: SimplifiedAlbumObject;
  external_ids: ExternalIds;
  popularity: number;
}

// ---------------------------------------------------------------------------
// Shows & Episodes
// ---------------------------------------------------------------------------

export interface SimplifiedShowObject {
  available_markets: string[];
  copyrights: Copyright[];
  description: string;
  html_description: string;
  explicit: boolean;
  external_urls: ExternalUrls;
  href: string;
  id: string;
  images: Image[];
  is_externally_hosted: boolean;
  languages: string[];
  media_type: string;
  name: string;
  publisher: string;
  type: 'show';
  uri: string;
  total_episodes: number;
}

export interface ShowObject extends SimplifiedShowObject {
  episodes: Paging<SimplifiedEpisodeObject>;
}

export interface SimplifiedEpisodeObject {
  /** @deprecated Spotify no longer populates new episode preview URLs. */
  audio_preview_url: string | null;
  description: string;
  html_description: string;
  duration_ms: number;
  explicit: boolean;
  external_urls: ExternalUrls;
  href: string;
  id: string;
  images: Image[];
  is_externally_hosted: boolean;
  is_playable: boolean;
  /** @deprecated Use `languages`. */
  language?: string;
  languages: string[];
  name: string;
  release_date: string;
  release_date_precision: ReleaseDatePrecision;
  resume_point?: ResumePointObject;
  type: 'episode';
  uri: string;
  restrictions?: Restrictions;
}

export interface EpisodeObject extends SimplifiedEpisodeObject {
  show: SimplifiedShowObject;
}

// ---------------------------------------------------------------------------
// Audiobooks & Chapters
// ---------------------------------------------------------------------------

export interface AuthorObject {
  name: string;
}

export interface NarratorObject {
  name: string;
}

export interface SimplifiedAudiobookObject {
  authors: AuthorObject[];
  available_markets: string[];
  copyrights: Copyright[];
  description: string;
  html_description: string;
  edition?: string;
  explicit: boolean;
  external_urls: ExternalUrls;
  href: string;
  id: string;
  images: Image[];
  languages: string[];
  media_type: string;
  name: string;
  narrators: NarratorObject[];
  publisher: string;
  type: 'audiobook';
  uri: string;
  total_chapters: number;
}

export interface AudiobookObject extends SimplifiedAudiobookObject {
  chapters: Paging<SimplifiedChapterObject>;
}

export interface SimplifiedChapterObject {
  /** @deprecated Spotify no longer populates chapter preview URLs. */
  audio_preview_url: string | null;
  available_markets?: string[];
  chapter_number: number;
  description: string;
  html_description: string;
  duration_ms: number;
  explicit: boolean;
  external_urls: ExternalUrls;
  href: string;
  id: string;
  images: Image[];
  is_playable: boolean;
  languages: string[];
  name: string;
  release_date: string;
  release_date_precision: ReleaseDatePrecision;
  resume_point?: ResumePointObject;
  type: 'episode';
  uri: string;
  restrictions?: Restrictions;
}

export interface ChapterObject extends SimplifiedChapterObject {
  audiobook: SimplifiedAudiobookObject;
}

// ---------------------------------------------------------------------------
// Playlists
// ---------------------------------------------------------------------------

export interface PlaylistOwnerObject {
  external_urls: ExternalUrls;
  followers?: Followers;
  href: string;
  id: string;
  type: 'user';
  uri: string;
  display_name: string | null;
}

export interface PlaylistTrackObject {
  added_at: string | null;
  added_by: PlaylistOwnerObject | null;
  is_local: boolean;
  track: TrackObject | EpisodeObject | null;
}

export interface SimplifiedPlaylistObject {
  collaborative: boolean;
  description: string | null;
  external_urls: ExternalUrls;
  href: string;
  id: string;
  images: Image[];
  name: string;
  owner: PlaylistOwnerObject;
  public: boolean | null;
  snapshot_id: string;
  /** Simplified form returns a tracks stub with just href + total. */
  tracks: { href: string; total: number } | null;
  type: 'playlist';
  uri: string;
}

export interface PlaylistObject extends Omit<SimplifiedPlaylistObject, 'tracks'> {
  followers: Followers;
  tracks: Paging<PlaylistTrackObject>;
}

// ---------------------------------------------------------------------------
// Saved envelopes (library items decorated with added_at)
// ---------------------------------------------------------------------------

export interface SavedAlbumObject {
  added_at: string;
  album: AlbumObject;
}

export interface SavedTrackObject {
  added_at: string;
  track: TrackObject;
}

export interface SavedEpisodeObject {
  added_at: string;
  episode: EpisodeObject;
}

export interface SavedShowObject {
  added_at: string;
  show: SimplifiedShowObject;
}

// ---------------------------------------------------------------------------
// Categories (browse)
// ---------------------------------------------------------------------------

export interface CategoryObject {
  href: string;
  icons: Image[];
  id: string;
  name: string;
}

// ---------------------------------------------------------------------------
// Players & devices
// ---------------------------------------------------------------------------

export type DeviceType =
  | 'Computer'
  | 'Tablet'
  | 'Smartphone'
  | 'Speaker'
  | 'TV'
  | 'AVR'
  | 'STB'
  | 'AudioDongle'
  | 'GameConsole'
  | 'CastVideo'
  | 'CastAudio'
  | 'Automobile'
  | 'Unknown'
  | (string & {});

export interface DeviceObject {
  id: string | null;
  is_active: boolean;
  is_private_session: boolean;
  is_restricted: boolean;
  name: string;
  type: DeviceType;
  volume_percent: number | null;
  supports_volume: boolean;
}

export type RepeatState = 'off' | 'track' | 'context';

export type CurrentlyPlayingType = 'track' | 'episode' | 'ad' | 'unknown';

export interface ContextObject {
  type: 'artist' | 'playlist' | 'album' | 'show';
  href: string;
  external_urls: ExternalUrls;
  uri: string;
}

export interface DisallowsObject {
  interrupting_playback?: boolean;
  pausing?: boolean;
  resuming?: boolean;
  seeking?: boolean;
  skipping_next?: boolean;
  skipping_prev?: boolean;
  toggling_repeat_context?: boolean;
  toggling_shuffle?: boolean;
  toggling_repeat_track?: boolean;
  transferring_playback?: boolean;
}

export interface ActionsObject {
  disallows: DisallowsObject;
}

export interface PlaybackStateObject {
  device: DeviceObject;
  repeat_state: RepeatState;
  shuffle_state: boolean;
  context: ContextObject | null;
  timestamp: number;
  progress_ms: number | null;
  is_playing: boolean;
  item: TrackObject | EpisodeObject | null;
  currently_playing_type: CurrentlyPlayingType;
  actions: ActionsObject;
}

export interface CurrentlyPlayingObject {
  device?: DeviceObject;
  context: ContextObject | null;
  timestamp: number;
  progress_ms: number | null;
  is_playing: boolean;
  item: TrackObject | EpisodeObject | null;
  currently_playing_type: CurrentlyPlayingType;
  actions: ActionsObject;
}

export interface QueueObject {
  currently_playing: TrackObject | EpisodeObject | null;
  queue: (TrackObject | EpisodeObject)[];
}

export interface PlayHistoryObject {
  track: TrackObject;
  played_at: string;
  context: ContextObject | null;
}

// ---------------------------------------------------------------------------
// Users
// ---------------------------------------------------------------------------

export interface ExplicitContentSettings {
  filter_enabled: boolean;
  filter_locked: boolean;
}

export interface PublicUserObject {
  display_name: string | null;
  external_urls: ExternalUrls;
  /** @deprecated Follower counts on public profiles are no longer surfaced. */
  followers?: Followers;
  href: string;
  id: string;
  images?: Image[];
  type: 'user';
  uri: string;
}

export interface PrivateUserObject extends PublicUserObject {
  /** @deprecated Use authorization server claims instead. */
  country?: string;
  /** @deprecated Use `user-read-email` carefully; Spotify is phasing this out. */
  email?: string;
  explicit_content?: ExplicitContentSettings;
  /** @deprecated Reported but being phased out. */
  product?: 'premium' | 'free' | 'open';
}
