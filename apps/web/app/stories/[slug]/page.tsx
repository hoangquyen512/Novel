'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import { api, fetchMe } from '@/lib/api';
import { ResumeBanner } from '@ds/components/resume-banner/ResumeBanner';
import { statusText, visibilityText } from '@/components/StoryCardView';

type StoryDetail = {
  id?: string;
  title: string;
  slug: string;
  summary?: string;
  description?: string;
  coverUrl?: string | null;
  coverHeaderUrl?: string | null;
  authorDisplayName?: string;
  status: string;
  visibility: string;
  genreName?: string;
  tags?: string[];
  chapterCount?: number;
  wordCount?: number;
  downloadPolicy?: string;
  publishedChapters?: { number: number; title: string; wordCount?: number }[];
};

const downloadLabel: Record<string, string> = {
  none: 'Không cho tải',
  followers: 'Chỉ người theo dõi được tải',
  public: 'Ai cũng được tải',
};

export default function StoryDetailPage() {
  const params = useParams<{ slug: string }>();
  const slug = params.slug;
  const [story, setStory] = useState<StoryDetail | null>(null);
  const [error, setError] = useState('');
  const [resume, setResume] = useState<{ number: number; blockId: string } | null>(null);
  const [shelf, setShelf] = useState('');
  const [loggedIn, setLoggedIn] = useState(false);

  useEffect(() => {
    if (!slug) return;
    setError('');
    api<StoryDetail>(`/stories/${slug}`)
      .then(setStory)
      .catch((err: { status?: number; problem?: { code?: string; detail?: string }; message?: string }) => {
        setError(err.problem?.detail || err.message || 'Không tải được truyện.');
        setStory(null);
      });
    fetchMe().then(async (me) => {
      if (!me) return;
      setLoggedIn(true);
      const detail = await api<{ id: string }>(`/stories/${slug}`).catch(() => null);
      if (!detail?.id) return;
      const [progress, library] = await Promise.all([
        api<{ progress: { chapterNumber: number; blockId: string; chapterId: string } | null }>(
          `/me/reading-progress?story_id=${detail.id}`,
        ).catch(() => ({ progress: null })),
        api<{ items: { storyId: string; group: string }[] }>('/me/library').catch(() => ({ items: [] })),
      ]);
      if (progress.progress?.chapterNumber) {
        setResume({ number: progress.progress.chapterNumber, blockId: progress.progress.blockId });
      }
      const row = library.items.find((item) => item.storyId === detail.id);
      if (row) setShelf(row.group);
    });
  }, [slug]);

  async function saveShelf(group: string) {
    if (!story) return;
    const detail = await api<{ id: string }>(`/stories/${slug}`);
    const saved = await api<{ group: string }>('/me/library', { method: 'POST', json: { storyId: detail.id, group } });
    setShelf(saved.group);
  }

  return (
    <section className="panel" data-testid="story-detail-page">
      {error ? (
        <div className="alert alert-error" data-testid="story-detail-error">
          {error}
        </div>
      ) : null}
      {!story && !error ? <p>Đang tải…</p> : null}
      {story ? (
        <header className="story-header" data-testid="story-header">
          {story.coverHeaderUrl || story.coverUrl ? (
            <img src={story.coverHeaderUrl || story.coverUrl || ''} alt="" width={160} height={240} />
          ) : (
            <div className="story-card-ph" />
          )}
          <div>
            <h1 data-testid="story-header-title">{story.title}</h1>
            <p data-testid="story-header-author">
              {story.authorDisplayName} · {statusText(story.status)} · {visibilityText(story.visibility)}
            </p>
            {story.genreName ? <span className="badge">{story.genreName}</span> : null}
            {(story.tags || []).map((tag) => (
              <span className="badge" key={tag}>
                {tag}
              </span>
            ))}
            {story.status === 'hiatus' ? (
              <div className="alert alert-info" data-testid="hiatus-warning">
                Truyện đang tạm ngưng. Các chương đã đăng vẫn đọc được.
              </div>
            ) : null}
            <p data-testid="story-header-synopsis">{story.summary || story.description}</p>
            <p data-testid="story-download-policy">{downloadLabel[story.downloadPolicy || 'none']}</p>
            <p className="meta" data-testid="story-stats">
              {story.chapterCount ?? 0} chương đã đăng · {(story.wordCount ?? 0).toLocaleString('vi-VN')} chữ
            </p>
            {resume ? (
              <ResumeBanner
                chapterLabel={`Chương ${resume.number}`}
                onResume={() => {
                  window.location.href = `/stories/${slug}/read/${resume.number}`;
                }}
              />
            ) : null}
            {loggedIn ? (
              <p data-testid="story-shelf">
                {(['reading', 'later', 'finished'] as const).map((group) => (
                  <button key={group} type="button" className="btn" data-testid={`shelf-${group}`} onClick={() => void saveShelf(group)}>
                    {group === 'reading' ? 'Đang đọc' : group === 'later' ? 'Đọc sau' : 'Đã đọc xong'}
                    {shelf === group ? ' ·' : ''}
                  </button>
                ))}
              </p>
            ) : null}
            <ol data-testid="story-toc">
              {(story.publishedChapters || []).map((chapter) => (
                <li key={chapter.number}>
                  <Link href={`/stories/${slug}/read/${chapter.number}`}>
                    Chương {chapter.number} · {chapter.title}
                  </Link>
                </li>
              ))}
            </ol>
            <Link href="/stories">Về khám phá</Link>
          </div>
        </header>
      ) : null}
    </section>
  );
}
