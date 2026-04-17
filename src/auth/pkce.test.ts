/**
 * Unit tests for the PKCE primitives.
 *
 * The verifier, challenge, and state helpers are pure functions on top of
 * `node:crypto` so every assertion in here is deterministic once the
 * dependencies are mocked or when testing known fixtures.
 */

import { createHash } from 'node:crypto';

import { describe, expect, it } from 'vitest';

import {
  generateCodeChallenge,
  generateCodeVerifier,
  generateState,
} from './pkce.js';

const BASE64_URL_PATTERN = /^[A-Za-z0-9_-]+$/;

describe('generateCodeVerifier', () => {
  it('returns a verifier with the default length (64) when no argument supplied', () => {
    const verifier = generateCodeVerifier();
    expect(verifier).toHaveLength(64);
  });

  it('returns a verifier in the RFC 7636 length range [43, 128]', () => {
    for (const length of [43, 64, 96, 128]) {
      const verifier = generateCodeVerifier(length);
      expect(verifier).toHaveLength(length);
      expect(verifier.length).toBeGreaterThanOrEqual(43);
      expect(verifier.length).toBeLessThanOrEqual(128);
    }
  });

  it('produces only base64url-safe characters ([A-Za-z0-9_-])', () => {
    for (let i = 0; i < 32; i += 1) {
      const verifier = generateCodeVerifier();
      expect(verifier).toMatch(BASE64_URL_PATTERN);
    }
  });

  it('never emits `+`, `/`, or `=` padding', () => {
    for (let i = 0; i < 32; i += 1) {
      const verifier = generateCodeVerifier(128);
      expect(verifier.includes('+')).toBe(false);
      expect(verifier.includes('/')).toBe(false);
      expect(verifier.includes('=')).toBe(false);
    }
  });

  it('rejects non-integer / out-of-range lengths', () => {
    expect(() => generateCodeVerifier(42)).toThrow(RangeError);
    expect(() => generateCodeVerifier(129)).toThrow(RangeError);
    expect(() => generateCodeVerifier(64.5)).toThrow(RangeError);
    expect(() => generateCodeVerifier(Number.NaN)).toThrow(RangeError);
  });

  it('produces 100 unique verifiers in a row (collision-free within a run)', () => {
    const seen = new Set<string>();
    for (let i = 0; i < 100; i += 1) {
      seen.add(generateCodeVerifier());
    }
    expect(seen.size).toBe(100);
  });
});

describe('generateCodeChallenge', () => {
  it('returns exactly 43 chars (SHA-256 -> 32 bytes -> 43 base64url chars)', async () => {
    const challenge = await generateCodeChallenge('some-verifier-value');
    expect(challenge).toHaveLength(43);
  });

  it('produces only base64url-safe characters with no padding', async () => {
    const challenge = await generateCodeChallenge(generateCodeVerifier());
    expect(challenge).toMatch(BASE64_URL_PATTERN);
    expect(challenge.includes('=')).toBe(false);
  });

  it('is deterministic for a known verifier (regression fixture)', async () => {
    // RFC 7636 Appendix B reference vector.
    // verifier:  "dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk"
    // challenge: "E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM"
    const verifier = 'dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk';
    const expected = 'E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM';
    const challenge = await generateCodeChallenge(verifier);
    expect(challenge).toBe(expected);
  });

  it('matches an independently computed SHA-256 base64url digest', async () => {
    const verifier = generateCodeVerifier();
    const expected = createHash('sha256')
      .update(Buffer.from(verifier, 'ascii'))
      .digest('base64')
      .replace(/\+/g, '-')
      .replace(/\//g, '_')
      .replace(/=+$/, '');
    const actual = await generateCodeChallenge(verifier);
    expect(actual).toBe(expected);
  });
});

describe('generateState', () => {
  it('returns only base64url characters', () => {
    for (let i = 0; i < 32; i += 1) {
      expect(generateState()).toMatch(BASE64_URL_PATTERN);
    }
  });

  it('produces 100 unique values in a row', () => {
    const seen = new Set<string>();
    for (let i = 0; i < 100; i += 1) {
      seen.add(generateState());
    }
    expect(seen.size).toBe(100);
  });

  it('respects a custom byte length', () => {
    const state = generateState(32);
    // 32 bytes base64-encoded with no padding = 43 chars (ceil(32*4/3) trimmed).
    expect(state.length).toBe(43);
    expect(state).toMatch(BASE64_URL_PATTERN);
  });

  it('rejects non-positive-integer byte lengths', () => {
    expect(() => generateState(0)).toThrow(RangeError);
    expect(() => generateState(-1)).toThrow(RangeError);
    expect(() => generateState(2.5)).toThrow(RangeError);
    expect(() => generateState(Number.NaN)).toThrow(RangeError);
  });
});
