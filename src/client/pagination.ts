/**
 * Pagination helpers for Spotify's offset-based `Paging<T>` responses.
 *
 * `paginate` walks pages on demand via `fetchPage(offset, limit)` and yields
 * each item; `collect` drains the iterator into an array. Consumers are free
 * to break out of the iterator early — `fetchPage` will not be called again.
 *
 * @module client/pagination
 */

import { type Paging } from './types.js';

export interface PaginateOptions {
  /** Page size passed to `fetchPage`. Default: 50 (the Spotify max). */
  pageSize?: number;
  /** Cap on total items yielded. Default: unbounded. */
  maxItems?: number;
  /** Starting offset. Default: 0. */
  offset?: number;
}

const DEFAULT_PAGE_SIZE = 50;

/**
 * Walk a paged endpoint as an async iterator.
 *
 * Stops when any of:
 *  - `page.next === null` (server says no more pages),
 *  - `page.items.length === 0` (defensive — avoids infinite loops on broken
 *    endpoints that return an empty page with a non-null `next`),
 *  - `maxItems` items have been yielded.
 */
export function paginate<T>(
  fetchPage: (offset: number, limit: number) => Promise<Paging<T>>,
  opts?: PaginateOptions,
): AsyncIterableIterator<T> {
  const pageSize = Math.max(1, opts?.pageSize ?? DEFAULT_PAGE_SIZE);
  const maxItems = opts?.maxItems;
  let offset = Math.max(0, opts?.offset ?? 0);
  let yielded = 0;
  let buffer: T[] = [];
  let bufferIndex = 0;
  let done = false;

  async function loadNextPage(): Promise<void> {
    if (done) return;
    const page = await fetchPage(offset, pageSize);
    buffer = page.items;
    bufferIndex = 0;
    if (buffer.length === 0) {
      done = true;
      return;
    }
    // Advance by the page size we requested so the server-side offset matches
    // our client-side tracking even when the server returns a short page.
    offset += buffer.length;
    if (page.next === null) {
      // We'll drain this buffer, then stop on the next load attempt.
      // Mark done only after the buffer is exhausted — handled in `next()`.
      pendingLastPage = true;
    }
  }

  let pendingLastPage = false;

  const iterator: AsyncIterableIterator<T> = {
    [Symbol.asyncIterator](): AsyncIterableIterator<T> {
      return iterator;
    },
    async next(): Promise<IteratorResult<T>> {
      if (maxItems !== undefined && yielded >= maxItems) {
        return { value: undefined, done: true };
      }
      if (bufferIndex >= buffer.length) {
        if (pendingLastPage) {
          done = true;
          pendingLastPage = false;
        }
        if (done) {
          return { value: undefined, done: true };
        }
        await loadNextPage();
        if (bufferIndex >= buffer.length) {
          return { value: undefined, done: true };
        }
      }
      const item = buffer[bufferIndex];
      bufferIndex += 1;
      yielded += 1;
      // `noUncheckedIndexedAccess` forces a narrowing — we've just bounds-checked.
      return { value: item as T, done: false };
    },
    async return(value?: T): Promise<IteratorResult<T>> {
      done = true;
      return Promise.resolve({ value: value as T, done: true });
    },
  };
  return iterator;
}

/**
 * Drain an async iterable into an array. Convenience wrapper — prefer
 * iterating directly for large pages to avoid buffering everything in memory.
 */
export async function collect<T>(it: AsyncIterable<T>): Promise<T[]> {
  const out: T[] = [];
  for await (const item of it) {
    out.push(item);
  }
  return out;
}
