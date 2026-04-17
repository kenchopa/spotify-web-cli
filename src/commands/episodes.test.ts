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

import { registerEpisodesCommands } from './episodes.js';
import * as episodes from '../resources/episodes.js';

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

vi.mock('../resources/episodes.js', () => ({
  getEpisode: vi.fn(),
  getSeveralEpisodes: vi.fn(),
  getUsersSavedEpisodes: vi.fn(),
  saveEpisodesForCurrentUser: vi.fn(),
  removeUsersSavedEpisodes: vi.fn(),
  checkUsersSavedEpisodes: vi.fn(),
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
  registerEpisodesCommands(program);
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

describe('episodes get', () => {
  it('calls episodes.getEpisode with id + market', async () => {
    const mock = vi.mocked(episodes.getEpisode);
    mock.mockResolvedValue({ id: 'ep1', name: 'Foo' } as never);
    const program = buildProgram();
    await program.parseAsync(
      ['node', 'spotify', 'episodes', 'get', 'ep1', '--market', 'US'],
      { from: 'node' },
    );
    expect(mock).toHaveBeenCalledWith(expect.anything(), {
      id: 'ep1',
      market: 'US',
    });
    expect(captured.stdout).toContain('ep1');
  });

  it('omits market when flag not passed', async () => {
    const mock = vi.mocked(episodes.getEpisode);
    mock.mockResolvedValue({ id: 'ep2' } as never);
    const program = buildProgram();
    await program.parseAsync(['node', 'spotify', 'episodes', 'get', 'ep2'], {
      from: 'node',
    });
    expect(mock).toHaveBeenCalledWith(expect.anything(), { id: 'ep2' });
  });
});

describe('episodes get-several', () => {
  it('splits comma-separated ids', async () => {
    const mock = vi.mocked(episodes.getSeveralEpisodes);
    mock.mockResolvedValue({ episodes: [] });
    const program = buildProgram();
    await program.parseAsync(
      ['node', 'spotify', 'episodes', 'get-several', '--ids', 'a,b,c'],
      { from: 'node' },
    );
    expect(mock).toHaveBeenCalledWith(expect.anything(), {
      ids: ['a', 'b', 'c'],
    });
  });
});

describe('episodes saved', () => {
  it('parses limit/offset/market from globals', async () => {
    const mock = vi.mocked(episodes.getUsersSavedEpisodes);
    mock.mockResolvedValue({ items: [] } as never);
    const program = buildProgram();
    await program.parseAsync(
      [
        'node',
        'spotify',
        '--market',
        'BE',
        '--limit',
        '10',
        '--offset',
        '5',
        'episodes',
        'saved',
      ],
      { from: 'node' },
    );
    expect(mock).toHaveBeenCalledWith(expect.anything(), {
      market: 'BE',
      limit: 10,
      offset: 5,
    });
  });
});

describe('episodes save', () => {
  it('sends ids and prints ok', async () => {
    const mock = vi.mocked(episodes.saveEpisodesForCurrentUser);
    mock.mockResolvedValue(undefined);
    const program = buildProgram();
    await program.parseAsync(
      ['node', 'spotify', 'episodes', 'save', '--ids', 'e1,e2'],
      { from: 'node' },
    );
    expect(mock).toHaveBeenCalledWith(expect.anything(), {
      ids: ['e1', 'e2'],
    });
    expect(captured.stdout).toContain('ok');
  });
});

describe('episodes unsave', () => {
  it('sends ids', async () => {
    const mock = vi.mocked(episodes.removeUsersSavedEpisodes);
    mock.mockResolvedValue(undefined);
    const program = buildProgram();
    await program.parseAsync(
      ['node', 'spotify', 'episodes', 'unsave', '--ids', 'e1'],
      { from: 'node' },
    );
    expect(mock).toHaveBeenCalledWith(expect.anything(), { ids: ['e1'] });
  });
});

describe('episodes saved-contains', () => {
  it('sends ids and prints boolean array', async () => {
    const mock = vi.mocked(episodes.checkUsersSavedEpisodes);
    mock.mockResolvedValue([true, false]);
    const program = buildProgram();
    await program.parseAsync(
      ['node', 'spotify', 'episodes', 'saved-contains', '--ids', 'e1,e2'],
      { from: 'node' },
    );
    expect(mock).toHaveBeenCalledWith(expect.anything(), {
      ids: ['e1', 'e2'],
    });
    expect(captured.stdout).toContain('true');
  });
});

describe('episodes command — format routing', () => {
  it('honors --format json (default) pretty output', async () => {
    const mock = vi.mocked(episodes.getEpisode);
    mock.mockResolvedValue({ id: 'ep1' } as never);
    const program = buildProgram();
    await program.parseAsync(['node', 'spotify', 'episodes', 'get', 'ep1'], {
      from: 'node',
    });
    expect(captured.stdout).toContain('"id"');
  });
});

describe('episodes command — --app-auth selects app token provider', () => {
  it('routes through createAppTokenProvider when --app-auth is set', async () => {
    const mock = vi.mocked(episodes.getEpisode);
    mock.mockResolvedValue({ id: 'ep1' } as never);
    const authMod = await import('../auth/index.js');
    const program = buildProgram();
    await program.parseAsync(
      [
        'node',
        'spotify',
        '--app-auth',
        '--client-id',
        'cid',
        '--client-secret',
        'sec',
        'episodes',
        'get',
        'ep1',
      ],
      { from: 'node' },
    );
    expect(authMod.createAppTokenProvider).toHaveBeenCalledWith({
      clientId: 'cid',
      clientSecret: 'sec',
    });
  });
});
