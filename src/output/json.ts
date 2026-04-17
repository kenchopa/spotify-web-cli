/**
 * JSON output formatter.
 *
 * Wraps `JSON.stringify` with:
 *   - opt-in indentation (default pretty, 2-space).
 *   - a root-level `undefined` guard (stringify would otherwise return
 *     the literal string "undefined", which is never useful on stdout).
 *   - a circular-reference detector that throws with the offending path
 *     instead of the opaque TypeError `JSON.stringify` produces by default.
 *
 * @module output/json
 */

/**
 * Error thrown when the formatter detects a cycle in the input graph.
 * The message includes the dotted/bracketed path to the offending node
 * so callers can trace the source of the cycle.
 */
export class CircularReferenceError extends Error {
  readonly path: string;

  constructor(path: string) {
    super(`Cannot serialize circular reference at ${path}`);
    this.name = 'CircularReferenceError';
    this.path = path;
  }
}

/**
 * Stringify `data` as JSON.
 *
 * @param data    Any JSON-compatible value. Functions and symbols are dropped
 *                by `JSON.stringify` per spec.
 * @param pretty  Indent with 2 spaces when true (default). Pass `false` for
 *                the single-line compact form.
 * @returns       The JSON string. An empty string when `data` is `undefined`
 *                (since there is no valid JSON representation of `undefined`).
 * @throws        {CircularReferenceError} if the input graph contains a cycle.
 */
export function formatJson(data: unknown, pretty = true): string {
  if (data === undefined) return '';

  // Walk the graph ourselves so we can (a) detect cycles with a helpful
  // path, and (b) avoid duplicating `JSON.stringify`'s own internals.
  const seen = new WeakMap<object, string>();
  const replacer = (_key: string, value: unknown, path: string): unknown => {
    if (value !== null && typeof value === 'object') {
      const prior = seen.get(value);
      if (prior !== undefined) {
        throw new CircularReferenceError(path || '<root>');
      }
      seen.set(value, path || '<root>');
    }
    return value;
  };

  // JSON.stringify's replacer does not expose the full path, so we wrap it
  // with a tiny visitor that threads the current path through each call.
  const indent = pretty ? 2 : 0;
  return JSON.stringify(data, buildPathReplacer(replacer), indent);
}

/**
 * Wrap a path-aware replacer so it plugs into `JSON.stringify`.
 *
 * `JSON.stringify`'s native replacer does not give us the path, so we use
 * the fact that each invocation happens in depth-first order and track the
 * current location via a stack we push/pop based on holder identity.
 */
function buildPathReplacer(
  replacer: (key: string, value: unknown, path: string) => unknown,
): (this: unknown, key: string, value: unknown) => unknown {
  const stack: { holder: unknown; path: string }[] = [];

  return function pathReplacer(
    this: unknown,
    key: string,
    value: unknown,
  ): unknown {
    // Root invocation: the holder is `{ "": data }` and key is ''.
    while (stack.length > 0) {
      const top = stack[stack.length - 1];
      if (top === undefined || top.holder === this) break;
      stack.pop();
    }

    const top = stack[stack.length - 1];
    const parentPath = top?.path ?? '';
    const currentPath =
      key === ''
        ? ''
        : parentPath === ''
          ? Array.isArray(this)
            ? `[${key}]`
            : key
          : Array.isArray(this)
            ? `${parentPath}[${key}]`
            : `${parentPath}.${key}`;

    if (value !== null && typeof value === 'object') {
      stack.push({ holder: value, path: currentPath });
    }

    return replacer(key, value, currentPath);
  };
}
