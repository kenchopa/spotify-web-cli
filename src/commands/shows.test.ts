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

import { registerShowsCommands } from './shows.js';
import * as shows from '../resources/shows.js';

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

vi.mock('../resources/shows.js', () => ({
  getShow: vi.fn(),
  getSeveralShows: vi.fn(),
  getShowEpisodes: vi.fn(),
  getUsersSavedShows: vi.fn(),
  saveShowsForCurrentUser: vi.fn(),
  removeUsersSavedShows: vi.fn(),
  checkUsersSavedShows: vi.fn(),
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
  registerShowsCommands(program);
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

describe('shows get', () => {
  it('calls shows.getShow with id and market', async () => {
    const mock = vi.mocked(shows.getShow);
    mock.mockResolvedValue({ id: 's1' } as never);
    const program = buildProgram();
    await program.parseAsync(
      ['node', 'spotify', 'shows', 'get', 's1', '--market', 'US'],
      { from: 'node' },
    );
    expect(mock).toHaveBeenCalledWith(expect.anything(), {
      id: 's1',
      market: 'US',
    });
    expect(captured.stdout).toContain('s1');
  });

  it('omits market when flag not passed', async () => {
    const mock = vi.mocked(shows.getShow);
    mock.mockResolvedValue({ id: 's1' } as never);
    const program = buildProgram();
    await program.parseAsync(['node', 'spotify', 'shows', 'get', 's1'], {
      from: 'node',
    });
    expect(mock).toHaveBeenCalledWith(expect.anything(), { id: 's1' });
  });
});

describe('shows get-several', () => {
  it('splits comma-separated ids', async () => {
    const mock = vi.mocked(shows.getSeveralShows);
    mock.mockResolvedValue({ shows: [] });
    const program = buildProgram();
    await program.parseAsync(
      ['node', 'spotify', 'shows', 'get-several', '--ids', 'a,b,c'],
      { from: 'node' },
    );
    expect(mock).toHaveBeenCalledWith(expect.anything(), {
      ids: ['a', 'b', 'c'],
    });
  });
});

describe('shows episodes', () => {
  it('forwards pagination and market to getShowEpisodes', async () => {
    const mock = vi.mocked(shows.getShowEpisodes);
    mock.mockResolvedValue({ items: [] } as never);
    const program = buildProgram();
    await program.parseAsync(
      [
        'node',
        'spotify',
        'shows',
        'episodes',
        's1',
        '--market',
        'US',
        '--limit',
        '10',
        '--offset',
        '5',
      ],
      { from: 'node' },
    );
    expect(mock).toHaveBeenCalledWith(expect.anything(), {
      id: 's1',
      market: 'US',
      limit: 10,
      offset: 5,
    });
  });
});

describe('shows saved', () => {
  it('forwards pagination globals to getUsersSavedShows', async () => {
    const mock = vi.mocked(shows.getUsersSavedShows);
    mock.mockResolvedValue({ items: [] } as never);
    const program = buildProgram();
    await program.parseAsync(
      [
        'node',
        'spotify',
        '--limit',
        '10',
        '--offset',
        '5',
        'shows',
        'saved',
      ],
      { from: 'node' },
    );
    expect(mock).toHaveBeenCalledWith(expect.anything(), {
      limit: 10,
      offset: 5,
    });
  });
});

describe('shows save', () => {
  it('sends ids and prints ok', async () => {
    const mock = vi.mocked(shows.saveShowsForCurrentUser);
    mock.mockResolvedValue(undefined);
    const program = buildProgram();
    await program.parseAsync(
      ['node', 'spotify', 'shows', 'save', '--ids', 'a,b'],
      { from: 'node' },
    );
    expect(mock).toHaveBeenCalledWith(expect.anything(), {
      ids: ['a', 'b'],
    });
    expect(captured.stdout).toContain('ok');
  });
});

describe('shows unsave', () => {
  it('sends ids to removeUsersSavedShows', async () => {
    const mock = vi.mocked(shows.removeUsersSavedShows);
    mock.mockResolvedValue(undefined);
    const program = buildProgram();
    await program.parseAsync(
      ['node', 'spotify', 'shows', 'unsave', '--ids', 'a,b'],
      { from: 'node' },
    );
    expect(mock).toHaveBeenCalledWith(expect.anything(), {
      ids: ['a', 'b'],
    });
    expect(captured.stdout).toContain('ok');
  });

  it('forwards --market alongside ids', async () => {
    const mock = vi.mocked(shows.removeUsersSavedShows);
    mock.mockResolvedValue(undefined);
    const program = buildProgram();
    await program.parseAsync(
      [
        'node',
        'spotify',
        'shows',
        'unsave',
        '--ids',
        'a',
        '--market',
        'US',
      ],
      { from: 'node' },
    );
    expect(mock).toHaveBeenCalledWith(expect.anything(), {
      ids: ['a'],
      market: 'US',
    });
  });
});

describe('shows saved-contains', () => {
  it('sends ids and prints boolean array', async () => {
    const mock = vi.mocked(shows.checkUsersSavedShows);
    mock.mockResolvedValue([true, false]);
    const program = buildProgram();
    await program.parseAsync(
      ['node', 'spotify', 'shows', 'saved-contains', '--ids', 'a,b'],
      { from: 'node' },
    );
    expect(mock).toHaveBeenCalledWith(expect.anything(), {
      ids: ['a', 'b'],
    });
    expect(captured.stdout).toContain('true');
  });
});
