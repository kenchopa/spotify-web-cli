import { Command } from 'commander';
import { afterEach, beforeEach, describe, expect, it, vi, type MockInstance } from 'vitest';

import { registerMarketsCommands } from './markets.js';
import * as markets from '../resources/markets.js';

import type * as httpModule from '../client/http.js';

vi.mock('../auth/index.js', () => ({
  createUserTokenProvider: vi.fn(() => ({
    getAccessToken: vi.fn(),
    refresh: vi.fn(),
  })),
  createAppTokenProvider: vi.fn(() => ({
    getAccessToken: vi.fn(),
    refresh: vi.fn(),
  })),
}));

vi.mock('../client/http.js', async (importOriginal) => {
  const actual = await importOriginal<typeof httpModule>();
  return {
    ...actual,
    createHttpClient: vi.fn(() => ({
      get: vi.fn(),
      post: vi.fn(),
      put: vi.fn(),
      delete: vi.fn(),
      request: vi.fn(),
    })),
  };
});

vi.mock('../resources/markets.js', () => ({
  getAvailableMarkets: vi.fn(),
}));

function buildProgram(): Command {
  const program = new Command();
  program.exitOverride();
  program
    .option('--format <fmt>')
    .option('--app-auth')
    .option('--client-id <id>')
    .option('--client-secret <secret>');
  registerMarketsCommands(program);
  return program;
}

const captured: { stdout: string } = { stdout: '' };
let writeSpy: MockInstance;

beforeEach(() => {
  captured.stdout = '';
  writeSpy = vi
    .spyOn(process.stdout, 'write')
    .mockImplementation(((chunk: string | Uint8Array): boolean => {
      captured.stdout +=
        typeof chunk === 'string' ? chunk : Buffer.from(chunk).toString('utf8');
      return true;
    }) as typeof process.stdout.write);
});

afterEach(() => {
  writeSpy.mockRestore();
  vi.clearAllMocks();
});

describe('markets list', () => {
  it('calls markets.getAvailableMarkets and prints JSON', async () => {
    const mock = vi.mocked(markets.getAvailableMarkets);
    mock.mockResolvedValue({ markets: ['US', 'BE'] });
    const program = buildProgram();
    await program.parseAsync(['node', 'spotify', 'markets', 'list'], {
      from: 'node',
    });
    expect(mock).toHaveBeenCalled();
    expect(captured.stdout).toContain('US');
    expect(captured.stdout).toContain('BE');
  });

  it('defaults to app-auth (no --app-auth flag required)', async () => {
    const mock = vi.mocked(markets.getAvailableMarkets);
    mock.mockResolvedValue({ markets: [] });
    const authMod = await import('../auth/index.js');
    const program = buildProgram();
    await program.parseAsync(
      [
        'node',
        'spotify',
        '--client-id',
        'cid',
        '--client-secret',
        'sec',
        'markets',
        'list',
      ],
      { from: 'node' },
    );
    expect(authMod.createAppTokenProvider).toHaveBeenCalledWith({
      clientId: 'cid',
      clientSecret: 'sec',
    });
    expect(authMod.createUserTokenProvider).not.toHaveBeenCalled();
  });

  it('uses app-auth when client id + secret come from env vars only', async () => {
    const mock = vi.mocked(markets.getAvailableMarkets);
    mock.mockResolvedValue({ markets: [] });
    const authMod = await import('../auth/index.js');
    const savedId = process.env.SPOTIFY_CLIENT_ID;
    const savedSec = process.env.SPOTIFY_CLIENT_SECRET;
    process.env.SPOTIFY_CLIENT_ID = 'env-cid';
    process.env.SPOTIFY_CLIENT_SECRET = 'env-sec';
    try {
      const program = buildProgram();
      await program.parseAsync(['node', 'spotify', 'markets', 'list'], {
        from: 'node',
      });
      expect(authMod.createAppTokenProvider).toHaveBeenCalledWith({
        clientId: 'env-cid',
        clientSecret: 'env-sec',
      });
      expect(authMod.createUserTokenProvider).not.toHaveBeenCalled();
    } finally {
      if (savedId === undefined) delete process.env.SPOTIFY_CLIENT_ID;
      else process.env.SPOTIFY_CLIENT_ID = savedId;
      if (savedSec === undefined) delete process.env.SPOTIFY_CLIENT_SECRET;
      else process.env.SPOTIFY_CLIENT_SECRET = savedSec;
    }
  });

  it('falls back to user-auth when no client secret is configured', async () => {
    const mock = vi.mocked(markets.getAvailableMarkets);
    mock.mockResolvedValue({ markets: [] });
    const authMod = await import('../auth/index.js');
    const savedId = process.env.SPOTIFY_CLIENT_ID;
    const savedSec = process.env.SPOTIFY_CLIENT_SECRET;
    process.env.SPOTIFY_CLIENT_ID = 'env-cid';
    delete process.env.SPOTIFY_CLIENT_SECRET;
    try {
      const program = buildProgram();
      await program.parseAsync(['node', 'spotify', 'markets', 'list'], {
        from: 'node',
      });
      expect(authMod.createUserTokenProvider).toHaveBeenCalledWith({
        clientId: 'env-cid',
      });
      expect(authMod.createAppTokenProvider).not.toHaveBeenCalled();
    } finally {
      if (savedId === undefined) delete process.env.SPOTIFY_CLIENT_ID;
      else process.env.SPOTIFY_CLIENT_ID = savedId;
      if (savedSec !== undefined) process.env.SPOTIFY_CLIENT_SECRET = savedSec;
    }
  });
});
