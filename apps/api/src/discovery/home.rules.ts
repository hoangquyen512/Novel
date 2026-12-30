/** Home catalog rules. Expectations come from BR-DIS-HOME-*, not from callers. */

export const HOME_SECTION_LIMIT = 12;
export const TRENDING_WINDOW_MS = 7 * 24 * 60 * 60 * 1000;

export type HomeCandidate = {
  id: string;
  publishedAt: Date | null;
  status: string;
  visibility: string;
  deletedAt: Date | null;
  lastChapterPublishedAt: Date | null;
};

export function isHomeEligible(story: HomeCandidate): boolean {
  if (story.deletedAt) return false;
  if (story.visibility !== 'public') return false;
  if (!story.publishedAt) return false;
  if (!['ongoing', 'completed', 'hiatus'].includes(story.status)) return false;
  return true;
}

export function pickNewStories<T extends HomeCandidate>(stories: T[]): T[] {
  return stories
    .filter(isHomeEligible)
    .sort((a, b) => (b.publishedAt as Date).getTime() - (a.publishedAt as Date).getTime())
    .slice(0, HOME_SECTION_LIMIT);
}

export function pickRecentlyUpdated<T extends HomeCandidate>(stories: T[]): T[] {
  return stories
    .filter(
      (story) =>
        isHomeEligible(story) &&
        story.status === 'ongoing' &&
        story.lastChapterPublishedAt != null,
    )
    .sort(
      (a, b) =>
        (b.lastChapterPublishedAt as Date).getTime() - (a.lastChapterPublishedAt as Date).getTime(),
    )
    .slice(0, HOME_SECTION_LIMIT);
}

export function pickTrending<T extends HomeCandidate>(
  stories: T[],
  readsInWindow: Map<string, number>,
): T[] {
  return stories
    .filter((story) => isHomeEligible(story) && (readsInWindow.get(story.id) || 0) > 0)
    .sort((a, b) => {
      const byReads = (readsInWindow.get(b.id) || 0) - (readsInWindow.get(a.id) || 0);
      if (byReads !== 0) return byReads;
      return (b.publishedAt as Date).getTime() - (a.publishedAt as Date).getTime();
    })
    .slice(0, HOME_SECTION_LIMIT);
}

export function lastPublishedAt(
  chapters: { status: string; publishedAt: Date | null }[],
): Date | null {
  let latest: Date | null = null;
  for (const chapter of chapters) {
    if (chapter.status !== 'published' || !chapter.publishedAt) continue;
    if (!latest || chapter.publishedAt.getTime() > latest.getTime()) latest = chapter.publishedAt;
  }
  return latest;
}
