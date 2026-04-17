/**
 * `spotify categories ...` commander sub-program.
 *
 * Both endpoints (Get Several Browse Categories, Get Single Browse Category)
 * still route but carry a "Deprecated" banner on developer.spotify.com; the
 * CLI surfaces them for parity with `docs/api/categories.md`.
 *
 * @module commands/categories
 */

import { type Command } from 'commander';

import { createAppTokenProvider, createUserTokenProvider } from '../auth/index.js';
import { createHttpClient, type HttpClient, type TokenProvider } from '../client/http.js';
import { render, type OutputFormat } from '../output/format.js';
import * as categories from '../resources/categories.js';

interface GlobalOpts {
  format?: OutputFormat;
  market?: string;
  limit?: string;
  offset?: string;
  verbose?: boolean;
  appAuth?: boolean;
  clientId?: string;
  clientSecret?: string;
}

function readGlobals(cmd: Command): GlobalOpts {
  return cmd.optsWithGlobals<GlobalOpts>();
}

function resolveFormat(opts: GlobalOpts): OutputFormat {
  return opts.format ?? 'json';
}

function buildTokenProvider(opts: GlobalOpts): TokenProvider {
  const clientId = opts.clientId ?? process.env.SPOTIFY_CLIENT_ID ?? '';
  if (opts.appAuth === true) {
    const clientSecret =
      opts.clientSecret ?? process.env.SPOTIFY_CLIENT_SECRET ?? '';
    return createAppTokenProvider({ clientId, clientSecret });
  }
  return createUserTokenProvider({ clientId });
}

function buildClient(opts: GlobalOpts): HttpClient {
  return createHttpClient({ tokenProvider: buildTokenProvider(opts) });
}

function emit(data: unknown, format: OutputFormat): void {
  const text = render(data, format);
  process.stdout.write(text);
  if (!text.endsWith('\n')) process.stdout.write('\n');
}

function parseIntOpt(value: string | undefined): number | undefined {
  if (value === undefined) return undefined;
  const n = Number.parseInt(value, 10);
  return Number.isNaN(n) ? undefined : n;
}

function setOptional<T, K extends keyof T>(
  target: T,
  key: K,
  value: T[K] | undefined,
): void {
  if (value !== undefined) {
    target[key] = value;
  }
}

export function registerCategoriesCommands(program: Command): Command {
  const categoriesCmd = program
    .command('categories')
    .description('Browse Spotify categories (catalog)');

  categoriesCmd
    .command('list')
    .description('List several browse categories (public endpoint)')
    .option('--locale <locale>', 'Language/country tag (e.g. en_US)')
    .option('--limit <n>', 'Items per page (1-50, default 20)')
    .option('--offset <n>', 'Page offset (default 0)')
    .action(async (_opts: unknown, cmd: Command) => {
      const globals = readGlobals(cmd);
      const format = resolveFormat(globals);
      const localOpts = cmd.opts<{ locale?: string }>();
      const input: categories.GetSeveralBrowseCategoriesInput = {};
      setOptional(input, 'locale', localOpts.locale);
      setOptional(input, 'limit', parseIntOpt(globals.limit));
      setOptional(input, 'offset', parseIntOpt(globals.offset));
      const result = await categories.getSeveralBrowseCategories(
        buildClient(globals),
        input,
      );
      emit(result, format);
    });

  categoriesCmd
    .command('get <id>')
    .description('Get a single browse category by ID (e.g. dinner) (public endpoint)')
    .option('--locale <locale>', 'Language/country tag (e.g. en_US)')
    .action(async (id: string, _opts: unknown, cmd: Command) => {
      const globals = readGlobals(cmd);
      const format = resolveFormat(globals);
      const localOpts = cmd.opts<{ locale?: string }>();
      const input: categories.GetSingleBrowseCategoryInput = { category_id: id };
      setOptional(input, 'locale', localOpts.locale);
      const result = await categories.getSingleBrowseCategory(
        buildClient(globals),
        input,
      );
      emit(result, format);
    });

  return categoriesCmd;
}
