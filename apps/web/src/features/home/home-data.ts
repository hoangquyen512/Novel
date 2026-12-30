import type { StoryCardProps, StoryStatus } from '@ds/components/story-card/StoryCard';

export type HomeStory = {
  id: string;
  slug: string;
  title: string;
  description?: string;
  coverUrl: string | null;
  coverSrcSet: string | null;
  status: string;
  authorDisplayName: string;
  genre: { slug: string; name: string };
  publishedAt: string | null;
  lastChapterPublishedAt: string | null;
  publishedChapterCount?: number;
  lastChapterNumber?: number | null;
};

export type HomePayload = {
  newStories: HomeStory[];
  trendingStories: HomeStory[];
  recentlyUpdated: HomeStory[];
  genres: { slug: string; name: string }[];
  featuredBanners: { id: string; title: string; imageUrl: string; href: string; alt: string }[];
};

const STATUSES = new Set(['ongoing', 'completed', 'hiatus', 'draft']);

export function toStoryCard(story: HomeStory): Omit<StoryCardProps, 'layout'> {
  const status = (STATUSES.has(story.status) ? story.status : 'ongoing') as StoryStatus;
  return {
    title: story.title,
    author: story.authorDisplayName,
    coverUrl: story.coverUrl || undefined,
    coverSrcSet: story.coverSrcSet || undefined,
    genres: story.genre?.name ? [story.genre.name] : [],
    status,
    href: `/stories/${story.slug}`,
    testId: `home-story-${story.slug}`,
  };
}

function apiOrigin() {
  return process.env.API_ORIGIN || 'http://localhost:4000';
}

export async function fetchHome(): Promise<HomePayload | null> {
  const url = new URL('/api/v1/home', apiOrigin());
  const res = await fetch(url, { cache: 'no-store' });
  if (!res.ok) return null;
  return (await res.json()) as HomePayload;
}

export async function fetchSection(section: 'new' | 'trending' | 'recent') {
  const url = new URL(`/api/v1/discovery/sections/${section}`, apiOrigin());
  const res = await fetch(url, { cache: 'no-store' });
  if (!res.ok) return null;
  return (await res.json()) as { items: HomeStory[] };
}
