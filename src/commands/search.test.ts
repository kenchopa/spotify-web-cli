import { Command } from 'commander';
import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  vi,
  type MockInstance,
} from 'vitest';

import { registerSearchCommands } from './search.js';
import * as search from '../resources/search.js';

import type * as httpModule from '../client/http.js';

// The command module calls createHttpClient + the auth token providers; we
// stub both so no real network / token work happens.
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

vi.mock('../resources/search.js', () => ({
  searchForItem: vi.fn(),
}));

function buildProgram(): Command {
  const program = new Command();
  program.exitOverride();
  program
    .option('--format <fmt>')
    .option('--market <code>')
    .option('--limit <n>')
    .option('--offset <n>')
    .option('--app-auth')
    .option('--client-id <id>')
    .option('--client-secret <secret>');
  registerSearchCommands(program);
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

describe('search query', () => {
  it('forwards --type track to searchForItem', async () => {
    const mock = vi.mocked(search.searchForItem);
    mock.mockResolvedValue({ tracks: { items: [] } } as never);
    const program = buildProgram();
    await program.parseAsync(
      ['node', 'spotify', 'search', 'query', 'hello', '--type', 'track'],
      { from: 'node' },
    );
    expect(mock).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({ q: 'hello', type: ['track'] }),
    );
  });

  it('parses multiple --type values (track,artist)', async () => {
    const mock = vi.mocked(search.searchForItem);
    mock.mockResolvedValue({ tracks: { items: [] } } as never);
    const program = buildProgram();
    await program.parseAsync(
      [
        'node',
        'spotify',
        'search',
        'query',
        'hello',
        '--type',
        'track,artist',
      ],
      { from: 'node' },
    );
    expect(mock).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({ q: 'hello', type: ['track', 'artist'] }),
    );
  });

  it('passes limit/offset/market through to searchForItem', async () => {
    const mock = vi.mocked(search.searchForItem);
    mock.mockResolvedValue({ tracks: { items: [] } } as never);
    const program = buildProgram();
    await program.parseAsync(
      [
        'node',
        'spotify',
        'search',
        'query',
        'hello',
        '--type',
        'track',
        '--limit',
        '10',
        '--offset',
        '20',
        '--market',
        'US',
      ],
      { from: 'node' },
    );
    expect(mock).toHaveBeenCalledWith(expect.anything(), {
      q: 'hello',
      type: ['track'],
      market: 'US',
      limit: 10,
      offset: 20,
    });
  });

  it('forwards --include-external audio', async () => {
    const mock = vi.mocked(search.searchForItem);
    mock.mockResolvedValue({ tracks: { items: [] } } as never);
    const program = buildProgram();
    await program.parseAsync(
      [
        'node',
        'spotify',
        'search',
        'query',
        'hello',
        '--type',
        'track',
        '--include-external',
        'audio',
      ],
      { from: 'node' },
    );
    expect(mock).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({
        q: 'hello',
        type: ['track'],
        include_external: 'audio',
      }),
    );
  });

  it('renders JSON to stdout by default', async () => {
    const mock = vi.mocked(search.searchForItem);
    mock.mockResolvedValue({ tracks: { items: [] } } as never);
    const program = buildProgram();
    await program.parseAsync(
      ['node', 'spotify', 'search', 'query', 'hello', '--type', 'track'],
      { from: 'node' },
    );
    expect(captured.stdout).toContain('"tracks"');
    expect(() => {
      JSON.parse(captured.stdout);
    }).not.toThrow();
  });

  it('honors explicit --format json', async () => {
    const mock = vi.mocked(search.searchForItem);
    mock.mockResolvedValue({ tracks: { items: [] } } as never);
    const program = buildProgram();
    await program.parseAsync(
      [
        'node',
        'spotify',
        '--format',
        'json',
        'search',
        'query',
        'hello',
        '--type',
        'track',
      ],
      { from: 'node' },
    );
    expect(() => {
      JSON.parse(captured.stdout);
    }).not.toThrow();
  });

  it('errors when the query positional arg is missing', async () => {
    const program = buildProgram();
    await expect(
      program.parseAsync(
        ['node', 'spotify', 'search', 'query', '--type', 'track'],
        { from: 'node' },
      ),
    ).rejects.toThrow();
    expect(vi.mocked(search.searchForItem)).not.toHaveBeenCalled();
  });
});
