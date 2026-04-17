/**
 * `spotify chapters ...` commander sub-program.
 *
 * @module commands/chapters
 */

import { type Command } from 'commander';

import { createAppTokenProvider, createUserTokenProvider } from '../auth/index.js';
import { createHttpClient, type HttpClient, type TokenProvider } from '../client/http.js';
import { type Market } from '../client/types.js';
import { render, type OutputFormat } from '../output/format.js';
import * as chapters from '../resources/chapters.js';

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

function parseIds(raw: string): string[] {
  return raw
    .split(',')
    .map((part) => part.trim())
    .filter((part) => part.length > 0);
}

function asMarket(value: string | undefined): Market | undefined {
  return value === undefined ? undefined : (value as Market);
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

export function registerChaptersCommands(program: Command): Command {
  const chaptersCmd = program
    .command('chapters')
    .description('Work with Spotify audiobook chapters');

  chaptersCmd
    .command('get <id>')
    .description('Get a single chapter by Spotify ID (public endpoint)')
    .option('--market <code>', 'ISO 3166-1 alpha-2 market')
    .action(async (id: string, _opts: unknown, cmd: Command) => {
      const globals = readGlobals(cmd);
      const format = resolveFormat(globals);
      const input: chapters.GetChapterInput = { id };
      setOptional(input, 'market', asMarket(globals.market));
      const result = await chapters.getChapter(buildClient(globals), input);
      emit(result, format);
    });

  chaptersCmd
    .command('get-several')
    .description('Get multiple chapters (max 50 IDs) (public endpoint)')
    .requiredOption('--ids <ids>', 'Comma-separated Spotify chapter IDs (max 50)')
    .option('--market <code>', 'ISO 3166-1 alpha-2 market')
    .action(async (_opts: unknown, cmd: Command) => {
      const globals = readGlobals(cmd);
      const format = resolveFormat(globals);
      const localOpts = cmd.opts<{ ids: string }>();
      const input: chapters.GetSeveralChaptersInput = { ids: parseIds(localOpts.ids) };
      setOptional(input, 'market', asMarket(globals.market));
      const result = await chapters.getSeveralChapters(buildClient(globals), input);
      emit(result, format);
    });

  return chaptersCmd;
}
