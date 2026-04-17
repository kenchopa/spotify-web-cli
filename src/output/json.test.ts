import { describe, expect, it } from 'vitest';

import { CircularReferenceError, formatJson } from './json.js';

const trackFixture: any = {
  id: '4iV5W9uYEdYUVa79Axb7Rh',
  name: 'Everlong',
  duration_ms: 250000,
  artists: [{ id: 'a1', name: 'Foo Fighters' }],
  album: {
    id: 'al1',
    name: 'The Colour and the Shape',
    release_date: '1997-05-20',
  },
};

describe('formatJson', () => {
  it('pretty-prints with 2-space indent by default', () => {
    const out = formatJson({ a: 1, b: [2, 3] });
    expect(out).toMatchInlineSnapshot(`
      "{
        "a": 1,
        "b": [
          2,
          3
        ]
      }"
    `);
  });

  it('omits indentation when pretty=false', () => {
    const out = formatJson({ a: 1, b: [2, 3] }, false);
    expect(out).toBe('{"a":1,"b":[2,3]}');
  });

  it('returns empty string for root-level undefined', () => {
    expect(formatJson(undefined)).toBe('');
  });

  it('renders null as "null"', () => {
    expect(formatJson(null)).toBe('null');
  });

  it('renders primitive root values', () => {
    expect(formatJson(42)).toBe('42');
    expect(formatJson('hello')).toBe('"hello"');
    expect(formatJson(true)).toBe('true');
  });

  it('snapshot: matches a representative track payload', () => {
    expect(formatJson(trackFixture)).toMatchInlineSnapshot(`
      "{
        "id": "4iV5W9uYEdYUVa79Axb7Rh",
        "name": "Everlong",
        "duration_ms": 250000,
        "artists": [
          {
            "id": "a1",
            "name": "Foo Fighters"
          }
        ],
        "album": {
          "id": "al1",
          "name": "The Colour and the Shape",
          "release_date": "1997-05-20"
        }
      }"
    `);
  });

  it('throws CircularReferenceError with a readable path on cycles', () => {
    const root: any = { outer: { inner: {} } };
    root.outer.inner.loop = root.outer;

    let caught: unknown;
    try {
      formatJson(root);
    } catch (e) {
      caught = e;
    }
    expect(caught).toBeInstanceOf(CircularReferenceError);
    const err = caught as CircularReferenceError;
    expect(err.path).toBe('outer.inner.loop');
    expect(err.message).toContain('outer.inner.loop');
  });

  it('handles array index cycles', () => {
    const arr: any[] = [];
    arr.push({ self: arr });

    expect(() => formatJson(arr)).toThrow(CircularReferenceError);
  });
});
