import Link from 'next/link';
import { StoryGrid } from '@ds/components/story-row/StoryRow';
import { EmptyState } from '@ds/components/empty-state/EmptyState';
import type { StoryStatus } from '@ds/components/story-card/StoryCard';

export const dynamic = 'force-dynamic';

type Card = {
  id: string;
  slug: string;
  title: string;
  coverUrl?: string | null;
  authorDisplayName?: string;
  genreName?: string;
  status?: string;
};

export default async function GenrePage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const origin = process.env.API_ORIGIN || 'http://localhost:4000';
  const url = new URL('/api/v1/stories', origin);
  url.searchParams.set('filter[genre]', slug);
  url.searchParams.set('page', '1');
  url.searchParams.set('pageSize', '24');
  let items: Card[] = [];
  let title = slug;
  try {
    const res = await fetch(url, { cache: 'no-store' });
    if (res.ok) {
      const data = (await res.json()) as { items?: Card[] };
      items = data.items || [];
      title = items[0]?.genreName || slug;
    }
  } catch {
    items = [];
  }
  return (
    <section className="panel" data-testid="genre-page">
      <p>
        <Link href="/">← Trang chủ</Link>
      </p>
      <h1>Thể loại {title}</h1>
      {items.length ? (
        <StoryGrid
          testId="genre-grid"
          items={items.map((story) => ({
            title: story.title,
            author: story.authorDisplayName || 'Tác giả',
            coverUrl: story.coverUrl || undefined,
            genres: story.genreName ? [story.genreName] : [],
            status: (story.status as StoryStatus) || 'ongoing',
            href: `/stories/${story.slug}`,
            testId: `home-story-${story.slug}`,
          }))}
        />
      ) : (
        <EmptyState
          testId="genre-empty"
          title="Chưa có truyện trong thể loại này"
          description="Khi có truyện công khai, danh sách sẽ hiện tại đây."
        />
      )}
    </section>
  );
}
