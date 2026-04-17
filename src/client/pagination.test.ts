import { describe, expect, it, vi } from 'vitest';

import { collect, paginate } from './pagination.js';
import { type Paging } from './types.js';

function makePage<T>(
  items: T[],
  offset: number,
  limit: number,
  total: number,
  nextHref: string | null,
): Paging<T> {
  return {
    href: `https://api.spotify.com/v1/items?offset=${String(offset)}`,
    items,
    limit,
    next: nextHref,
    offset,
    previous: offset === 0 ? null : `prev`,
    total,
  };
}

describe('paginate', () => {
  it('yields all items across multiple pages in order', async () => {
    const pages: Paging<number>[] = [
      makePage([1, 2], 0, 2, 6, 'next'),
      makePage([3, 4], 2, 2, 6, 'next'),
      makePage([5, 6], 4, 2, 6, null),
    ];
    const fetchPage = vi.fn<(offset: number, limit: number) => Promise<Paging<number>>>(
      async (offset) => {
        const idx = offset / 2;
        const page = pages[idx];
        if (!page) throw new Error(`No page for offset ${String(offset)}`);
        return Promise.resolve(page);
      },
    );

    const results: number[] = [];
    for await (const item of paginate(fetchPage, { pageSize: 2 })) {
      results.push(item);
    }

    expect(results).toEqual([1, 2, 3, 4, 5, 6]);
    // Last page had next: null, so no 4th fetch.
    expect(fetchPage).toHaveBeenCalledTimes(3);
  });

  it('stops early when maxItems is reached', async () => {
    const pages: Paging<number>[] = [
      makePage([1, 2], 0, 2, 6, 'next'),
      makePage([3, 4], 2, 2, 6, 'next'),
      makePage([5, 6], 4, 2, 6, null),
    ];
    const fetchPage = vi.fn<(offset: number, limit: number) => Promise<Paging<number>>>(
      async (offset) => {
        const page = pages[offset / 2];
        if (!page) throw new Error(`No page for offset ${String(offset)}`);
        return Promise.resolve(page);
      },
    );

    const results: number[] = [];
    for await (const item of paginate(fetchPage, { pageSize: 2, maxItems: 4 })) {
      results.push(item);
    }

    expect(results).toEqual([1, 2, 3, 4]);
    // 2 pages consumed; third fetch not attempted because maxItems is reached
    // before asking for the next page.
    expect(fetchPage).toHaveBeenCalledTimes(2);
  });

  it('yields nothing when the first page is empty', async () => {
    const fetchPage = vi.fn<(offset: number, limit: number) => Promise<Paging<number>>>(
      async () => Promise.resolve(makePage<number>([], 0, 10, 0, null)),
    );

    const results: number[] = [];
    for await (const item of paginate(fetchPage)) {
      results.push(item);
    }

    expect(results).toEqual([]);
    expect(fetchPage).toHaveBeenCalledTimes(1);
  });

  it('collect() drains an async iterable into an array', async () => {
    const pages: Paging<string>[] = [
      makePage(['a', 'b'], 0, 2, 3, 'next'),
      makePage(['c'], 2, 2, 3, null),
    ];
    const fetchPage = vi.fn<(offset: number, limit: number) => Promise<Paging<string>>>(
      async (offset) => {
        const page = pages[offset / 2];
        if (!page) throw new Error(`No page for offset ${String(offset)}`);
        return Promise.resolve(page);
      },
    );

    const out = await collect(paginate(fetchPage, { pageSize: 2 }));
    expect(out).toEqual(['a', 'b', 'c']);
  });

  it('advances offset correctly across pages', async () => {
    const pages: Paging<number>[] = [
      makePage([10, 11, 12], 0, 3, 9, 'next'),
      makePage([13, 14, 15], 3, 3, 9, 'next'),
      makePage([16, 17, 18], 6, 3, 9, null),
    ];
    const observedOffsets: number[] = [];
    const observedLimits: number[] = [];
    const fetchPage = vi.fn<(offset: number, limit: number) => Promise<Paging<number>>>(
      async (offset, limit) => {
        observedOffsets.push(offset);
        observedLimits.push(limit);
        const page = pages[offset / 3];
        if (!page) throw new Error(`No page for offset ${String(offset)}`);
        return Promise.resolve(page);
      },
    );

    const all = await collect(paginate(fetchPage, { pageSize: 3 }));
    expect(all).toEqual([10, 11, 12, 13, 14, 15, 16, 17, 18]);
    expect(observedOffsets).toEqual([0, 3, 6]);
    expect(observedLimits).toEqual([3, 3, 3]);
  });

  it('honours a custom starting offset', async () => {
    const fetchPage = vi.fn<(offset: number, limit: number) => Promise<Paging<number>>>(
      async (offset) =>
        Promise.resolve(makePage([offset, offset + 1], offset, 2, 100, null)),
    );

    const results = await collect(paginate(fetchPage, { pageSize: 2, offset: 10 }));
    expect(results).toEqual([10, 11]);
    expect(fetchPage).toHaveBeenCalledWith(10, 2);
  });

  it('clamps pageSize to a minimum of 1', async () => {
    const fetchPage = vi.fn<(offset: number, limit: number) => Promise<Paging<number>>>(
      async (offset, limit) =>
        Promise.resolve(makePage<number>([], offset, limit, 0, null)),
    );

    await collect(paginate(fetchPage, { pageSize: 0 }));
    expect(fetchPage).toHaveBeenCalledWith(0, 1);
  });

  it('return() marks the iterator as done and prevents additional fetches', async () => {
    // DISCREPANCY: the iterator's `next()` drains the current buffer before
    // consulting `done`. Calling `return()` therefore stops *subsequent* page
    // loads but may still yield buffered items already in memory. This test
    // pins the current source behaviour.
    const pages: Paging<number>[] = [
      makePage([1, 2], 0, 2, 6, 'next'),
      makePage([3, 4], 2, 2, 6, 'next'),
    ];
    const fetchPage = vi.fn<(offset: number, limit: number) => Promise<Paging<number>>>(
      async (offset) => {
        const page = pages[offset / 2];
        if (!page) throw new Error(`No page for offset ${String(offset)}`);
        return Promise.resolve(page);
      },
    );

    const it_ = paginate(fetchPage, { pageSize: 2 });
    const first = await it_.next();
    expect(first.value).toBe(1);
    // Simulate a `break` — async iterator protocol calls return().
    const ret = await (it_.return?.(undefined) ?? Promise.resolve({ done: true, value: undefined }));
    expect(ret.done).toBe(true);
    // Drain any remaining buffered items — no new page fetches triggered.
    const remaining: number[] = [];
    for (;;) {
      const step = await it_.next();
      if (step.done === true) break;
      remaining.push(step.value);
    }
    expect(fetchPage).toHaveBeenCalledTimes(1);
    // Only the already-fetched first page could be surfaced.
    for (const v of remaining) {
      expect([2]).toContain(v);
    }
  });

  it('clamps negative offsets to 0', async () => {
    const fetchPage = vi.fn<(offset: number, limit: number) => Promise<Paging<number>>>(
      async (offset, limit) =>
        Promise.resolve(makePage<number>([], offset, limit, 0, null)),
    );

    await collect(paginate(fetchPage, { pageSize: 5, offset: -10 }));
    expect(fetchPage).toHaveBeenCalledWith(0, 5);
  });
});
