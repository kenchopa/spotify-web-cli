/**
 * Unit tests for the on-disk token store.
 *
 * Each test uses a unique temp directory rooted under `os.tmpdir()` so the
 * assertions never touch a developer's real `~/.config/spotify-web-cli` file.
 * `XDG_CONFIG_HOME` is set before each test so `getConfigDir()` resolves
 * inside the sandbox, and `SPOTIFY_CLI_CONFIG_DIR` is deliberately cleared
 * (it would take precedence otherwise).
 *
 * `node:fs/promises.rename` is swapped for each atomic-write test through a
 * `vi.mock`-installed indirection layer. ESM namespace bindings are frozen,
 * so the production code ends up calling our intercepting wrapper which
 * defers to the real implementation by default and can be overridden inside
 * individual tests via `renameOverride.fn`.
 */

import { randomUUID } from 'node:crypto';
import * as os from 'node:os';
import * as path from 'node:path';

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { StoredTokens } from './index.js';
import type { Stats } from 'node:fs';
import type * as FsPromises from 'node:fs/promises';

/** Runtime-swappable `rename()` implementation. `null` means "pass-through". */
interface RenameOverride {
  fn: ((src: string | Buffer | URL, dest: string | Buffer | URL) => Promise<void>) | null;
}
const renameOverride: RenameOverride = { fn: null };

vi.mock('node:fs/promises', async () => {
  const actual = await vi.importActual<typeof FsPromises>('node:fs/promises');
  return {
    ...actual,
    rename: (src: string | Buffer | URL, dest: string | Buffer | URL) => {
      if (renameOverride.fn) {
        return renameOverride.fn(src, dest);
      }
      return actual.rename(src, dest);
    },
  };
});

// Import after the mock is declared so the mocked module is what's resolved.
const fs = await import('node:fs/promises');
const { canReadTokenFile, clear, getConfigDir, getTokenPath, load, save } =
  await import('./token-store.js');

const SAVED_ENV: Record<string, string | undefined> = {};

function snapshotEnv(): void {
  SAVED_ENV.XDG_CONFIG_HOME = process.env.XDG_CONFIG_HOME;
  SAVED_ENV.SPOTIFY_CLI_CONFIG_DIR = process.env.SPOTIFY_CLI_CONFIG_DIR;
}

function restoreEnv(): void {
  if (SAVED_ENV.XDG_CONFIG_HOME === undefined) {
    delete process.env.XDG_CONFIG_HOME;
  } else {
    process.env.XDG_CONFIG_HOME = SAVED_ENV.XDG_CONFIG_HOME;
  }
  if (SAVED_ENV.SPOTIFY_CLI_CONFIG_DIR === undefined) {
    delete process.env.SPOTIFY_CLI_CONFIG_DIR;
  } else {
    process.env.SPOTIFY_CLI_CONFIG_DIR = SAVED_ENV.SPOTIFY_CLI_CONFIG_DIR;
  }
}

let tmpRoot: string;

const userTokens: StoredTokens = {
  accessToken: 'access-token-value',
  refreshToken: 'refresh-token-value',
  expiresAt: 1_700_000_000_000,
  scope: 'playlist-read user-read-private',
  mode: 'user',
};

beforeEach(async () => {
  snapshotEnv();
  delete process.env.SPOTIFY_CLI_CONFIG_DIR;
  tmpRoot = path.join(os.tmpdir(), `spotify-web-cli-test-${randomUUID()}`);
  process.env.XDG_CONFIG_HOME = tmpRoot;
  await fs.mkdir(tmpRoot, { recursive: true });
  renameOverride.fn = null;
});

afterEach(async () => {
  restoreEnv();
  renameOverride.fn = null;
  vi.restoreAllMocks();
  await fs.rm(tmpRoot, { recursive: true, force: true });
});

describe('getConfigDir / getTokenPath', () => {
  it('prefers SPOTIFY_CLI_CONFIG_DIR when set', () => {
    process.env.SPOTIFY_CLI_CONFIG_DIR = '/tmp/explicit-override';
    expect(getConfigDir()).toBe('/tmp/explicit-override');
    expect(getTokenPath()).toBe(path.join('/tmp/explicit-override', 'tokens.json'));
  });

  it('falls back to $XDG_CONFIG_HOME/spotify-web-cli', () => {
    const dir = getConfigDir();
    expect(dir).toBe(path.join(tmpRoot, 'spotify-web-cli'));
    expect(getTokenPath()).toBe(path.join(dir, 'tokens.json'));
  });

  it('falls back to ~/.config/spotify-web-cli when neither env var is set', () => {
    delete process.env.XDG_CONFIG_HOME;
    delete process.env.SPOTIFY_CLI_CONFIG_DIR;
    expect(getConfigDir()).toBe(path.join(os.homedir(), '.config', 'spotify-web-cli'));
  });
});

describe('save + load round-trip', () => {
  it('persists tokens and reads the same object back', async () => {
    await save(userTokens);
    const loaded = await load();
    expect(loaded).toEqual(userTokens);
  });

  it('creates the token file under the resolved config directory', async () => {
    await save(userTokens);
    const stat: Stats = await fs.stat(getTokenPath());
    expect(stat.isFile()).toBe(true);
  });

  it('supports an overwrite (second save replaces the first payload)', async () => {
    await save(userTokens);
    const replacement: StoredTokens = {
      ...userTokens,
      accessToken: 'new-access-token',
      expiresAt: userTokens.expiresAt + 1_000,
    };
    await save(replacement);
    const loaded = await load();
    expect(loaded).toEqual(replacement);
  });

  it('stores an app-mode token without a refreshToken field', async () => {
    const appTokens: StoredTokens = {
      accessToken: 'app-access',
      expiresAt: 1_700_000_000_000,
      mode: 'app',
    };
    await save(appTokens);
    const loaded = await load();
    expect(loaded).toEqual(appTokens);
    expect(loaded && 'refreshToken' in loaded).toBe(false);
  });
});

describe('file-system permissions', () => {
  it('writes the token file with mode 0600', async () => {
    await save(userTokens);
    const stat = await fs.stat(getTokenPath());
    expect(stat.mode & 0o777).toBe(0o600);
  });

  it('creates the config directory with mode 0700', async () => {
    await save(userTokens);
    const stat = await fs.stat(getConfigDir());
    expect(stat.mode & 0o777).toBe(0o700);
  });

  it('re-chmods an existing config directory to 0700', async () => {
    // Simulate a directory that already exists with a wider mode.
    const dir = getConfigDir();
    await fs.mkdir(dir, { recursive: true, mode: 0o755 });
    await fs.chmod(dir, 0o755);
    await save(userTokens);
    const stat = await fs.stat(dir);
    expect(stat.mode & 0o777).toBe(0o700);
  });

  it('canReadTokenFile reports true after a successful save', async () => {
    await save(userTokens);
    expect(await canReadTokenFile()).toBe(true);
  });

  it('canReadTokenFile reports false when the file is missing', async () => {
    expect(await canReadTokenFile()).toBe(false);
  });
});

describe('load behaviour', () => {
  it('returns null when the token file does not exist', async () => {
    const loaded = await load();
    expect(loaded).toBeNull();
  });

  it('throws a SyntaxError when the token file contains invalid JSON', async () => {
    const tokenPath = getTokenPath();
    await fs.mkdir(path.dirname(tokenPath), { recursive: true });
    await fs.writeFile(tokenPath, '{ not json }', 'utf8');
    await expect(load()).rejects.toThrow(SyntaxError);
  });

  it('throws a SyntaxError when the token file is a JSON array', async () => {
    const tokenPath = getTokenPath();
    await fs.mkdir(path.dirname(tokenPath), { recursive: true });
    await fs.writeFile(tokenPath, '[]', 'utf8');
    await expect(load()).rejects.toThrow(SyntaxError);
  });
});

describe('clear', () => {
  it('removes the file so load() then returns null', async () => {
    await save(userTokens);
    await clear();
    expect(await load()).toBeNull();
  });

  it('is a no-op when the file does not exist', async () => {
    // Should not throw.
    await expect(clear()).resolves.toBeUndefined();
  });
});

describe('atomic write guarantee', () => {
  it('leaves the original tokens.json intact when rename() fails mid-save', async () => {
    // Seed the directory with a valid baseline record.
    await save(userTokens);
    const tokenPath = getTokenPath();
    const baselineRaw = await fs.readFile(tokenPath, 'utf8');

    let renameCalls = 0;
    renameOverride.fn = () => {
      renameCalls += 1;
      return Promise.reject(new Error('simulated crash during rename'));
    };

    try {
      const replacement: StoredTokens = {
        ...userTokens,
        accessToken: 'corrupted-half-written-token',
      };
      await expect(save(replacement)).rejects.toThrow(/simulated crash/u);
      expect(renameCalls).toBe(1);
    } finally {
      renameOverride.fn = null;
    }

    // Clean up the half-written .tmp sibling if save() left one behind; the
    // production code surfaces the failure up the stack without unlinking.
    await fs.rm(`${tokenPath}.tmp`, { force: true });

    // Original contents still load cleanly.
    const reloaded = await load();
    expect(reloaded).toEqual(userTokens);
    const afterRaw = await fs.readFile(tokenPath, 'utf8');
    expect(afterRaw).toBe(baselineRaw);
  });

  it('writes to a .tmp sibling before renaming into place', async () => {
    const tokenPath = getTokenPath();
    const seen: [string, string][] = [];
    renameOverride.fn = (src, dest) => {
      seen.push([String(src), String(dest)]);
      // Delegate to the real rename so the file actually lands on disk.
      renameOverride.fn = null;
      return fs.rename(src, dest);
    };

    try {
      await save(userTokens);
    } finally {
      renameOverride.fn = null;
    }

    expect(seen).toHaveLength(1);
    const [src, dest] = seen[0] ?? ['', ''];
    expect(src).toBe(`${tokenPath}.tmp`);
    expect(dest).toBe(tokenPath);
  });
});
