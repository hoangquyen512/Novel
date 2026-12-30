'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { Banner } from '@ds/components/editor/Editor';
import { EmptyState } from '@ds/components/empty-state/EmptyState';
import { ChapterList, type ChapterListItemData } from '@ds/components/chapter-list/ChapterList';
import '@ds/components/chapter-list/chapter-list.css';
import { api, ensureCsrf, fetchMe } from '@/lib/api';

type Item = ChapterListItemData & { number: number; displayOrder: number; volumeId: string | null; version: number };
type Volume = { id: string; title: string; orderIndex: number };

export default function ChapterListPage() {
  const params = useParams<{ slug: string }>();
  const slug = params.slug;
  const [items, setItems] = useState<Item[]>([]);
  const [deleted, setDeleted] = useState<Item[]>([]);
  const [volumes, setVolumes] = useState<Volume[]>([]);
  const [canWrite, setCanWrite] = useState(false);
  const [error, setError] = useState('');
  const [ok, setOk] = useState('');
  const [volumeTitle, setVolumeTitle] = useState('');
  const [publishing, setPublishing] = useState(false);

  async function load() {
    const me = await fetchMe();
    const caps = me
      ? await api<{ resource?: Record<string, string[]> }>(`/me/capabilities?resourceType=story&resourceId=${slug}`)
      : { resource: {} };
    const actions = Object.values(caps.resource || {}).flat();
    const write = actions.includes('chapter.draft.write');
    setCanWrite(write);
    const data = await api<{ items: Item[]; deletedItems: Item[]; volumes: Volume[] }>(`/stories/${slug}/chapters`);
    setItems(data.items);
    setDeleted(data.deletedItems || []);
    setVolumes(data.volumes || []);
  }

  useEffect(() => {
    if (!slug) return;
    load().catch((err: { problem?: { detail?: string }; message?: string }) => {
      setError(err.problem?.detail || err.message || 'Không tải được chương.');
    });
  }, [slug]);

  async function move(index: number, direction: -1 | 1) {
    const next = items.slice();
    const target = index + direction;
    if (target < 0 || target >= next.length) return;
    const [row] = next.splice(index, 1);
    next.splice(target, 0, row);
    setItems(next);
    await ensureCsrf();
    await api(`/stories/${slug}/chapters/reorder`, {
      method: 'PATCH',
      json: {
        order: next.map((item, order) => ({ id: item.id, displayOrder: order, volumeId: item.volumeId })),
      },
    });
  }

  async function addVolume() {
    await ensureCsrf();
    await api(`/stories/${slug}/volumes`, { method: 'POST', json: { title: volumeTitle } });
    setVolumeTitle('');
    await load();
  }

  async function createChapter() {
    await ensureCsrf();
    const created = await api<{ id: string }>(`/stories/${slug}/chapters`, {
      method: 'POST',
      json: { title: 'Chương mới' },
    });
    window.location.href = `/stories/${slug}/chapters/${created.id}`;
  }

  async function publishAllDrafts() {
    setError('');
    setOk('');
    setPublishing(true);
    try {
      await ensureCsrf();
      const result = await api<{ published: number; skippedShort: number; totalDrafts: number }>(
        `/stories/${slug}/chapters/publish-drafts`,
        { method: 'POST', json: {} },
      );
      await load();
      setOk(
        result.published
          ? `Đã đăng ${result.published} chương nháp.${result.skippedShort ? ` Bỏ qua ${result.skippedShort} chương quá ngắn.` : ''} Truyện vẫn chưa công khai.`
          : result.skippedShort
            ? `Không đăng được: ${result.skippedShort} chương nháp quá ngắn (cần ≥ 50 ký tự).`
            : 'Không còn chương nháp để đăng.',
      );
    } catch (err) {
      const problem = err as { problem?: { detail?: string }; message?: string };
      setError(problem.problem?.detail || problem.message || 'Không đăng được chương nháp.');
    } finally {
      setPublishing(false);
    }
  }

  const groups = [
    ...volumes.map((volume) => ({
      label: volume.title,
      rows: items.filter((item) => item.volumeId === volume.id),
    })),
    { label: volumes.length ? 'Chưa xếp tập' : '', rows: items.filter((item) => !item.volumeId) },
  ].filter((group) => group.rows.length || !group.label);

  const publishedCount = items.filter((item) => item.status === 'published').length;
  const draftCount = items.filter((item) => item.status === 'draft').length;

  return (
    <section className="panel" data-testid="chapter-list-page">
      <p>
        <Link href={`/stories/${slug}`}>Về truyện</Link>
        {' · '}
        <Link href={`/stories/${slug}/edit`}>Chỉnh truyện</Link>
      </p>
      <h1>Chương</h1>
      {error ? <div className="alert alert-error">{error}</div> : null}
      {ok ? <div className="alert alert-info">{ok}</div> : null}
      {canWrite && draftCount > 0 ? (
        <Banner tone="warning" testId="draft-only-banner">
          Còn {draftCount} chương <strong>nháp</strong>
          {publishedCount === 0 ? ' — chưa đủ để công khai truyện' : ''}. Bấm «Đăng tất cả chương nháp» bên dưới (hoặc mở từng
          chương). Lần nhập Word mới sẽ tự đăng chương đủ nội dung.
        </Banner>
      ) : null}
      {canWrite ? (
        <p style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <button type="button" className="btn btn-primary" data-testid="write-chapter" onClick={() => void createChapter()}>
            Viết chương
          </button>
          <Link className="btn btn-primary" href={`/stories/${slug}/import`} data-testid="import-file">
            Nhập từ file
          </Link>
          {draftCount > 0 ? (
            <button
              type="button"
              className="btn"
              data-testid="publish-all-drafts"
              disabled={publishing}
              onClick={() => void publishAllDrafts()}
            >
              {publishing ? 'Đang đăng…' : `Đăng tất cả chương nháp (${draftCount})`}
            </button>
          ) : null}
        </p>
      ) : null}
      {!items.length ? (
        <EmptyState title="Truyện chưa có chương" description="Viết chương đầu tiên hoặc nhập từ file .docx." />
      ) : null}
      {groups.map((group) => (
        <div key={group.label || 'all'}>
          {canWrite ? (
            <>
              {group.label ? <h2 className="ds-chapter-list__volume">{group.label}</h2> : null}
              <ul className="ds-chapter-list__ul" data-testid="chapter-list">
                {group.rows.map((item) => (
                  <li key={item.id}>
                    <Link
                      className="ds-chapter-item"
                      href={`/stories/${slug}/chapters/${item.id}`}
                      data-testid="chapter-list-item"
                      data-status={item.status}
                    >
                      <div className="ds-chapter-item__main">
                        <div className="ds-chapter-item__title">
                          Chương {item.number} · {item.title}
                        </div>
                        <div className="ds-chapter-item__meta">
                          {item.status === 'published' ? 'Đã đăng' : item.status === 'hidden' ? 'Đã ẩn' : 'Nháp · chưa đăng'}
                          {item.wordCount != null ? ` · ${item.wordCount.toLocaleString('vi-VN')} từ` : ''}
                        </div>
                      </div>
                    </Link>
                    <p>
                      <button type="button" className="btn" aria-label={`Đưa chương ${item.number} lên`} onClick={() => void move(items.indexOf(item), -1)}>
                        Lên
                      </button>
                      <button type="button" className="btn" aria-label={`Đưa chương ${item.number} xuống`} onClick={() => void move(items.indexOf(item), 1)}>
                        Xuống
                      </button>
                    </p>
                  </li>
                ))}
              </ul>
            </>
          ) : (
            <ChapterList
              volumeLabel={group.label || undefined}
              editable={false}
              items={group.rows.map((item) => ({
                ...item,
                title: `Chương ${item.number} · ${item.title}`,
              }))}
              getHref={(item) => {
                const row = items.find((candidate) => candidate.id === item.id);
                return `/stories/${slug}/read/${row?.number || 1}`;
              }}
            />
          )}
        </div>
      ))}
      {canWrite ? (
        <form
          onSubmit={(event) => {
            event.preventDefault();
            void addVolume();
          }}
        >
          <label>
            Thêm tập
            <input value={volumeTitle} onChange={(event) => setVolumeTitle(event.target.value)} placeholder="Tên tập" />
          </label>
          <button type="submit" className="btn">
            Tạo tập
          </button>
        </form>
      ) : null}
      {deleted.length ? (
        <div>
          <Banner tone="info">Chương đã xóa có thể khôi phục trong 30 ngày.</Banner>
          {deleted.map((item) => (
            <p key={item.id}>
              Chương {item.number} · {item.title}{' '}
              <button
                type="button"
                className="btn"
                onClick={() => {
                  void ensureCsrf()
                    .then(() => api(`/chapters/${item.id}/restore`, { method: 'POST' }))
                    .then(load);
                }}
              >
                Khôi phục
              </button>
            </p>
          ))}
        </div>
      ) : null}
    </section>
  );
}
