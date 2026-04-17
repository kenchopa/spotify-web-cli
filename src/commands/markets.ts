/**
 * `spotify markets ...` commander sub-program.
 *
 * The Spotify Get Available Markets endpoint is public. This command prefers
 * app-auth (Client Credentials) whenever a client secret is available, so
 * first-time users can call it with just `SPOTIFY_CLIENT_ID` +
 * `SPOTIFY_CLIENT_SECRET` in the environment — no `spotify auth login`
 * required. Falls back to user-auth when only a user token is configured.
 *
 * @module commands/markets
 */

import { type Command } from 'commander';

import { createAppTokenProvider, createUserTokenProvider } from '../auth/index.js';
import {
  createHttpClient,
  type HttpClient,
  type TokenProvider,
} from '../client/http.js';
import { render, type OutputFormat } from '../output/format.js';
import * as markets from '../resources/markets.js';

interface GlobalOpts {
  format?: OutputFormat;
  verbose?: boolean;
  clientId?: string;
  clientSecret?: string;
}

function readGlobals(cmd: Command): GlobalOpts {
  return cmd.optsWithGlobals<GlobalOpts>();
}

function resolveFormat(opts: GlobalOpts): OutputFormat {
  return opts.format ?? 'json';
}

/**
 * Markets is a public endpoint — prefer app-auth whenever a client secret
 * is available (either via `--client-secret` or `SPOTIFY_CLIENT_SECRET`).
 * This lets first-time users call `spotify markets list` with just their
 * client credentials in the environment, no `spotify auth login` required.
 *
 * Falls back to user-auth when no client secret is available, which lets
 * folks who only ever configured user auth keep working unchanged.
 */
function buildTokenProvider(opts: GlobalOpts): TokenProvider {
  const env = process.env;
  const clientId = opts.clientId ?? env.SPOTIFY_CLIENT_ID ?? '';
  const clientSecret = opts.clientSecret ?? env.SPOTIFY_CLIENT_SECRET ?? '';
  if (clientSecret !== '') {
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

export function registerMarketsCommands(program: Command): Command {
  const marketsCmd = program
    .command('markets')
    .description('List Spotify-available markets');

  marketsCmd
    .command('list')
    .description(
      'List ISO 3166-1 alpha-2 country codes Spotify currently supports (public endpoint)',
    )
    .action(async (_opts, cmd: Command) => {
      const globals = readGlobals(cmd);
      const format = resolveFormat(globals);
      const result = await markets.getAvailableMarkets(buildClient(globals));
      emit(result, format);
    });

  return marketsCmd;
}
