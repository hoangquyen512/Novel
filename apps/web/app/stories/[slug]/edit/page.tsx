'use client';

import { FormEvent, useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import { api, apiForm, ensureCsrf, fetchMe } from '@/lib/api';
import { DOWNLOAD_OPTIONS, LICENSE_OPTIONS, STATUS_OPTIONS, VISIBILITY_OPTIONS, cropCoverFile } from '@/lib/stories';

type Genre = { id: string; name: string; slug: string };
type StoryForm = {
  id: string;
  title: string;
  slug: string;
  summary: string;
  version: number;
  status: string;
  visibility: string;
  language: string;
  primaryGenreId: string;
  licenseType: string;
  downloadPolicy: string;
  tags: string[];
  deletedAt: string | null;
  coverUrl?: string | null;
  hasCover?: boolean;
  chapterCount?: number;
  draftChapterCount?: number;
  totalChapterCount?: number;
};

export default function EditStoryPage() {
  const params = useParams<{ slug: string }>();
  const slug = params.slug;
  const [story, setStory] = useState<StoryForm | null>(null);
  const [genres, setGenres] = useState<Genre[]>([]);
  const [tab, setTab] = useState<'info' | 'visibility' | 'license'>('info');
  const [canEdit, setCanEdit] = useState(false);
  const [error, setError] = useState('');
  const [ok, setOk] = useState('');
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [confirmComplete, setConfirmComplete] = useState(false);
  const [changeSlug, setChangeSlug] = useState(false);
  const [slugDraft, setSlugDraft] = useState('');
  const [loading, setLoading] = useState(false);

  async function load() {
    await ensureCsrf();
    const me = await fetchMe();
    if (!me) {
      window.location.href = '/login';
      return;
    }
    const [detail, genreData, caps] = await Promise.all([
      api<StoryForm>(`/stories/${slug}`),
      api<{ items: Genre[] }>('/genres'),
      api<{ resource?: Record<string, string[]> }>(`/me/capabilities?resourceType=story&resourceId=${slug}`),
    ]);
    setGenres(genreData.items);
    setStory({ ...detail, summary: detail.summary || '' });
    setSlugDraft(detail.slug);
    setConfirmComplete(detail.status === 'completed');
    const actions = Object.values(caps.resource || {}).flat();
    setCanEdit(actions.includes('story.update'));
  }

  useEffect(() => {
    if (!slug) return;
    load()
      .then(() => {
        if (typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('coverError') === '1') {
          setTab('info');
          setError('Truyện đã tạo nhưng ảnh bìa chưa lưu được. Hãy chọn lại ảnh bìa bên dưới trước khi công khai.');
        }
      })
      .catch((err: { problem?: { detail?: string }; message?: string }) => {
        setError(err.problem?.detail || err.message || 'Không tải được truyện.');
      });
  }, [slug]);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (!story || !canEdit) return;
    setError('');
    setOk('');
    setLoading(true);
    try {
      await ensureCsrf();
      // Re-read from API so cover uploaded in another tab / after create is not missed.
      const latest = await api<StoryForm>(`/stories/${story.slug}`);
      const hasCover = !!(latest.hasCover || latest.coverUrl);
      if (story.visibility === 'public' && !hasCover) {
        setTab('info');
        setError('Cần tải ảnh bìa ở mục Thông tin chung trước khi công khai. Chọn file ảnh rồi đợi thông báo “Đã cập nhật ảnh bìa”.');
        setStory({ ...latest, summary: latest.summary || '', visibility: story.visibility, status: story.status });
        return;
      }
      if (story.visibility === 'public' && (latest.chapterCount ?? 0) < 1) {
        setTab('visibility');
        const draftHint =
          (latest.draftChapterCount ?? 0) > 0
            ? ` Bạn đang có ${latest.draftChapterCount} chương nháp — vào danh sách chương và bấm «Đăng tất cả chương nháp».`
            : ' Hãy tạo hoặc nhập chương (nhập Word sẽ tự đăng chương).';
        setError(`Chưa có chương đã đăng nên chưa công khai được.${draftHint}`);
        setStory({ ...latest, summary: latest.summary || '', visibility: story.visibility, status: story.status });
        return;
      }
      const saved = await api<StoryForm>(`/stories/${story.slug}`, {
        method: 'PATCH',
        headers: { 'If-Match': String(latest.version) },
        json: {
          title: story.title,
          summary: story.summary,
          primaryGenreId: story.primaryGenreId,
          language: story.language,
          status: story.status,
          visibility: story.visibility,
          downloadPolicy: story.downloadPolicy,
          licenseType: story.licenseType,
          tags: story.tags,
          version: latest.version,
          confirmCompleted: story.status === 'completed' ? confirmComplete : undefined,
          ...(changeSlug ? { slug: slugDraft } : {}),
        },
      });
      setStory({ ...saved, summary: saved.summary || '' });
      setOk('Đã lưu truyện.');
      if (saved.slug !== slug) window.location.href = `/stories/${saved.slug}/edit`;
    } catch (err) {
      const e2 = err as { problem?: { detail?: string }; message?: string };
      setError(e2.problem?.detail || e2.message || 'Không lưu được.');
    } finally {
      setLoading(false);
    }
  }

  async function onCover(file: File | undefined) {
    if (!file || !story) return;
    setError('');
    try {
      const blob = await cropCoverFile(file);
      const form = new FormData();
      form.append('cover', new File([blob], 'cover.jpg', { type: 'image/jpeg' }));
      await ensureCsrf();
      const saved = await apiForm<StoryForm>(`/stories/${story.slug}/cover`, form);
      setStory({ ...saved, summary: saved.summary || '' });
      setOk('Đã cập nhật ảnh bìa.');
    } catch (err) {
      const e2 = err as { problem?: { detail?: string }; message?: string };
      setError(e2.problem?.detail || e2.message || 'Không tải được ảnh bìa.');
    }
  }

  async function removeStory() {
    if (!story) return;
    await ensureCsrf();
    await api(`/stories/${story.slug}`, { method: 'DELETE' });
    window.location.href = '/stories/mine';
  }

  async function restoreStory() {
    if (!story) return;
    await ensureCsrf();
    const saved = await api<StoryForm>(`/stories/${story.slug}/restore`, { method: 'POST' });
    setStory({ ...saved, summary: saved.summary || '' });
    setConfirmDelete(false);
    setOk('Đã khôi phục truyện.');
  }

  if (!story && !error) return <section className="panel">Đang tải…</section>;

  return (
    <section className="panel" data-testid="story-edit-page">
      <h1>Cấu hình truyện</h1>
      {error ? (
        <div className="alert alert-error" data-testid="story-edit-error">
          {error}
        </div>
      ) : null}
      {ok ? (
        <div className="alert alert-success" data-testid="story-edit-ok">
          {ok}
        </div>
      ) : null}
      {!canEdit && story ? (
        <div className="alert alert-info" data-testid="story-edit-forbidden">
          Bạn không có quyền sửa truyện này.
        </div>
      ) : null}
      {story ? (
        <form onSubmit={onSubmit}>
          <div className="tabs" role="tablist">
            <button type="button" className="btn btn-secondary" aria-selected={tab === 'info'} data-testid="tab-info" onClick={() => setTab('info')}>
              Thông tin chung
            </button>
            <button type="button" className="btn btn-secondary" aria-selected={tab === 'visibility'} data-testid="tab-visibility" onClick={() => setTab('visibility')}>
              Hiển thị và quyền tải
            </button>
            <button type="button" className="btn btn-secondary" aria-selected={tab === 'license'} data-testid="tab-license" onClick={() => setTab('license')}>
              Bản quyền
            </button>
          </div>

          {tab === 'info' ? (
            <div data-testid="panel-info">
              <div className="field">
                <label htmlFor="title">Tên truyện</label>
                <input id="title" data-testid="edit-title" value={story.title} disabled={!canEdit} onChange={(e) => setStory({ ...story, title: e.target.value })} />
              </div>
              <div className="field">
                <label htmlFor="summary">Tóm tắt</label>
                <textarea id="summary" data-testid="edit-summary" rows={4} maxLength={1000} value={story.summary} disabled={!canEdit} onChange={(e) => setStory({ ...story, summary: e.target.value })} />
              </div>
              <div className="field">
                <label htmlFor="genre">Thể loại chính</label>
                <select id="genre" data-testid="edit-genre" value={story.primaryGenreId} disabled={!canEdit} onChange={(e) => setStory({ ...story, primaryGenreId: e.target.value })}>
                  {genres.map((g) => (
                    <option key={g.id} value={g.id}>
                      {g.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="field">
                <label htmlFor="tags">Tag</label>
                <input
                  id="tags"
                  data-testid="edit-tags"
                  disabled={!canEdit}
                  value={story.tags.join(', ')}
                  onChange={(e) =>
                    setStory({
                      ...story,
                      tags: e.target.value
                        .split(',')
                        .map((t) => t.trim())
                        .filter(Boolean),
                    })
                  }
                />
              </div>
              <label className="checkbox">
                <input type="checkbox" data-testid="edit-change-slug" checked={changeSlug} disabled={!canEdit} onChange={(e) => setChangeSlug(e.target.checked)} />
                Đổi slug (link cũ sẽ đổi)
              </label>
              {changeSlug ? (
                <div className="alert alert-info" data-testid="slug-warning">
                  Đổi slug làm hỏng liên kết đã chia sẻ và ảnh hưởng SEO.
                  <input data-testid="edit-slug" value={slugDraft} onChange={(e) => setSlugDraft(e.target.value)} />
                </div>
              ) : (
                <p className="hint">Slug hiện tại: {story.slug}</p>
              )}
              {canEdit ? (
                <div className="field">
                  <label htmlFor="cover">Ảnh bìa 2:3 (bắt buộc trước khi công khai)</label>
                  {story.coverUrl || story.hasCover ? (
                    <div className="cover-frame" data-testid="edit-cover-preview">
                      <img src={story.coverUrl || ''} alt="Ảnh bìa hiện tại" width={160} height={240} />
                    </div>
                  ) : (
                    <div className="cover-frame" data-testid="edit-cover-empty" style={{ display: 'grid', placeItems: 'center', color: 'var(--color-text-secondary)', fontSize: 13, padding: 8, textAlign: 'center' }}>
                      Chưa có ảnh bìa trong hệ thống
                    </div>
                  )}
                  <input id="cover" data-testid="edit-cover" type="file" accept="image/jpeg,image/png,image/webp" onChange={(e) => onCover(e.target.files?.[0])} />
                  <p className="hint">Chọn ảnh xong hệ thống tự cắt 2:3 và lưu ngay. Phải thấy ảnh ở trên mới công khai được.</p>
                </div>
              ) : null}
            </div>
          ) : null}

          {tab === 'visibility' ? (
            <div data-testid="panel-visibility">
              <div className="field">
                <label htmlFor="status">Trạng thái</label>
                <select
                  id="status"
                  data-testid="edit-status"
                  disabled={!canEdit}
                  value={story.status}
                  onChange={(e) => {
                    setStory({ ...story, status: e.target.value });
                    if (e.target.value !== 'completed') setConfirmComplete(false);
                  }}
                >
                  {STATUS_OPTIONS.map((o) => (
                    <option key={o.value} value={o.value}>
                      {o.label}
                    </option>
                  ))}
                </select>
              </div>
              {story.status === 'completed' ? (
                <label className="checkbox">
                  <input type="checkbox" data-testid="edit-confirm-complete" checked={confirmComplete} disabled={!canEdit} onChange={(e) => setConfirmComplete(e.target.checked)} />
                  Tôi xác nhận truyện đã hoàn thành
                </label>
              ) : null}
              <div className="field">
                <label htmlFor="visibility">Hiển thị</label>
                <select id="visibility" data-testid="edit-visibility" disabled={!canEdit} value={story.visibility} onChange={(e) => setStory({ ...story, visibility: e.target.value })}>
                  {VISIBILITY_OPTIONS.map((o) => (
                    <option key={o.value} value={o.value}>
                      {o.label}
                    </option>
                  ))}
                </select>
                {(story.chapterCount ?? 0) < 1 ? (
                  <p className="hint" data-testid="publish-chapter-hint">
                    {(story.draftChapterCount ?? 0) > 0
                      ? `${story.draftChapterCount} chương đang ở trạng thái nháp. Vào danh sách chương → «Đăng tất cả chương nháp». (Nhập Word lần mới sẽ tự đăng chương đủ nội dung.)`
                      : 'Cần ít nhất một chương đã đăng trước khi chọn Công khai. Nhập từ Word sẽ tự đăng chương.'}{' '}
                    <a href={`/stories/${slug}/chapters`}>Mở danh sách chương</a>
                  </p>
                ) : (
                  <p className="hint">{story.chapterCount} chương đã đăng · sẵn sàng công khai (nếu đủ ảnh bìa).</p>
                )}
              </div>
              <div className="field">
                <label htmlFor="download">Quyền tải</label>
                <select id="download" data-testid="edit-download" disabled={!canEdit} value={story.downloadPolicy} onChange={(e) => setStory({ ...story, downloadPolicy: e.target.value })}>
                  {DOWNLOAD_OPTIONS.map((o) => (
                    <option key={o.value} value={o.value}>
                      {o.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          ) : null}

          {tab === 'license' ? (
            <div data-testid="panel-license">
              <div className="field">
                <label htmlFor="license">Giấy phép</label>
                <select id="license" data-testid="edit-license" disabled={!canEdit} value={story.licenseType} onChange={(e) => setStory({ ...story, licenseType: e.target.value })}>
                  {LICENSE_OPTIONS.map((o) => (
                    <option key={o.value} value={o.value}>
                      {o.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          ) : null}

          {canEdit && !story.deletedAt ? (
            <button className="btn btn-primary" data-testid="story-save" disabled={loading} type="submit">
              {loading ? 'Đang lưu…' : 'Lưu thay đổi'}
            </button>
          ) : null}
        </form>
      ) : null}

      {canEdit && story && !story.deletedAt ? (
        <div style={{ marginTop: '1rem' }}>
          <button type="button" className="btn btn-danger" data-testid="story-delete" onClick={() => setConfirmDelete(true)}>
            Xóa truyện
          </button>
          {confirmDelete ? (
            <div className="alert alert-error" data-testid="confirm-dialog" role="dialog">
              <p>Xóa mềm trong 30 ngày. Truyện sẽ biến khỏi trang công khai.</p>
              <button type="button" className="btn btn-danger" data-testid="story-delete-confirm" onClick={() => removeStory().catch((err) => setError(err.problem?.detail || err.message))}>
                Xác nhận xóa
              </button>
              <button type="button" className="btn btn-secondary" onClick={() => setConfirmDelete(false)}>
                Hủy
              </button>
            </div>
          ) : null}
        </div>
      ) : null}
      {canEdit && story?.deletedAt ? (
        <button type="button" className="btn btn-primary" style={{ width: 'auto', marginTop: '1rem' }} data-testid="story-restore" onClick={() => restoreStory().catch((err) => setError(err.problem?.detail || err.message))}>
          Khôi phục
        </button>
      ) : null}
    </section>
  );
}
