/**
 * Categories resource — 1:1 with `docs/api/categories.md`.
 *
 * Both endpoints carry a deprecation banner on Spotify's docs but remain
 * live; scaffolded for completeness so downstream builders can turn them on
 * if the lead decides to ship.
 *
 * @module resources/categories
 */

import { type HttpClient } from '../client/http.js';
import { type CategoryObject, type Paging } from '../client/types.js';

// ---------------------------------------------------------------------------
// Get Several Browse Categories
// ---------------------------------------------------------------------------

export interface GetSeveralBrowseCategoriesInput {
  locale?: string;
  limit?: number;
  offset?: number;
}
export interface GetSeveralBrowseCategoriesOutput {
  categories: Paging<CategoryObject>;
}

/** @see docs/api/categories.md#get-several-browse-categories */
export function getSeveralBrowseCategories(
  client: HttpClient,
  input?: GetSeveralBrowseCategoriesInput,
): Promise<GetSeveralBrowseCategoriesOutput> {
  return client.get<GetSeveralBrowseCategoriesOutput>('/browse/categories', {
    query: {
      locale: input?.locale,
      limit: input?.limit,
      offset: input?.offset,
    },
  });
}

// ---------------------------------------------------------------------------
// Get Single Browse Category
// ---------------------------------------------------------------------------

export interface GetSingleBrowseCategoryInput {
  category_id: string;
  locale?: string;
}
export type GetSingleBrowseCategoryOutput = CategoryObject;

/** @see docs/api/categories.md#get-single-browse-category */
export function getSingleBrowseCategory(
  client: HttpClient,
  input: GetSingleBrowseCategoryInput,
): Promise<GetSingleBrowseCategoryOutput> {
  return client.get<GetSingleBrowseCategoryOutput>(
    '/browse/categories/{category_id}',
    {
      pathParams: { category_id: input.category_id },
      query: { locale: input.locale },
    },
  );
}
