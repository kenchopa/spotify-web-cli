/**
 * Chapters resource — 1:1 with `docs/api/chapters.md`.
 *
 * @module resources/chapters
 */

import { type HttpClient } from '../client/http.js';
import { type ChapterObject, type Market } from '../client/types.js';

// ---------------------------------------------------------------------------
// Get Chapter
// ---------------------------------------------------------------------------

export interface GetChapterInput {
  id: string;
  market?: Market;
}
export type GetChapterOutput = ChapterObject;

/** @see docs/api/chapters.md#get-chapter */
export function getChapter(
  client: HttpClient,
  input: GetChapterInput,
): Promise<GetChapterOutput> {
  return client.get<GetChapterOutput>('/chapters/{id}', {
    pathParams: { id: input.id },
    query: { market: input.market },
  });
}

// ---------------------------------------------------------------------------
// Get Several Chapters
// ---------------------------------------------------------------------------

export interface GetSeveralChaptersInput {
  ids: readonly string[];
  market?: Market;
}
export interface GetSeveralChaptersOutput {
  chapters: (ChapterObject | null)[];
}

/** @see docs/api/chapters.md#get-several-chapters */
export function getSeveralChapters(
  client: HttpClient,
  input: GetSeveralChaptersInput,
): Promise<GetSeveralChaptersOutput> {
  return client.get<GetSeveralChaptersOutput>('/chapters', {
    query: { ids: input.ids, market: input.market },
  });
}
