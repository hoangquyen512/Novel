'use client';

import { useEffect, useState } from 'react';
import { StoryCardView, StoryCardData } from '@/components/StoryCardView';
import { api } from '@/lib/api';

type Genre = { id: string; name: string; slug: string };

export default function ExplorePage() {
  const [items, setItems] = useState<StoryCardData[] | null>(null);
  const [genres, setGenres] = useState<Genre[]>([]);
  const [genre, setGenre] = useState('');
  const [status, setStatus] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    api<{ items: Genre[] }>('/genres')
      .then((data) => setGenres(data.items))
      .catch(() => setGenres([]));
  }, []);

  useEffect(() => {
    const params = new URLSearchParams();
    if (genre) params.set('genre', genre);
    if (status) params.set('status', status);
    setError('');
    api<{ items: StoryCardData[] }>(`/stories?${params.toString()}`)
      .then((data) => setItems(data.items))
      .catch((err: { problem?: { detail?: string }; message?: string }) => {
        setError(err.problem?.detail || err.message || 'Không tải được danh sách.');
        setItems([]);
      });
  }, [genre, status]);

  return (
    <section className="panel" data-testid="explore-page">
      <h1>Khám phá</h1>
      <div className="row" style={{ marginBottom: '1rem' }}>
        <label>
          Thể loại{' '}
          <select data-testid="explore-genre" value={genre} onChange={(e) => setGenre(e.target.value)}>
            <option value="">Tất cả</option>
            {genres.map((g) => (
              <option key={g.id} value={g.slug}>
                {g.name}
              </option>
            ))}
          </select>
        </label>
        <label>
          Trạng thái{' '}
          <select data-testid="explore-status" value={status} onChange={(e) => setStatus(e.target.value)}>
            <option value="">Tất cả</option>
            <option value="ongoing">Đang ra</option>
            <option value="completed">Hoàn thành</option>
            <option value="hiatus">Tạm ngưng</option>
          </select>
        </label>
      </div>
      {error ? (
        <div className="alert alert-error" data-testid="explore-error">
          {error}
        </div>
      ) : null}
      {items === null ? <p>Đang tải…</p> : null}
      {items && items.length === 0 && !error ? <p data-testid="explore-empty">Không có truyện phù hợp.</p> : null}
      <div className="story-grid">
        {(items || []).map((story) => (
          <StoryCardView key={story.id} story={story} href={`/stories/${story.slug}`} />
        ))}
      </div>
    </section>
  );
}
