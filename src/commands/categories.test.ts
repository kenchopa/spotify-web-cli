import { Command } from 'commander';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { registerCategoriesCommands } from './categories.js';
import * as categories from '../resources/categories.js';

vi.mock('../resources/categories.js', () => ({
  getSeveralBrowseCategories: vi.fn(),
  getSingleBrowseCategory: vi.fn(),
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

function buildProgram(opts?: { formatDefault?: string }): Command {
  const program = new Command();
  const formatOption = program.createOption(
    '--format <fmt>',
    'Output format (json|table|csv)',
  );
  if (opts?.formatDefault !== undefined) {
    formatOption.default(opts.formatDefault);
  }
  program
    .addOption(formatOption)
    .option('--market <code>')
    .option('--limit <n>')
    .option('--offset <n>')
    .option('--app-auth')
    .option('--client-id <id>')
    .option('--client-secret <secret>');
  registerCategoriesCommands(program);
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

describe('categories commands', () => {
  it('categories list passes locale/limit/offset', async () => {
    vi.mocked(categories.getSeveralBrowseCategories).mockResolvedValue({
      categories: { items: [] },
    } as never);
    const program = buildProgram();
    await program.parseAsync([
      'node', 'spotify', 'categories', 'list',
      '--locale', 'en_US', '--limit', '20', '--offset', '0',
    ]);
    expect(categories.getSeveralBrowseCategories).toHaveBeenCalledWith(
      expect.anything(),
      { locale: 'en_US', limit: 20, offset: 0 },
    );
  });

  it('categories list works without any flags', async () => {
    vi.mocked(categories.getSeveralBrowseCategories).mockResolvedValue({
      categories: { items: [] },
    } as never);
    const program = buildProgram();
    await program.parseAsync(['node', 'spotify', 'categories', 'list']);
    expect(categories.getSeveralBrowseCategories).toHaveBeenCalledWith(
      expect.anything(),
      {},
    );
  });

  it('categories get <id> passes locale', async () => {
    vi.mocked(categories.getSingleBrowseCategory).mockResolvedValue({
      id: 'dinner',
      name: 'Dinner',
    } as never);
    const program = buildProgram();
    await program.parseAsync([
      'node', 'spotify', 'categories', 'get', 'dinner', '--locale', 'en_US',
    ]);
    expect(categories.getSingleBrowseCategory).toHaveBeenCalledWith(
      expect.anything(),
      { category_id: 'dinner', locale: 'en_US' },
    );
    expect(JSON.parse(captured)).toEqual({ id: 'dinner', name: 'Dinner' });
  });

  it('--format table routes through table formatter', async () => {
    vi.mocked(categories.getSingleBrowseCategory).mockResolvedValue({
      id: 'dinner',
      name: 'Dinner',
    } as never);
    const program = buildProgram();
    await program.parseAsync([
      'node', 'spotify', '--format', 'table', 'categories', 'get', 'dinner',
    ]);
    expect(captured).toMatch(/[│─┌└]/u);
  });

  it('--app-auth flag routes to the app-only token provider', async () => {
    vi.mocked(categories.getSingleBrowseCategory).mockResolvedValue({
      id: 'dinner',
    } as never);
    const program = buildProgram();
    await program.parseAsync([
      'node', 'spotify', '--app-auth',
      '--client-id', 'cid', '--client-secret', 'sec',
      'categories', 'get', 'dinner',
    ]);
    expect(categories.getSingleBrowseCategory).toHaveBeenCalled();
  });

  it('defaults --format to json when no flag supplied', async () => {
    vi.mocked(categories.getSingleBrowseCategory).mockResolvedValue({
      id: 'dinner',
    } as never);
    // Program without a format default — triggers the `?? 'json'` fallback.
    const program = buildProgram();
    await program.parseAsync(['node', 'spotify', 'categories', 'get', 'dinner']);
    expect(JSON.parse(captured)).toEqual({ id: 'dinner' });
  });

  it('parseIntOpt returns undefined for NaN limit', async () => {
    vi.mocked(categories.getSeveralBrowseCategories).mockResolvedValue({
      categories: { items: [] },
    } as never);
    const program = buildProgram();
    await program.parseAsync([
      'node', 'spotify', '--limit', 'abc', 'categories', 'list',
    ]);
    expect(categories.getSeveralBrowseCategories).toHaveBeenCalledWith(
      expect.anything(),
      {},
    );
  });
});
