/**
 * On-disk token store.
 *
 * Persists a single {@link StoredTokens} JSON record at
 * `$SPOTIFY_CLI_CONFIG_DIR/tokens.json` (falling back to
 * `$XDG_CONFIG_HOME/spotify-web-cli/tokens.json` and finally
 * `~/.config/spotify-web-cli/tokens.json`).
 *
 * - Directory mode: `0700`.
 * - File mode: `0600`.
 * - Atomic write: data is first written to `tokens.json.tmp`, chmodded,
 *   then `rename(2)`-ed into place.
 *
 * Token values (access, refresh) are never logged. The only data surfaced
 * to callers is either the full record or `null`.
 *
 * @module auth/token-store
 */

import { constants as fsConstants } from 'node:fs';
import * as fs from 'node:fs/promises';
import * as os from 'node:os';
import * as path from 'node:path';

import { type StoredTokens } from './index.js';

/** Directory permissions for the config directory. */
const CONFIG_DIR_MODE = 0o700;
/** File permissions for the token file. */
const TOKEN_FILE_MODE = 0o600;

/**
 * Resolve the directory that holds the tokens file.
 *
 * Priority:
 *   1. `$SPOTIFY_CLI_CONFIG_DIR` — explicit override, used as-is.
 *   2. `$XDG_CONFIG_HOME/spotify-web-cli` — per the XDG base-directory spec.
 *   3. `~/.config/spotify-web-cli` — canonical fallback.
 */
export function getConfigDir(): string {
  const explicit = process.env.SPOTIFY_CLI_CONFIG_DIR;
  if (explicit && explicit.length > 0) {
    return explicit;
  }
  const xdg = process.env.XDG_CONFIG_HOME;
  if (xdg && xdg.length > 0) {
    return path.join(xdg, 'spotify-web-cli');
  }
  return path.join(os.homedir(), '.config', 'spotify-web-cli');
}

/** Absolute path of the tokens file. */
export function getTokenPath(): string {
  return path.join(getConfigDir(), 'tokens.json');
}

async function ensureConfigDir(dir: string): Promise<void> {
  await fs.mkdir(dir, { recursive: true, mode: CONFIG_DIR_MODE });
  // `mkdir` may ignore the mode bit when the directory already exists or
  // when umask is restrictive. Force the expected mode explicitly.
  await fs.chmod(dir, CONFIG_DIR_MODE);
}

/**
 * Persist `tokens` atomically. Creates the config directory (mode 0700)
 * if missing. The token file is written with mode 0600.
 */
export async function save(tokens: StoredTokens): Promise<void> {
  const dir = getConfigDir();
  await ensureConfigDir(dir);

  const finalPath = path.join(dir, 'tokens.json');
  const tmpPath = `${finalPath}.tmp`;

  const payload = JSON.stringify(tokens, null, 2);

  const handle = await fs.open(tmpPath, 'w', TOKEN_FILE_MODE);
  try {
    await handle.writeFile(payload, 'utf8');
    await handle.chmod(TOKEN_FILE_MODE);
  } finally {
    await handle.close();
  }
  await fs.rename(tmpPath, finalPath);
}

/**
 * Load the tokens record. Returns `null` when the file does not exist;
 * throws `SyntaxError` on malformed JSON and any other filesystem error
 * as-is.
 */
export async function load(): Promise<StoredTokens | null> {
  const tokenPath = getTokenPath();
  let raw: string;
  try {
    raw = await fs.readFile(tokenPath, 'utf8');
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code === 'ENOENT') {
      return null;
    }
    throw err;
  }
  // `JSON.parse` throws SyntaxError on malformed input — deliberately
  // propagated so callers can distinguish "no token" from "bad token".
  const parsed = JSON.parse(raw) as unknown;
  if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
    throw new SyntaxError(`tokens file ${tokenPath} is not a JSON object`);
  }
  return parsed as StoredTokens;
}

/** Delete the tokens file (no-op when it does not exist). */
export async function clear(): Promise<void> {
  const tokenPath = getTokenPath();
  try {
    await fs.unlink(tokenPath);
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code === 'ENOENT') {
      return;
    }
    throw err;
  }
}

/**
 * Internal helper — exposed to tests only. Returns `true` when the
 * caller can read the tokens file (mode 0600 ⇒ owner-readable).
 */
export async function canReadTokenFile(): Promise<boolean> {
  try {
    await fs.access(getTokenPath(), fsConstants.R_OK);
    return true;
  } catch {
    return false;
  }
}
