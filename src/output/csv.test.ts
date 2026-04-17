import { parse } from 'csv-parse/sync';
import { describe, expect, it } from 'vitest';

import { formatCsv } from './csv.js';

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

function parseCsv(input: string): Record<string, string>[] {
  return parse<Record<string, string>>(input, { columns: true });
}

describe('formatCsv', () => {
  it('round-trips an array of objects through csv-parse', () => {
    const out = formatCsv([trackFixture, trackFixture2]);
    const parsed = parseCsv(out);

    expect(parsed).toHaveLength(2);
    expect(parsed[0]).toEqual({
      id: 'abc',
      name: 'Hello',
      duration_ms: '180000',
      preview_url: '',
    });
    expect(parsed[1]).toEqual({
      id: 'def',
      name: 'World',
      duration_ms: '200000',
      preview_url: 'https://example.com/preview.mp3',
    });
  });

  it('emits a header row derived from the first item', () => {
    const out = formatCsv([trackFixture]);
    const firstLine = out.split('\n')[0];
    expect(firstLine).toBe('id,name,duration_ms,preview_url');
  });

  it('unwraps a Paging envelope to its items', () => {
    const paging = {
      href: 'https://api.spotify.com/v1/me/tracks',
      items: [trackFixture, trackFixture2],
      limit: 20,
      next: null,
      offset: 0,
      previous: null,
      total: 2,
    };
    const out = formatCsv(paging);
    const parsed = parseCsv(out);
    expect(parsed).toHaveLength(2);
    expect(parsed[0]?.id).toBe('abc');
    expect(parsed[1]?.id).toBe('def');
  });

  it('JSON-stringifies nested array values when explicitly requested as a column', () => {
    const row = {
      id: 'abc',
      name: 'Hello',
      artists: [{ name: 'A' }, { name: 'B' }],
    };
    const out = formatCsv([row], ['id', 'name', 'artists']);
    const parsed = parseCsv(out);
    expect(parsed[0]?.artists).toBe('[{"name":"A"},{"name":"B"}]');
  });

  it('emits only the header row when data is an empty array with explicit columns', () => {
    const out = formatCsv([], ['name']);
    expect(out.trim()).toBe('name');
  });

  it('emits a single-row CSV for a single object', () => {
    const out = formatCsv(trackFixture);
    const parsed = parseCsv(out);
    expect(parsed).toHaveLength(1);
    expect(parsed[0]).toEqual({
      id: 'abc',
      name: 'Hello',
      duration_ms: '180000',
      preview_url: '',
    });
  });

  it('selects only the requested columns when `columns` is provided', () => {
    const out = formatCsv([trackFixture, trackFixture2], ['id', 'duration_ms']);
    const parsed = parseCsv(out);
    expect(Object.keys(parsed[0] ?? {})).toEqual(['id', 'duration_ms']);
    expect(parsed[0]).toEqual({ id: 'abc', duration_ms: '180000' });
    expect(parsed[1]).toEqual({ id: 'def', duration_ms: '200000' });
  });
});
