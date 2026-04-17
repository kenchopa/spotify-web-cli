import { describe, expect, it } from 'vitest';

import { formatTable } from './table.js';

// eslint-disable-next-line no-control-regex
const ANSI_REGEX = /\u001b\[[0-9;]*m/g;
function stripAnsi(s: string): string {
  return s.replace(ANSI_REGEX, '');
}

interface TrackRow {
  id: string;
  name: string;
  duration_ms: number;
  preview_url: string | null;
}

const trackFixture: TrackRow = {
  id: 'abc',
  name: 'Hello',
  duration_ms: 180000,
  preview_url: null,
};

const trackFixture2: TrackRow = {
  id: 'def',
  name: 'World',
  duration_ms: 200000,
  preview_url: 'https://example.com/preview.mp3',
};

describe('formatTable', () => {
  it('renders every column name in the header row for an array', () => {
    const out = stripAnsi(formatTable([trackFixture, trackFixture2]));
    expect(out).toContain('id');
    expect(out).toContain('name');
    expect(out).toContain('duration_ms');
    expect(out).toContain('preview_url');
    expect(out).toMatchInlineSnapshot(`
      "┌─────┬───────┬─────────────┬─────────────────────────────────┐
      │ id  │ name  │ duration_ms │ preview_url                     │
      ├─────┼───────┼─────────────┼─────────────────────────────────┤
      │ abc │ Hello │ 180000      │                                 │
      ├─────┼───────┼─────────────┼─────────────────────────────────┤
      │ def │ World │ 200000      │ https://example.com/preview.mp3 │
      └─────┴───────┴─────────────┴─────────────────────────────────┘"
    `);
  });

  it('renders a single object as a two-column key/value vertical layout', () => {
    const out = stripAnsi(formatTable(trackFixture));
    expect(out).toContain('key');
    expect(out).toContain('value');
    expect(out).toContain('id');
    expect(out).toContain('abc');
    expect(out).toContain('duration_ms');
    expect(out).toContain('180000');
    // Rough structural sanity — header row + 4 fields = 5 lines with pipes.
    const rows = out.split('\n').filter((l) => l.includes('│'));
    expect(rows.length).toBeGreaterThanOrEqual(5);
  });

  it('appends a "showing X of Y" subtitle when input is a Paging envelope', () => {
    const paging = {
      href: 'https://api.spotify.com/v1/me/tracks',
      items: [trackFixture, trackFixture2],
      limit: 20,
      next: null,
      offset: 0,
      previous: null,
      total: 137,
    };
    const out = stripAnsi(formatTable(paging));
    expect(out).toContain('showing 2 of 137');
    // Subtitle should be the last line.
    const lastLine = out.trimEnd().split('\n').pop();
    expect(lastLine).toBe('showing 2 of 137');
    // And the table portion should still have the column headers.
    expect(out).toContain('id');
    expect(out).toContain('name');
  });

  it('truncates long string cells with a trailing ellipsis', () => {
    const longString = 'x'.repeat(200);
    const out = stripAnsi(
      formatTable([{ id: 'abc', blob: longString }], ['id', 'blob']),
    );
    // Implementation uses the unicode ellipsis (\u2026).
    expect(out).toContain('\u2026');
    // Raw 200-char string must not appear untruncated.
    expect(out).not.toContain(longString);
    // Cell max is 80 chars — there should be a run of exactly (80-1) x's
    // followed by the ellipsis.
    expect(out).toMatch(/x{79}\u2026/);
  });

  it('renders null field values as an empty cell (not "null")', () => {
    const out = stripAnsi(formatTable([trackFixture]));
    // preview_url is null in the fixture. Ensure the literal word "null"
    // never appears in the cell.
    expect(out).not.toContain('null');
  });

  it('renders nested objects as JSON-stringified, truncated values', () => {
    const deep = {
      id: 'abc',
      artist: {
        id: 'ar1',
        name: 'A very long artist name that should easily exceed the nested column cap',
        genres: ['rock', 'indie', 'alt-rock', 'alternative', 'post-rock'],
      },
    };
    const out = stripAnsi(formatTable([deep], ['id', 'artist']));
    // Nested column should render as JSON and be ellipsized.
    expect(out).toContain('{"id":"ar1"');
    expect(out).toContain('\u2026');
  });

  it('renders only the listed columns when `columns` is provided', () => {
    const out = stripAnsi(formatTable([trackFixture, trackFixture2], ['id']));
    expect(out).toContain('id');
    expect(out).not.toContain('duration_ms');
    expect(out).not.toContain('preview_url');
    expect(out).not.toContain('name');
  });
});
