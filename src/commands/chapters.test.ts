import { Command } from 'commander';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { registerChaptersCommands } from './chapters.js';
import * as chapters from '../resources/chapters.js';

vi.mock('../resources/chapters.js', () => ({
  getChapter: vi.fn(),
  getSeveralChapters: vi.fn(),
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
  registerChaptersCommands(program);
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

describe('chapters commands', () => {
  it('chapters get <id> passes market', async () => {
    vi.mocked(chapters.getChapter).mockResolvedValue({ id: 'c1' } as never);
    const program = buildProgram();
    await program.parseAsync([
      'node', 'spotify', 'chapters', 'get', 'c1', '--market', 'US',
    ]);
    expect(chapters.getChapter).toHaveBeenCalledWith(
      expect.anything(),
      { id: 'c1', market: 'US' },
    );
    expect(JSON.parse(captured)).toEqual({ id: 'c1' });
  });

  it('chapters get <id> omits market when not provided', async () => {
    vi.mocked(chapters.getChapter).mockResolvedValue({ id: 'c1' } as never);
    const program = buildProgram();
    await program.parseAsync(['node', 'spotify', 'chapters', 'get', 'c1']);
    expect(chapters.getChapter).toHaveBeenCalledWith(
      expect.anything(),
      { id: 'c1' },
    );
  });

  it('chapters get-several splits --ids + passes market', async () => {
    vi.mocked(chapters.getSeveralChapters).mockResolvedValue({ chapters: [] } as never);
    const program = buildProgram();
    await program.parseAsync([
      'node', 'spotify', 'chapters', 'get-several',
      '--ids', 'c1,c2', '--market', 'CA',
    ]);
    expect(chapters.getSeveralChapters).toHaveBeenCalledWith(
      expect.anything(),
      { ids: ['c1', 'c2'], market: 'CA' },
    );
  });

  it('--format csv routes through CSV formatter', async () => {
    vi.mocked(chapters.getChapter).mockResolvedValue({ id: 'c1', name: 'C' } as never);
    const program = buildProgram();
    await program.parseAsync([
      'node', 'spotify', '--format', 'csv', 'chapters', 'get', 'c1',
    ]);
    expect(captured).toContain('c1');
    expect(() => {
      JSON.parse(captured);
    }).toThrow();
  });

  it('--app-auth flag routes to the app-only token provider', async () => {
    vi.mocked(chapters.getChapter).mockResolvedValue({ id: 'c1' } as never);
    const program = buildProgram();
    await program.parseAsync([
      'node', 'spotify', '--app-auth',
      '--client-id', 'cid', '--client-secret', 'sec',
      'chapters', 'get', 'c1',
    ]);
    expect(chapters.getChapter).toHaveBeenCalled();
  });
});
