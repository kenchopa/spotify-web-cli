/**
 * PKCE primitives for the Authorization Code + PKCE flow.
 *
 * - {@link generateCodeVerifier} — cryptographically random verifier
 *   (43–128 base64url characters).
 * - {@link generateCodeChallenge} — SHA-256 of the verifier, base64url.
 * - {@link generateState} — opaque CSRF token, base64url.
 *
 * @module auth/pkce
 */

import { randomBytes, subtle } from 'node:crypto';

/**
 * Base64url-encode a byte buffer with no padding. RFC 7636 §4.2 requires
 * `[A-Z] / [a-z] / [0-9] / - / _` only.
 */
function toBase64Url(buf: Buffer | Uint8Array): string {
  const b64 = Buffer.from(buf).toString('base64');
  return b64.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

/**
 * Generate a PKCE code verifier.
 *
 * @param length - Target character length (RFC 7636 allows 43–128).
 *                 Defaults to `64` for a comfortable entropy margin.
 */
export function generateCodeVerifier(length = 64): string {
  if (!Number.isInteger(length) || length < 43 || length > 128) {
    throw new RangeError(
      `code verifier length must be an integer in [43,128], received ${String(length)}`,
    );
  }

  // Each base64url char encodes 6 bits. Over-generate and slice so the
  // result is always exactly `length` characters of verifier-safe chars.
  const bytesNeeded = Math.ceil((length * 6) / 8) + 4;
  const raw = randomBytes(bytesNeeded);
  return toBase64Url(raw).slice(0, length);
}

/**
 * SHA-256 hash `verifier`, then base64url-encode the digest with no padding.
 */
export async function generateCodeChallenge(verifier: string): Promise<string> {
  const digest = await subtle.digest('SHA-256', Buffer.from(verifier, 'ascii'));
  return toBase64Url(new Uint8Array(digest));
}

/**
 * Generate an opaque CSRF state token (base64url, no padding).
 *
 * @param byteLen - Number of random bytes before encoding. RFC 6749 §10.12
 *                  recommends ≥ 16. Defaults to `16`.
 */
export function generateState(byteLen = 16): string {
  if (!Number.isInteger(byteLen) || byteLen < 1) {
    throw new RangeError(`state byte length must be a positive integer, received ${String(byteLen)}`);
  }
  return toBase64Url(randomBytes(byteLen));
}
