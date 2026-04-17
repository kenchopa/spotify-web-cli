/**
 * Supplemental unit tests for `formatCsv` covering branches the primary
 * test file does not hit: null/undefined inputs, primitive inputs,
 * array-of-primitives, heterogeneous arrays (object + primitive), and the
 * circular-reference fallback in `cellValue`.
 */

import { describe, expect, it } from 'vitest';

import { formatCsv } from './csv.js';

describe('formatCsv supplemental branches', () => {
  it('returns empty string for undefined', () => {
    expect(formatCsv(undefined)).toBe('');
  });

  it('returns empty string for null', () => {
    expect(formatCsv(null)).toBe('');
  });

  it('returns empty string for an empty array without explicit columns', () => {
    expect(formatCsv([])).toBe('');
  });

  it('formats a single primitive as header "value" + single cell', () => {
    const out = formatCsv('hello');
    // csv-stringify emits CRLF line endings — normalize for the assertion.
    const lines = out.split(/\r?\n/).filter((l) => l.length > 0);
    expect(lines[0]).toBe('value');
    expect(lines[1]).toBe('hello');
  });

  it('formats a numeric primitive', () => {
    const out = formatCsv(42);
    const lines = out.split(/\r?\n/).filter((l) => l.length > 0);
    expect(lines[0]).toBe('value');
    expect(lines[1]).toBe('42');
  });

  it('formats an array of primitives as a one-column "value" CSV', () => {
    const out = formatCsv(['a', 'b', 1, null]);
    const lines = out.split(/\r?\n/).filter((l) => l.length > 0);
    expect(lines[0]).toBe('value');
    expect(lines).toContain('a');
    expect(lines).toContain('b');
    expect(lines).toContain('1');
  });

  it('handles a heterogeneous array (object row, then primitive row)', () => {
    const row1 = { id: 'a', name: 'A' };
    // Primitive mixed in — exercises the `item === null || typeof !== object` branch inside formatArray.
    const out = formatCsv([row1, 42 as unknown as typeof row1], ['id', 'name']);
    const lines = out.split(/\r?\n/).filter((l) => l.length > 0);
    expect(lines[0]).toBe('id,name');
    expect(lines[1]).toBe('a,A');
    // The primitive row fills only the first column.
    expect(lines[2]).toBe('42,');
  });

  it('falls back to "[unserializable]" when cellValue encounters a circular reference', () => {
    interface Loop {
      id: string;
      self?: unknown;
    }
    const obj: Loop = { id: 'abc' };
    obj.self = obj;
    // Force `self` to be selected as a column so cellValue walks into JSON.stringify.
    const out = formatCsv([obj], ['id', 'self']);
    expect(out).toContain('[unserializable]');
  });
});
