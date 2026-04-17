/**
 * Public auth API surface.
 *
 * Concrete PKCE flow, loopback server, and token-store implementations live in
 * the sibling modules (`oauth.ts`, `client-credentials.ts`, `token-store.ts`,
 * `loopback-server.ts`, `pkce.ts`). This barrel re-exports the pieces that the
 * CLI and library consumers need, keeping the type graph complete without
 * forcing callers to know about the split.
 *
 * @module auth
 */

export type AuthMode = 'user' | 'app';

/**
 * Persisted token record — written to `~/.config/spotify-cli/tokens.json`
 * with mode `0600` in a `0700` directory.
 */
export interface StoredTokens {
  accessToken: string;
  /** Absent for client-credentials (app-only) flows. */
  refreshToken?: string;
  /** Unix epoch milliseconds. */
  expiresAt: number;
  /** Space-separated scope string as returned by Spotify. */
  scope?: string;
  mode: AuthMode;
}

export interface LoginOptions {
  clientId: string;
  scopes: readonly string[];
  /** Default: `http://127.0.0.1:8888/callback`. */
  redirectUri?: string;
  /** Replaceable opener — defaults to launching the platform browser. */
  openBrowser?: (url: string) => Promise<void>;
  /** Default: `8888`. */
  port?: number;
  /** Default: `120_000` (2 minutes). */
  timeoutMs?: number;
  /** Injected for tests. Defaults to `globalThis.fetch`. */
  fetch?: typeof globalThis.fetch;
  /** Injected for tests — monotonic clock source in ms. Defaults to `Date.now`. */
  now?: () => number;
}

export interface AuthStatus {
  mode: AuthMode | null;
  authenticated: boolean;
  /** Unix epoch milliseconds, or `null` when not logged in. */
  expiresAt: number | null;
  scopes: string[];
}

export {
  createUserTokenProvider,
  login,
  logout,
  status,
  type UserTokenProviderOptions,
} from './oauth.js';

export {
  createAppTokenProvider,
  type AppTokenProviderOptions,
} from './client-credentials.js';
