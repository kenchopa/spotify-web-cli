#!/usr/bin/env node
/**
 * CLI entry point.
 *
 * Intentionally minimal — all parsing, error mapping, and exit-code policy
 * lives in {@link ../cli.ts}. This file only wires `process.argv` in and
 * provides a final safety net for any error that slips past the handler.
 */

import { run } from '../cli.js';

run(process.argv).catch((err: unknown) => {
  // Final safety net — cli.ts already handles errors, but just in case.
  const message = err instanceof Error ? err.message : String(err);
  process.stderr.write(`spotify: ${message}\n`);
  process.exit(1);
});
