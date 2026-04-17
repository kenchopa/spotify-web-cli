/**
 * Unified output dispatcher — one seam every CLI command calls through.
 *
 * Keeps command code agnostic of the underlying formatter; swap a format
 * flag and the same payload renders differently. Streaming variant writes
 * directly to a caller-supplied `Writable` (defaulting to `process.stdout`)
 * so commands don't have to buffer large responses.
 *
 * @module output/format
 */

import { formatCsv } from './csv.js';
import { formatJson } from './json.js';
import { formatTable } from './table.js';

export type OutputFormat = 'json' | 'table' | 'csv';

export interface RenderOptions {
  /** Which columns to include (for table/csv). If omitted, auto-derive from first item. */
  columns?: readonly string[];
  /** Pretty-print JSON? default true. */
  pretty?: boolean;
  /** Output stream (for streaming formatters). default process.stdout. */
  stream?: NodeJS.WritableStream;
}

const FORMATS: readonly OutputFormat[] = ['json', 'table', 'csv'] as const;

/**
 * Render `data` to a string using the chosen formatter.
 *
 * @throws Error when `format` is not one of {@link FORMATS}.
 */
export function render(
  data: unknown,
  format: OutputFormat,
  options?: RenderOptions,
): string {
  switch (format) {
    case 'json':
      return formatJson(data, options?.pretty ?? true);
    case 'table':
      return formatTable(data, options?.columns);
    case 'csv':
      return formatCsv(data, options?.columns);
    default:
      throwUnknownFormat(format);
  }
}

/**
 * Render `data` and write it to `options.stream ?? process.stdout`, followed
 * by a trailing newline (so CLI output joins cleanly with shell prompts).
 *
 * Note: the underlying formatters are synchronous string builders. A future
 * enhancement could swap CSV for its transform-stream API for truly-large
 * result sets; today this is a convenience wrapper around `render`.
 */
export function renderStream(
  data: unknown,
  format: OutputFormat,
  options?: RenderOptions,
): void {
  const out = options?.stream ?? process.stdout;
  const text = render(data, format, options);
  out.write(text);
  if (!text.endsWith('\n')) out.write('\n');
}

function throwUnknownFormat(format: string): never {
  throw new Error(
    `Unknown output format "${format}". Expected one of: ${FORMATS.join(', ')}.`,
  );
}
