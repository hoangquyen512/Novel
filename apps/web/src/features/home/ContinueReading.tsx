'use client';

import { useEffect, useState } from 'react';
import { StoryCard } from '@ds/components/story-card/StoryCard';
import { EmptyState } from '@ds/components/empty-state/EmptyState';
import { Skeleton } from '@ds/components/skeleton/Skeleton';
import { api, fetchMe } from '@/lib/api';
import { HomeStory, toStoryCard } from './home-data';

type ContinueItem = {
  story: HomeStory;
  chapterNumber: number;
  position: number;
};

export function ContinueReading() {
  const [phase, setPhase] = useState<'idle' | 'loading' | 'ready' | 'error'>('idle');
  const [items, setItems] = useState<ContinueItem[]>([]);

  useEffect(() => {
    let cancel = false;
    (async () => {
      const me = await fetchMe();
      if (cancel) return;
      if (!me) return;
      setPhase('loading');
      try {
        const data = await api<{ items: ContinueItem[] }>('/me/continue-reading');
        if (cancel) return;
        setItems(data.items || []);
        setPhase('ready');
      } catch {
        if (!cancel) setPhase('error');
      }
    })();
    return () => {
      cancel = true;
    };
  }, []);

  if (phase === 'idle') return null;
  if (phase === 'loading') return <Skeleton testId="home-continue-skeleton" />;
  if (phase === 'error') {
    return (
      <EmptyState
        testId="home-continue-error"
        title="Không tải được tiến độ đọc"
        description="Thử tải lại trang. Tiến độ không được lưu trên chính trang chủ."
      />
    );
  }
  if (!items.length) return null;

  return (
    <section data-testid="home-continue" aria-labelledby="home-continue-title">
      <h2 id="home-continue-title" className="home-block-title">
        Đọc tiếp
      </h2>
      <div className="home-continue-list">
        {items.map((item) => (
          <div key={item.story.id} data-testid={`home-continue-${item.story.slug}`}>
            <StoryCard layout="horizontal" {...toStoryCard(item.story)} />
            <p className="home-continue-meta">Đang đọc chương {item.chapterNumber}</p>
            <div className="home-continue-bar" aria-hidden>
              <span style={{ width: `${Math.round((item.position || 0) * 100)}%` }} />
            </div>
            <a className="btn btn-primary home-feature__cta" href={`/stories/${item.story.slug}/read/${item.chapterNumber}`}>
              Đọc tiếp — Chương {item.chapterNumber}
            </a>
          </div>
        ))}
      </div>
    </section>
  );
}
