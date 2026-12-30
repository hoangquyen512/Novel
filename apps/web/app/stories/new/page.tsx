'use client';

import { FormEvent, useEffect, useState } from 'react';
import { api, apiForm, ensureCsrf } from '@/lib/api';
import { cropCoverFile } from '@/lib/stories';

type Genre = { id: string; name: string; slug: string };

export default function NewStoryPage() {
  const [genres, setGenres] = useState<Genre[]>([]);
  const [title, setTitle] = useState('');
  const [summary, setSummary] = useState('');
  const [genreId, setGenreId] = useState('');
  const [tags, setTags] = useState('');
  const [language, setLanguage] = useState('vi');
  const [coverPreview, setCoverPreview] = useState('');
  const [coverBlob, setCoverBlob] = useState<Blob | null>(null);
  const [error, setError] = useState('');
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    api<{ items: Genre[] }>('/genres')
      .then((data) => {
        setGenres(data.items);
        if (data.items[0]) setGenreId(data.items[0].id);
      })
      .catch((err: { problem?: { detail?: string } }) => setError(err.problem?.detail || 'Không tải được thể loại.'));
  }, []);

  async function onCover(file: File | undefined) {
    if (!file) return;
    const blob = await cropCoverFile(file);
    setCoverBlob(blob);
    setCoverPreview(URL.createObjectURL(blob));
  }

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError('');
    setFieldErrors({});
    setLoading(true);
    try {
      await ensureCsrf();
      const created = await api<{ slug: string }>('/stories', {
        method: 'POST',
        json: {
          title,
          summary,
          primaryGenreId: genreId,
          language,
          tags: tags
            .split(',')
            .map((t) => t.trim())
            .filter(Boolean),
        },
      });
      if (coverBlob) {
        try {
          const form = new FormData();
          form.append('cover', new File([coverBlob], 'cover.jpg', { type: 'image/jpeg' }));
          const uploaded = await apiForm<{ coverUrl?: string | null; hasCover?: boolean }>(
            `/stories/${created.slug}/cover`,
            form,
          );
          if (!uploaded?.hasCover && !uploaded?.coverUrl) {
            window.location.href = `/stories/${created.slug}/edit?coverError=1`;
            return;
          }
        } catch {
          // Story already exists — send author to edit with a clear cover error.
          window.location.href = `/stories/${created.slug}/edit?coverError=1`;
          return;
        }
      }
      window.location.href = `/stories/${created.slug}/edit`;
    } catch (err) {
      const e2 = err as { problem?: { detail?: string; errors?: { field: string; message: string }[] }; message?: string };
      const map: Record<string, string> = {};
      for (const item of e2.problem?.errors || []) map[item.field] = item.message;
      setFieldErrors(map);
      setError(e2.problem?.detail || e2.message || 'Không tạo được truyện.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <section className="panel" data-testid="story-create-page">
      <h1>Tạo truyện</h1>
      <p className="lead">Truyện mới ở chế độ riêng tư, quyền tải mặc định là không cho tải.</p>
      {error ? (
        <div className="alert alert-error" role="alert" data-testid="story-create-error">
          {error}
        </div>
      ) : null}
      <form onSubmit={onSubmit}>
        <div className="field">
          <label htmlFor="title">Tên truyện</label>
          <input id="title" data-testid="story-title" value={title} minLength={3} maxLength={100} required onChange={(e) => setTitle(e.target.value)} />
          {fieldErrors.title ? <p className="hint">{fieldErrors.title}</p> : null}
        </div>
        <div className="field">
          <label htmlFor="summary">Tóm tắt</label>
          <textarea id="summary" data-testid="story-summary" maxLength={1000} rows={4} value={summary} onChange={(e) => setSummary(e.target.value)} />
          <p className="hint">{summary.length}/1000</p>
        </div>
        <div className="field">
          <label htmlFor="genre">Thể loại chính</label>
          <select id="genre" data-testid="story-genre" value={genreId} onChange={(e) => setGenreId(e.target.value)}>
            {genres.map((g) => (
              <option key={g.id} value={g.id}>
                {g.name}
              </option>
            ))}
          </select>
        </div>
        <div className="field">
          <label htmlFor="tags">Tag phụ (tối đa 5, cách nhau bằng dấu phẩy)</label>
          <input id="tags" data-testid="story-tags" value={tags} onChange={(e) => setTags(e.target.value)} placeholder="tu tiên, học đường" />
        </div>
        <div className="row">
          <div className="field" style={{ flex: 1 }}>
            <label htmlFor="language">Ngôn ngữ</label>
            <select id="language" data-testid="story-language" value={language} onChange={(e) => setLanguage(e.target.value)}>
              <option value="vi">Tiếng Việt</option>
              <option value="en">English</option>
            </select>
          </div>
        </div>
        <div className="field">
          <label htmlFor="cover">Ảnh bìa (cắt tỉ lệ 2:3)</label>
          <input
            id="cover"
            data-testid="story-cover"
            type="file"
            accept="image/jpeg,image/png,image/webp"
            onChange={(e) => onCover(e.target.files?.[0]).catch((err) => setError(String(err.message || err)))}
          />
          {coverPreview ? (
            <div className="cover-frame" data-testid="story-cover-preview">
              <img src={coverPreview} alt="Xem trước ảnh bìa đã cắt 2:3" width={160} height={240} />
            </div>
          ) : null}
        </div>
        <button className="btn btn-primary" data-testid="story-create-submit" disabled={loading} type="submit">
          {loading ? 'Đang lưu…' : 'Tạo truyện'}
        </button>
      </form>
    </section>
  );
}
