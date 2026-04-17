/**
 * Markets resource — 1:1 with `docs/api/markets.md`.
 *
 * @module resources/markets
 */

import { type HttpClient } from '../client/http.js';

// ---------------------------------------------------------------------------
// Get Available Markets
// ---------------------------------------------------------------------------

export interface GetAvailableMarketsOutput {
  markets: string[];
}

/** @see docs/api/markets.md#get-available-markets */
export function getAvailableMarkets(
  client: HttpClient,
): Promise<GetAvailableMarketsOutput> {
  return client.get<GetAvailableMarketsOutput>('/markets');
}
