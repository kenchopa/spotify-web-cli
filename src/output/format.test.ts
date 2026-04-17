import { Writable } from 'node:stream';

import { parse } from 'csv-parse/sync';
import { describe, expect, it } from 'vitest';

import { render, renderStream, type OutputFormat } from './format.js';
import { formatJson } from './json.js';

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

/** Minimal in-memory writable used as an injection target for renderStream. */
interface BufferStream {
  stream: NodeJS.WritableStream;
  read: () => string;
}

function bufferStream(): BufferStream {
  const chunks: Buffer[] = [];
  const stream = new Writable({
    write(chunk: Buffer | string, _encoding, cb) {
      chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
      cb();
    },
  });
  return {
    stream: stream as unknown as NodeJS.WritableStream,
    read: () => Buffer.concat(chunks).toString('utf8'),
  };
}

describe('render', () => {
  it('dispatches to formatJson for `json` format', () => {
    const data = { foo: 1 };
    expect(render(data, 'json')).toBe(formatJson(data));
  });

  it('honours the pretty=false option for json', () => {
    expect(render({ a: 1 }, 'json', { pretty: false })).toBe('{"a":1}');
  });

  it('dispatches to formatTable for `table` format and includes every column', () => {
    const out = stripAnsi(render([trackFixture, trackFixture2], 'table'));
    expect(out).toContain('id');
    expect(out).toContain('name');
    expect(out).toContain('duration_ms');
    expect(out).toContain('preview_url');
  });

  it('dispatches to formatCsv for `csv` format and round-trips through csv-parse', () => {
    const out = render([trackFixture, trackFixture2], 'csv');
    const parsed = parse<Record<string, string>>(out, { columns: true });
    expect(parsed).toHaveLength(2);
    expect(parsed[0]).toEqual({
      id: 'abc',
      name: 'Hello',
      duration_ms: '180000',
      preview_url: '',
    });
  });

  it('throws an actionable error for unknown formats', () => {
    expect(() => render({}, 'xml' as OutputFormat)).toThrowError(
      /Unknown output format "xml"/,
    );
    expect(() => render({}, 'xml' as OutputFormat)).toThrowError(
      /json, table, csv/,
    );
  });
});

describe('renderStream', () => {
  it('writes rendered output to the injected writable', () => {
    const { stream, read } = bufferStream();
    renderStream({ foo: 1 }, 'json', { stream, pretty: false });
    expect(read()).toBe('{"foo":1}\n');
  });

  it('appends a trailing newline when render output lacks one', () => {
    const { stream, read } = bufferStream();
    renderStream({ a: 1 }, 'json', { stream, pretty: false });
    expect(read().endsWith('\n')).toBe(true);
  });

  it('does not double up the newline when render output already ends with one', () => {
    const { stream, read } = bufferStream();
    // CSV output always ends with "\n" from csv-stringify; verify we don't
    // emit a second trailing newline.
    renderStream([trackFixture], 'csv', { stream });
    const text = read();
    expect(text.endsWith('\n')).toBe(true);
    expect(text.endsWith('\n\n')).toBe(false);
  });

  it('passes `columns` through to the underlying formatter', () => {
    const { stream, read } = bufferStream();
    renderStream([trackFixture, trackFixture2], 'csv', {
      stream,
      columns: ['id'],
    });
    const parsed = parse<Record<string, string>>(read(), { columns: true });
    expect(Object.keys(parsed[0] ?? {})).toEqual(['id']);
  });
});
