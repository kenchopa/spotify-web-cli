/**
 * Table output formatter built on `cli-table3`.
 *
 * Handles the three shapes we see in practice from the Spotify API:
 *   - Array of objects           → header + one row per item.
 *   - Single object              → vertical 2-column (key | value) layout.
 *   - Primitive (string/number)  → 1x1 table.
 *
 * Paging envelopes (`{ items, total, limit, offset }`) are auto-unwrapped
 * and a subtitle line `showing X of Y` is appended below the table.
 *
 * @module output/table
 */

import Table from 'cli-table3';

const CELL_MAX = 80;
const NESTED_JSON_MAX = 60;

/**
 * Format `data` as an ASCII table.
 *
 * @param data     Value to render. See module docs for supported shapes.
 * @param columns  Optional column list. When omitted for an array of
 *                 objects, columns are derived from the first item's keys,
 *                 filtering out nested object/array values.
 */
export function formatTable(
  data: unknown,
  columns?: readonly string[],
): string {
  if (data === undefined || data === null) return '';

  // Paging<T> → unwrap items + append a subtitle line.
  if (isPaging(data)) {
    const body = formatTable(data.items, columns);
    const subtitle = `showing ${String(data.items.length)} of ${String(data.total)}`;
    return body.length > 0 ? `${body}\n${subtitle}` : subtitle;
  }

  if (Array.isArray(data)) {
    return formatArray(data, columns);
  }

  if (typeof data === 'object') {
    return formatVertical(data as Record<string, unknown>, columns);
  }

  // Primitive.
  const t = new Table();
  t.push([stringifyCell(data)]);
  return t.toString();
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
    const t = new Table({ head: columns ? [...columns] : [] });
    return t.toString();
  }

  // Array of primitives → single-column "value" table.
  if (data.every((item) => item === null || typeof item !== 'object')) {
    const t = new Table({ head: ['value'] });
    for (const item of data) {
      t.push([stringifyCell(item)]);
    }
    return t.toString();
  }

  const cols = columns ?? deriveColumns(data[0]);
  const t = new Table({ head: [...cols] });
  for (const item of data) {
    if (item === null || typeof item !== 'object') {
      // Heterogeneous array — pad with empty cells.
      const row = cols.map((_, i) => (i === 0 ? stringifyCell(item) : ''));
      t.push(row);
      continue;
    }
    const rec = item as Record<string, unknown>;
    t.push(cols.map((c) => stringifyCell(rec[c])));
  }
  return t.toString();
}

function formatVertical(
  data: Record<string, unknown>,
  columns?: readonly string[],
): string {
  const keys = columns ?? Object.keys(data);
  const t = new Table({ head: ['key', 'value'] });
  for (const k of keys) {
    t.push([k, stringifyCell(data[k])]);
  }
  return t.toString();
}

function deriveColumns(sample: unknown): string[] {
  if (sample === null || typeof sample !== 'object') return [];
  const cols: string[] = [];
  for (const [k, v] of Object.entries(sample as Record<string, unknown>)) {
    // Skip deeply nested structures from auto-derivation so default tables
    // stay narrow; callers can opt in with explicit columns.
    if (v !== null && typeof v === 'object') continue;
    cols.push(k);
  }
  return cols;
}

function stringifyCell(v: unknown): string {
  if (v === null || v === undefined) return '';
  if (typeof v === 'string') return truncate(v, CELL_MAX);
  if (typeof v === 'number' || typeof v === 'boolean' || typeof v === 'bigint') {
    return truncate(String(v), CELL_MAX);
  }
  // Object/array → compact JSON, tighter truncation.
  let s: string;
  try {
    s = JSON.stringify(v);
  } catch {
    s = '[unserializable]';
  }
  return truncate(s, NESTED_JSON_MAX);
}

function truncate(s: string, max: number): string {
  if (s.length <= max) return s;
  // Reserve one char for the ellipsis.
  return `${s.slice(0, Math.max(0, max - 1))}\u2026`;
}
