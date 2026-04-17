/**
 * One-shot HTTP loopback server that captures the OAuth callback.
 *
 * Binds to `127.0.0.1` only — the Spotify OAuth spec requires the literal
 * loopback IP (not `localhost`). Serves exactly one request to
 * `/callback?code=...&state=...`, then closes itself regardless of outcome.
 *
 * Callers supply the `expectedState` they embedded in the authorize URL.
 * The server compares the returned `state` query parameter byte-for-byte
 * and rejects mismatches with a {@link SpotifyAuthError}.
 *
 * @module auth/loopback-server
 */

import * as http from 'node:http';
import { URL } from 'node:url';

import { SpotifyAuthError } from '../client/errors.js';

export interface WaitForCallbackOptions {
  /** Bind port on 127.0.0.1. */
  port: number;
  /** State value the authorize URL was signed with. */
  expectedState: string;
  /** Abort the wait after this many milliseconds. */
  timeoutMs: number;
}

export interface CallbackResult {
  /** Authorization code returned by Spotify. */
  code: string;
}

const SUCCESS_HTML = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <title>Auth complete</title>
    <style>
      body { font-family: -apple-system, system-ui, sans-serif; text-align: center; padding: 4rem 1rem; color: #111; }
      h1 { font-size: 1.75rem; margin: 0 0 0.5rem; }
      p { color: #444; }
    </style>
  </head>
  <body>
    <h1>Auth complete</h1>
    <p>You can close this tab.</p>
  </body>
</html>
`;

/**
 * Start a loopback HTTP server, wait for the OAuth callback, then close
 * the server and resolve with the `code`.
 *
 * Reject conditions (each closes the server):
 *   - Port already in use (`EADDRINUSE`): helpful `SpotifyAuthError`.
 *   - `state` mismatch: browser sees a plain-text 400 page, promise rejects.
 *   - Spotify returns `?error=...`: promise rejects with that message.
 *   - Timeout: promise rejects with `SpotifyAuthError('timeout')`.
 */
export function waitForCallback(
  opts: WaitForCallbackOptions,
): Promise<CallbackResult> {
  const { port, expectedState, timeoutMs } = opts;

  return new Promise<CallbackResult>((resolve, reject) => {
    let settled = false;
    let timeoutHandle: NodeJS.Timeout | undefined;

    const server = http.createServer((req, res) => {
      if (settled) {
        res.statusCode = 410;
        res.end('gone');
        return;
      }
      if (!req.url) {
        res.statusCode = 400;
        res.end('bad request');
        return;
      }

      const url = new URL(req.url, `http://127.0.0.1:${String(port)}`);
      if (url.pathname !== '/callback') {
        res.statusCode = 404;
        res.end('not found');
        return;
      }

      const code = url.searchParams.get('code');
      const state = url.searchParams.get('state');
      const error = url.searchParams.get('error');

      if (error) {
        res.statusCode = 400;
        res.setHeader('content-type', 'text/plain; charset=utf-8');
        res.end(`Authorization failed: ${error}`);
        finish(new SpotifyAuthError(error));
        return;
      }

      if (state !== expectedState) {
        res.statusCode = 400;
        res.setHeader('content-type', 'text/plain; charset=utf-8');
        res.end('state mismatch');
        finish(new SpotifyAuthError('state mismatch'));
        return;
      }

      if (!code) {
        res.statusCode = 400;
        res.setHeader('content-type', 'text/plain; charset=utf-8');
        res.end('missing code');
        finish(new SpotifyAuthError('missing authorization code'));
        return;
      }

      res.statusCode = 200;
      res.setHeader('content-type', 'text/html; charset=utf-8');
      res.end(SUCCESS_HTML);
      finish(null, { code });
    });

    const cleanup = (): void => {
      if (timeoutHandle) {
        clearTimeout(timeoutHandle);
        timeoutHandle = undefined;
      }
      server.close();
    };

    function finish(err: Error | null, value?: CallbackResult): void {
      if (settled) return;
      settled = true;
      cleanup();
      if (err) {
        reject(err);
      } else if (value) {
        resolve(value);
      } else {
        reject(new SpotifyAuthError('internal error: no value'));
      }
    }

    server.on('error', (err: NodeJS.ErrnoException) => {
      if (settled) return;
      settled = true;
      // No need to close — if listen() failed the server was never up.
      if (err.code === 'EADDRINUSE') {
        reject(
          new SpotifyAuthError(
            `port ${String(port)} in use — pass --port or stop the other process`,
          ),
        );
        return;
      }
      reject(new SpotifyAuthError(err.message));
    });

    timeoutHandle = setTimeout(() => {
      finish(new SpotifyAuthError('timeout'));
    }, timeoutMs);
    // Don't block process exit on the timer — the server itself holds the
    // event loop open while listening.
    timeoutHandle.unref();

    server.listen(port, '127.0.0.1');
  });
}
