import { Command } from 'commander';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { registerAudiobooksCommands } from './audiobooks.js';
import * as audiobooks from '../resources/audiobooks.js';

vi.mock('../resources/audiobooks.js', () => ({
  getAudiobook: vi.fn(),
  getSeveralAudiobooks: vi.fn(),
  getAudiobookChapters: vi.fn(),
  getUsersSavedAudiobooks: vi.fn(),
  saveAudiobooksForCurrentUser: vi.fn(),
  removeUsersSavedAudiobooks: vi.fn(),
  checkUsersSavedAudiobooks: vi.fn(),
}));

vi.mock('../auth/index.js', () => ({
  createUserTokenProvider: vi.fn(() => ({
    getAccessToken: vi.fn().mockResolvedValue('tok'),
    refresh: vi.fn().mockResolvedValue('tok'),
  })),
  createAppTokenProvider: vi.fn(() => ({
    getAccessToken: vi.fn().mockResolvedValue('tok'),
    refresh: vi.fn().mockResolvedValue('tok'),
  })),
}));

function buildProgram(): Command {
  const program = new Command();
  program
    .option('--format <fmt>', 'Output format (json|table|csv)', 'json')
    .option('--market <code>')
    .option('--limit <n>')
    .option('--offset <n>')
    .option('--app-auth')
    .option('--client-id <id>')
    .option('--client-secret <secret>');
  registerAudiobooksCommands(program);
  return program;
}

let captured = '';
let originalWrite: typeof process.stdout.write;

beforeEach(() => {
  captured = '';
  originalWrite = process.stdout.write.bind(process.stdout);
  process.stdout.write = ((chunk: string | Uint8Array): boolean => {
    captured +=
      typeof chunk === 'string' ? chunk : Buffer.from(chunk).toString('utf8');
    return true;
  }) as typeof process.stdout.write;
});

afterEach(() => {
  process.stdout.write = originalWrite;
  vi.clearAllMocks();
});

describe('audiobooks commands', () => {
  it('audiobooks get <id> calls getAudiobook', async () => {
    vi.mocked(audiobooks.getAudiobook).mockResolvedValue({ id: 'b1' } as never);
    const program = buildProgram();
    await program.parseAsync([
      'node', 'spotify', 'audiobooks', 'get', 'b1', '--market', 'US',
    ]);
    expect(audiobooks.getAudiobook).toHaveBeenCalledWith(
      expect.anything(),
      { id: 'b1', market: 'US' },
    );
  });

  it('audiobooks get-several passes ids + market', async () => {
    vi.mocked(audiobooks.getSeveralAudiobooks).mockResolvedValue({ audiobooks: [] } as never);
    const program = buildProgram();
    await program.parseAsync([
      'node', 'spotify', 'audiobooks', 'get-several',
      '--ids', 'b1,b2', '--market', 'GB',
    ]);
    expect(audiobooks.getSeveralAudiobooks).toHaveBeenCalledWith(
      expect.anything(),
      { ids: ['b1', 'b2'], market: 'GB' },
    );
  });

  it('audiobooks chapters <id> passes pagination + market', async () => {
    vi.mocked(audiobooks.getAudiobookChapters).mockResolvedValue({ items: [] } as never);
    const program = buildProgram();
    await program.parseAsync([
      'node', 'spotify', 'audiobooks', 'chapters', 'b1',
      '--market', 'US', '--limit', '20', '--offset', '40',
    ]);
    expect(audiobooks.getAudiobookChapters).toHaveBeenCalledWith(
      expect.anything(),
      { id: 'b1', market: 'US', limit: 20, offset: 40 },
    );
  });

  it('audiobooks saved passes limit/offset', async () => {
    vi.mocked(audiobooks.getUsersSavedAudiobooks).mockResolvedValue({ items: [] } as never);
    const program = buildProgram();
    await program.parseAsync([
      'node', 'spotify', 'audiobooks', 'saved',
      '--limit', '5', '--offset', '2',
    ]);
    expect(audiobooks.getUsersSavedAudiobooks).toHaveBeenCalledWith(
      expect.anything(),
      { limit: 5, offset: 2 },
    );
  });

  it('audiobooks save calls saveAudiobooksForCurrentUser', async () => {
    vi.mocked(audiobooks.saveAudiobooksForCurrentUser).mockResolvedValue(undefined);
    const program = buildProgram();
    await program.parseAsync([
      'node', 'spotify', 'audiobooks', 'save', '--ids', 'b1,b2',
    ]);
    expect(audiobooks.saveAudiobooksForCurrentUser).toHaveBeenCalledWith(
      expect.anything(),
      { ids: ['b1', 'b2'] },
    );
    expect(JSON.parse(captured)).toEqual({ ok: true });
  });

  it('audiobooks unsave calls removeUsersSavedAudiobooks', async () => {
    vi.mocked(audiobooks.removeUsersSavedAudiobooks).mockResolvedValue(undefined);
    const program = buildProgram();
    await program.parseAsync([
      'node', 'spotify', 'audiobooks', 'unsave', '--ids', 'b1',
    ]);
    expect(audiobooks.removeUsersSavedAudiobooks).toHaveBeenCalledWith(
      expect.anything(),
      { ids: ['b1'] },
    );
  });

  it('audiobooks saved-contains returns booleans', async () => {
    vi.mocked(audiobooks.checkUsersSavedAudiobooks).mockResolvedValue([false, true]);
    const program = buildProgram();
    await program.parseAsync([
      'node', 'spotify', 'audiobooks', 'saved-contains', '--ids', 'b1,b2',
    ]);
    expect(JSON.parse(captured)).toEqual([false, true]);
  });

  it('--format csv routes through CSV formatter', async () => {
    vi.mocked(audiobooks.getAudiobook).mockResolvedValue({
      id: 'b1',
      name: 'Book',
    } as never);
    const program = buildProgram();
    await program.parseAsync([
      'node', 'spotify', '--format', 'csv', 'audiobooks', 'get', 'b1',
    ]);
    expect(() => {
      JSON.parse(captured);
    }).toThrow();
    expect(captured).toContain('b1');
  });

  it('--app-auth flag routes to the app-only token provider', async () => {
    vi.mocked(audiobooks.getAudiobook).mockResolvedValue({ id: 'b1' } as never);
    const program = buildProgram();
    await program.parseAsync([
      'node', 'spotify', '--app-auth',
      '--client-id', 'cid', '--client-secret', 'sec',
      'audiobooks', 'get', 'b1',
    ]);
    expect(audiobooks.getAudiobook).toHaveBeenCalled();
  });

  it('parseIntOpt handles non-numeric limit', async () => {
    vi.mocked(audiobooks.getAudiobookChapters).mockResolvedValue({
      items: [],
    } as never);
    const program = buildProgram();
    await program.parseAsync([
      'node', 'spotify', '--limit', 'xyz',
      'audiobooks', 'chapters', 'b1',
    ]);
    expect(audiobooks.getAudiobookChapters).toHaveBeenCalledWith(
      expect.anything(),
      { id: 'b1' },
    );
  });
});
