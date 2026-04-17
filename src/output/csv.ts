/**
 * CSV output formatter built on `csv-stringify/sync`.
 *
 * Input shapes mirror {@link formatTable}:
 *   - Array of objects          → header + one record per item.
 *   - Single object             → one header + one record row.
 *   - Primitive                 → header "value" + single-cell record.
 *   - Paging<T> envelopes       → auto-unwrapped to items.
 *
 * RFC 4180 compliance (quoting, escaping) is delegated to `csv-stringify`.
 *
 * @module output/csv
 */

import { stringify } from 'csv-stringify/sync';

/**
 * Format `data` as a CSV string.
 *
 * @param data     Value to render.
 * @param columns  Optional explicit column list. When omitted, columns are
 *                 derived from the first item's keys (same filter logic as
 *                 the table formatter: nested object/array columns are
 *                 skipped in auto-derivation but included if you pass them
 *                 explicitly; then their values are JSON-stringified).
 * @returns        A CSV string including the header row. The empty string
 *                 when `data` is `undefined`/`null` or an empty array.
 */
export function formatCsv(
  data: unknown,
  columns?: readonly string[],
): string {
  if (data === undefined || data === null) return '';

  if (isPaging(data)) {
    return formatCsv(data.items, columns);
  }

  if (Array.isArray(data)) {
    return formatArray(data, columns);
  }

  if (typeof data === 'object') {
    const rec = data as Record<string, unknown>;
    const cols = columns ?? Object.keys(rec);
    const rows = [cols.map((c) => cellValue(rec[c]))];
    return stringify(rows, { header: true, columns: [...cols] });
  }

  // Primitive.
  return stringify([[cellValue(data)]], {
    header: true,
    columns: ['value'],
  });
}

// ---------------------------------------------------------------------------
// Internals
// ---------------------------------------------------------------------------

interface PagingLike {
  items: unknown[];
  total: number;
  limit: number;
  offset: number;
}

function isPaging(v: unknown): v is PagingLike {
  if (v === null || typeof v !== 'object') return false;
  const r = v as Record<string, unknown>;
  return (
    Array.isArray(r.items) &&
    typeof r.total === 'number' &&
    typeof r.limit === 'number' &&
    typeof r.offset === 'number'
  );
}

function formatArray(
  data: readonly unknown[],
  columns?: readonly string[],
): string {
  if (data.length === 0) {
    if (!columns || columns.length === 0) return '';
    return stringify([], { header: true, columns: [...columns] });
  }

  // Array of primitives → single-column "value".
  if (data.every((item) => item === null || typeof item !== 'object')) {
    const rows = data.map((item) => [cellValue(item)]);
    return stringify(rows, { header: true, columns: ['value'] });
  }

  const cols = columns ?? deriveColumns(data[0]);
  const rows: string[][] = [];
  for (const item of data) {
    if (item === null || typeof item !== 'object') {
      rows.push(cols.map((_, i) => (i === 0 ? cellValue(item) : '')));
      continue;
    }
    const rec = item as Record<string, unknown>;
    rows.push(cols.map((c) => cellValue(rec[c])));
  }
  return stringify(rows, { header: true, columns: [...cols] });
}

function deriveColumns(sample: unknown): string[] {
  if (sample === null || typeof sample !== 'object') return [];
  const cols: string[] = [];
  for (const [k, v] of Object.entries(sample as Record<string, unknown>)) {
    if (v !== null && typeof v === 'object') continue;
    cols.push(k);
  }
  return cols;
}

function cellValue(v: unknown): string {
  if (v === null || v === undefined) return '';
  if (typeof v === 'string') return v;
  if (typeof v === 'number' || typeof v === 'boolean' || typeof v === 'bigint') {
    return String(v);
  }
  try {
    return JSON.stringify(v);
  } catch {
    return '[unserializable]';
  }
}
