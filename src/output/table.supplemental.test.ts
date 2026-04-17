/**
 * Supplemental unit tests for `formatTable` covering branches the primary
 * test file does not hit: null/undefined inputs, primitive inputs, empty
 * arrays, arrays of primitives, heterogeneous arrays (object + primitive),
 * and the circular-reference fallback in `stringifyCell`.
 */

import { describe, expect, it } from 'vitest';

import { formatTable } from './table.js';

// eslint-disable-next-line no-control-regex
const ANSI_REGEX = /\u001b\[[0-9;]*m/g;
function stripAnsi(s: string): string {
  return s.replace(ANSI_REGEX, '');
}

describe('formatTable supplemental branches', () => {
  it('returns empty string for undefined', () => {
    expect(formatTable(undefined)).toBe('');
  });

  it('returns empty string for null', () => {
    expect(formatTable(null)).toBe('');
  });

  it('renders a 1x1 table for a primitive value', () => {
    const out = stripAnsi(formatTable('hello'));
    expect(out).toContain('hello');
    // Single cell — no header row.
    expect(out).not.toContain('key');
    expect(out).not.toContain('value');
  });

  it('renders a 1x1 table for a numeric primitive', () => {
    const out = stripAnsi(formatTable(7));
    expect(out).toContain('7');
  });

  it('renders an empty array without columns as an empty table', () => {
    const out = stripAnsi(formatTable([]));
    // Either an empty string or a minimal table shell — just ensure no crash.
    expect(typeof out).toBe('string');
  });

  it('renders an empty array with explicit columns showing only the header', () => {
    const out = stripAnsi(formatTable([], ['name']));
    expect(out).toContain('name');
  });

  it('renders an array of primitives as a single-column "value" table', () => {
    const out = stripAnsi(formatTable(['a', 'b', 1]));
    expect(out).toContain('value');
    expect(out).toContain('a');
    expect(out).toContain('b');
    expect(out).toContain('1');
  });

  it('handles a heterogeneous array (object row, then primitive row)', () => {
    const rows = [{ id: 'a', name: 'A' }, 42 as unknown as { id: string; name: string }];
    const out = stripAnsi(formatTable(rows, ['id', 'name']));
    expect(out).toContain('a');
    expect(out).toContain('A');
    expect(out).toContain('42');
  });

  it('falls back to "[unserializable]" when stringifyCell encounters a circular reference', () => {
    interface Loop {
      id: string;
      self?: unknown;
    }
    const obj: Loop = { id: 'abc' };
    obj.self = obj;
    const out = stripAnsi(formatTable([obj], ['id', 'self']));
    expect(out).toContain('[unserializable]');
  });

  it('renders an empty Paging envelope as only the "showing 0 of N" subtitle', () => {
    const empty = {
      href: 'https://api.spotify.com/v1/me/tracks',
      items: [],
      limit: 20,
      next: null,
      offset: 0,
      previous: null,
      total: 137,
    };
    const out = stripAnsi(formatTable(empty));
    expect(out).toContain('showing 0 of 137');
  });
});
