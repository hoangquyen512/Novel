'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { StoryCardView, StoryCardData } from '@/components/StoryCardView';
import { api, ensureCsrf, fetchMe } from '@/lib/api';

export default function MyStoriesPage() {
  const [items, setItems] = useState<StoryCardData[] | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    (async () => {
      const me = await fetchMe();
      if (!me) {
        window.location.href = '/login';
        return;
      }
      try {
        await ensureCsrf();
        const data = await api<{ items: StoryCardData[] }>('/stories/mine');
        setItems(data.items);
      } catch (err) {
        const e = err as { problem?: { detail?: string }; message?: string };
        setError(e.problem?.detail || e.message || 'Không tải được truyện của bạn.');
        setItems([]);
      }
    })();
  }, []);

  return (
    <section className="panel" data-testid="my-stories-page">
      <div className="row" style={{ justifyContent: 'space-between' }}>
        <h1 style={{ margin: 0 }}>Truyện của tôi</h1>
        <Link className="btn btn-primary" style={{ width: 'auto' }} href="/stories/new" data-testid="create-story">
          Tạo truyện
        </Link>
      </div>
      {error ? (
        <div className="alert alert-error" data-testid="my-stories-error">
          {error}
        </div>
      ) : null}
      {items === null ? <p>Đang tải…</p> : null}
      {items && items.length === 0 && !error ? (
        <div className="empty-state" data-testid="my-stories-empty">
          <p>Bạn chưa có truyện nào.</p>
          <Link className="btn btn-primary" style={{ width: 'auto' }} href="/stories/new">
            Tạo truyện đầu tiên
          </Link>
        </div>
      ) : null}
      <div className="story-grid">
        {(items || []).map((story) => (
          <StoryCardView key={story.id} story={story} href={`/stories/${story.slug}/edit`} manage />
        ))}
      </div>
    </section>
  );
}
