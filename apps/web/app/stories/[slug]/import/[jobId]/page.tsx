'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { Banner } from '@ds/components/editor/Editor';
import { api, ensureCsrf } from '@/lib/api';

type Warning = { code: string; message: string; numbers?: number[] };
type PreviewChapter = {
  key: string;
  number: number | null;
  title: string;
  html: string;
  wordCount: number;
  excerpt: string;
  selected: boolean;
  resolution: 'create' | 'overwrite' | 'skip';
};
type Job = {
  id: string;
  status: string;
  progress: number;
  chapters: PreviewChapter[];
  warnings: Warning[];
  preamble: { text: string } | null;
  dropped: string[];
  fallback: string;
  errorCode: string | null;
  errorDetail: string | null;
  result: {
    created: number;
    overwritten: number;
    dropped: string[];
    preamble: { text: string } | null;
    createdIds?: string[];
    published?: number;
    leftAsDraft?: number;
    storyVisibilityUnchanged?: boolean;
  } | null;
};

export default function ImportPreviewPage() {
  const params = useParams<{ slug: string; jobId: string }>();
  const [job, setJob] = useState<Job | null>(null);
  const [chapters, setChapters] = useState<PreviewChapter[]>([]);
  const [error, setError] = useState('');
  const [singleTitle, setSingleTitle] = useState('Chương nhập');
  const [singleNumber, setSingleNumber] = useState(1);

  useEffect(() => {
    if (!params.jobId) return;
    let stop = false;
    async function tick() {
      try {
        const next = await api<Job>(`/imports/${params.jobId}`);
        if (stop) return;
        setJob(next);
        setChapters(next.chapters || []);
        if (next.status === 'processing') window.setTimeout(tick, 1000);
      } catch (err) {
        const problem = err as { problem?: { detail?: string }; message?: string };
        setError(problem.problem?.detail || problem.message || 'Không xem được lần nhập.');
      }
    }
    void tick();
    return () => {
      stop = true;
    };
  }, [params.jobId]);

  const existingNumbers = useMemo(() => {
    const set = new Set<number>();
    for (const warning of job?.warnings || []) {
      if (warning.code !== 'EXISTING_NUMBER') continue;
      for (const number of warning.numbers || []) set.add(number);
      if (!warning.numbers?.length) {
        const match = warning.message.match(/:\s*([\d,\s]+)/);
        if (match) {
          for (const part of match[1].split(',')) {
            const value = Number(part.trim());
            if (Number.isInteger(value) && value >= 1) set.add(value);
          }
        }
      }
    }
    return set;
  }, [job?.warnings]);

  const conflictChapters = chapters.filter(
    (chapter) =>
      chapter.selected &&
      chapter.number != null &&
      existingNumbers.has(chapter.number) &&
      chapter.resolution === 'create',
  );

  function patchChapter(key: string, partial: Partial<PreviewChapter>) {
    setChapters((rows) => rows.map((row) => (row.key === key ? { ...row, ...partial } : row)));
  }

  function resolveConflict(key: string, resolution: 'overwrite' | 'skip') {
    setError('');
    patchChapter(key, {
      resolution,
      selected: resolution === 'skip' ? false : true,
    });
  }

  function resolveAllConflicts(resolution: 'overwrite' | 'skip') {
    setError('');
    setChapters((rows) =>
      rows.map((row) => {
        if (row.number == null || !existingNumbers.has(row.number)) return row;
        return {
          ...row,
          resolution,
          selected: resolution === 'skip' ? false : true,
        };
      }),
    );
  }

  async function savePreview(extra?: Record<string, unknown>) {
    await ensureCsrf();
    const next = await api<Job>(`/imports/${params.jobId}/preview`, {
      method: 'PATCH',
      json: extra || { chapters },
    });
    setJob(next);
    setChapters(next.chapters || []);
    return next;
  }

  async function confirm() {
    setError('');
    if (conflictChapters.length) {
      setError(
        `Còn ${conflictChapters.length} chương trùng số chưa chọn cách xử lý. Bấm «Ghi đè» hoặc «Bỏ qua» trên từng chương (hoặc dùng nút xử lý tất cả phía trên).`,
      );
      return;
    }
    try {
      await savePreview();
      await ensureCsrf();
      const result = await api<Job['result']>(`/imports/${params.jobId}/confirm`, {
        method: 'POST',
        headers: { 'Idempotency-Key': params.jobId },
      });
      setJob((current) => (current ? { ...current, status: 'confirmed', result: result || current.result } : current));
    } catch (err) {
      const problem = err as { problem?: { detail?: string; code?: string }; message?: string };
      setError(problem.problem?.detail || problem.message || 'Không nhập được.');
    }
  }

  const selectedCount = chapters.filter((chapter) => chapter.selected && chapter.resolution !== 'skip').length;

  return (
    <section className="panel" data-testid="import-preview-page">
      <p>
        <Link href={`/stories/${params.slug}/chapters`}>Danh sách chương</Link>
      </p>
      <h1>Xem trước chương</h1>
      {error ? <div className="alert alert-error">{error}</div> : null}
      {job?.status === 'processing' ? <p data-testid="import-progress">Đang tách chương… {Math.round((job.progress || 0) * 100)}%</p> : null}
      {job?.status === 'failed' ? <Banner tone="warning">{job.errorDetail || 'Không đọc được file.'}</Banner> : null}
      {job?.status === 'confirmed' && job.result ? (
        <Banner tone="info" testId="import-success-banner">
          Đã nhập {job.result.created} chương mới
          {job.result.overwritten ? `, ghi đè ${job.result.overwritten}` : ''}
          {job.result.published != null
            ? ` — đã đăng ${job.result.published} chương`
            : ' — đã đăng các chương đủ nội dung'}
          {job.result.leftAsDraft ? ` (${job.result.leftAsDraft} chương quá ngắn vẫn là nháp)` : ''}. Truyện vẫn chưa
          công khai; vào chỉnh truyện để chọn Công khai khi sẵn sàng.
          {job.result.dropped?.length ? ` Cần xem lại: ${job.result.dropped.join(' ')}` : ''}
          {job.result.preamble?.text ? ' Phần trước chương 1 vẫn nằm trong kết quả này để bạn tự xử lý.' : ''}
        </Banner>
      ) : null}
      {(job?.warnings || []).map((warning) => (
        <div key={warning.code + warning.message} style={{ marginBottom: 12 }}>
          <Banner tone={warning.code === 'PREAMBLE' ? 'info' : 'warning'}>{warning.message}</Banner>
          {warning.code === 'EXISTING_NUMBER' && job?.status === 'needs_review' ? (
            <p style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 8 }} data-testid="existing-number-actions">
              <button type="button" className="btn btn-primary" data-testid="overwrite-all-existing" onClick={() => resolveAllConflicts('overwrite')}>
                Ghi đè tất cả số trùng
              </button>
              <button type="button" className="btn" data-testid="skip-all-existing" onClick={() => resolveAllConflicts('skip')}>
                Bỏ qua tất cả số trùng
              </button>
            </p>
          ) : null}
        </div>
      ))}
      {conflictChapters.length && job?.status === 'needs_review' ? (
        <Banner tone="warning" testId="unresolved-conflicts">
          Còn {conflictChapters.length} chương trùng số chưa xử lý — dùng nút «Ghi đè» / «Bỏ qua» bên dưới từng chương.
        </Banner>
      ) : null}
      {job?.preamble?.text ? (
        <article className="import-chapter">
          <h2>Trước chương 1</h2>
          <p>{job.preamble.text}</p>
          <button type="button" className="btn" onClick={() => void savePreview({ preambleAction: 'discard', chapters })}>
            Bỏ phần này
          </button>
        </article>
      ) : null}
      {job?.fallback === 'choose' && !chapters.length ? (
        <form
          className="import-chapter"
          onSubmit={(event) => {
            event.preventDefault();
            void savePreview({ action: 'single', number: singleNumber, title: singleTitle });
          }}
        >
          <h2>Coi cả file là một chương</h2>
          <label>
            Số chương
            <input type="number" min={1} value={singleNumber} onChange={(event) => setSingleNumber(Number(event.target.value))} />
          </label>
          <label>
            Tên chương
            <input value={singleTitle} onChange={(event) => setSingleTitle(event.target.value)} />
          </label>
          <button className="btn" type="submit">
            Dùng phương án này
          </button>
        </form>
      ) : null}
      {chapters.map((chapter, index) => {
        const conflicts =
          chapter.number != null && existingNumbers.has(chapter.number) && chapter.resolution === 'create' && chapter.selected;
        return (
          <article
            key={chapter.key}
            className="import-chapter"
            data-testid="import-chapter"
            data-conflict={conflicts ? '1' : undefined}
            style={conflicts ? { borderColor: 'var(--color-border-danger, #b45309)', borderWidth: 2 } : undefined}
          >
            <label>
              <input
                type="checkbox"
                checked={chapter.selected}
                onChange={(event) =>
                  patchChapter(chapter.key, {
                    selected: event.target.checked,
                    ...(event.target.checked && chapter.resolution === 'skip' ? { resolution: 'create' as const } : {}),
                  })
                }
              />{' '}
              Nhập chương này
            </label>
            <label>
              Số
              <input
                type="number"
                min={1}
                value={chapter.number ?? ''}
                onChange={(event) => patchChapter(chapter.key, { number: Number(event.target.value), resolution: 'create' })}
              />
            </label>
            <label>
              Tên
              <input value={chapter.title} maxLength={150} onChange={(event) => patchChapter(chapter.key, { title: event.target.value })} />
            </label>
            <p>
              {chapter.wordCount.toLocaleString('vi-VN')} từ · {chapter.excerpt}
            </p>
            {chapter.number != null && existingNumbers.has(chapter.number) ? (
              <div data-testid="chapter-conflict-actions" style={{ display: 'flex', flexDirection: 'column', gap: 8, margin: '8px 0' }}>
                <p style={{ margin: 0, fontWeight: 600 }}>
                  Chương {chapter.number} đã có trong truyện.
                  {chapter.resolution === 'overwrite' ? ' Đã chọn ghi đè.' : null}
                  {chapter.resolution === 'skip' ? ' Đã chọn bỏ qua.' : null}
                  {conflicts ? ' Chọn một hành động:' : null}
                </p>
                <p style={{ display: 'flex', gap: 8, flexWrap: 'wrap', margin: 0 }}>
                  <button
                    type="button"
                    className={chapter.resolution === 'overwrite' ? 'btn btn-primary' : 'btn'}
                    data-testid={`overwrite-chapter-${chapter.number}`}
                    onClick={() => resolveConflict(chapter.key, 'overwrite')}
                  >
                    Ghi đè
                  </button>
                  <button
                    type="button"
                    className={chapter.resolution === 'skip' ? 'btn btn-primary' : 'btn'}
                    data-testid={`skip-chapter-${chapter.number}`}
                    onClick={() => resolveConflict(chapter.key, 'skip')}
                  >
                    Bỏ qua
                  </button>
                </p>
              </div>
            ) : (
              <label>
                Khi số đã tồn tại
                <select
                  value={chapter.resolution}
                  onChange={(event) => patchChapter(chapter.key, { resolution: event.target.value as PreviewChapter['resolution'] })}
                >
                  <option value="create">Tạo mới</option>
                  <option value="overwrite">Ghi đè</option>
                  <option value="skip">Bỏ qua</option>
                </select>
              </label>
            )}
            {index > 0 ? (
              <button type="button" className="btn" onClick={() => void savePreview({ action: 'merge', keyA: chapters[index - 1].key, keyB: chapter.key })}>
                Gộp với chương phía trên
              </button>
            ) : null}
          </article>
        );
      })}
      {job && job.status !== 'confirmed' && job.status !== 'failed' ? (
        <div className="import-dock">
          <button
            type="button"
            className="btn btn-primary"
            data-testid="confirm-import"
            disabled={!selectedCount || job.status !== 'needs_review' || conflictChapters.length > 0}
            onClick={() => void confirm()}
          >
            {conflictChapters.length
              ? `Còn ${conflictChapters.length} trùng số — chọn Ghi đè/Bỏ qua`
              : `Xác nhận nhập ${selectedCount} chương`}
          </button>
        </div>
      ) : null}
      {job?.status === 'confirmed' ? (
        <p style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <Link className="btn btn-primary" href={`/stories/${params.slug}/edit`} data-testid="open-edit-after-import">
            Chỉnh truyện / công khai
          </Link>
          <Link className="btn" href={`/stories/${params.slug}/chapters`}>
            Về danh sách chương
          </Link>
        </p>
      ) : null}
    </section>
  );
}
