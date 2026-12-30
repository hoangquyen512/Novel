'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { Banner, SaveStatusIndicator, WordCount, type SaveState } from '@ds/components/editor/Editor';
import { api, apiForm, ensureCsrf, fetchMe } from '@/lib/api';
import { ChapterEditor } from '@/features/chapters/ChapterEditor';
import { ChapterDoc, emptyDoc, wordCount } from '@/features/chapters/doc';
import { clearLocalDraft, readLocalDraft, saveLocalDraft } from '@/features/chapters/drafts';

type Chapter = {
  id: string;
  storyId: string;
  number: number;
  title: string;
  contentJson: ChapterDoc;
  status: string;
  version: number;
  wordCount: number;
};

const AUTOSAVE_MS = 3000;

function clock(date: Date) {
  return date.toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' });
}

export default function ChapterEditorPage() {
  const params = useParams<{ slug: string; id: string }>();
  const router = useRouter();
  const slug = params.slug;
  const id = params.id;
  const [chapter, setChapter] = useState<Chapter | null>(null);
  const [title, setTitle] = useState('');
  const [doc, setDoc] = useState<ChapterDoc>(emptyDoc());
  const [revision, setRevision] = useState(0);
  const [status, setStatus] = useState<SaveState>('idle');
  const [savedLabel, setSavedLabel] = useState('');
  const [error, setError] = useState('');
  const [conflict, setConflict] = useState<Chapter | null>(null);
  const [inset, setInset] = useState(0);
  const [canPublish, setCanPublish] = useState(false);
  const dirty = useRef(false);
  const version = useRef(1);
  const docRef = useRef(doc);
  const titleRef = useRef(title);
  const timer = useRef<number | null>(null);

  useEffect(() => {
    docRef.current = doc;
    titleRef.current = title;
  }, [doc, title]);

  useEffect(() => {
    const viewport = window.visualViewport;
    if (!viewport) return;
    const sync = () => setInset(Math.max(0, window.innerHeight - viewport.height));
    viewport.addEventListener('resize', sync);
    viewport.addEventListener('scroll', sync);
    return () => {
      viewport.removeEventListener('resize', sync);
      viewport.removeEventListener('scroll', sync);
    };
  }, []);

  async function persist(nextDoc = docRef.current, nextTitle = titleRef.current) {
    if (!id) return;
    setStatus('saving');
    setError('');
    try {
      await ensureCsrf();
      const saved = await api<Chapter>(`/chapters/${id}`, {
        method: 'PATCH',
        headers: { 'If-Match': String(version.current) },
        json: { title: nextTitle, contentJson: nextDoc, version: version.current },
      });
      version.current = saved.version;
      const nextIds = JSON.stringify(saved.contentJson);
      if (nextIds !== JSON.stringify(nextDoc)) {
        docRef.current = saved.contentJson;
        setDoc(saved.contentJson);
        setRevision((value) => value + 1);
      }
      dirty.current = false;
      setStatus('saved');
      setSavedLabel(clock(new Date()));
      setConflict(null);
      await clearLocalDraft(id);
    } catch (err) {
      const problem = err as { status?: number; problem?: { code?: string; current?: Chapter; detail?: string }; message?: string };
      setStatus('error');
      if (problem.status === 409 && problem.problem?.code === 'CONFLICT_VERSION' && problem.problem.current) {
        setConflict(problem.problem.current);
      } else {
        setError(problem.problem?.detail || problem.message || 'Không lưu được.');
      }
      await saveLocalDraft({
        chapterId: id,
        title: nextTitle,
        content: nextDoc,
        baseVersion: version.current,
        updatedAt: Date.now(),
      });
    }
  }

  function schedule() {
    dirty.current = true;
    if (timer.current) window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => void persist(), AUTOSAVE_MS);
  }

  useEffect(() => {
    if (!id || !slug) return;
    let ignore = false;
    (async () => {
      const me = await fetchMe();
      if (!me) {
        window.location.href = '/login';
        return;
      }
      await ensureCsrf();
      const [row, caps] = await Promise.all([
        api<Chapter>(`/chapters/${id}`),
        api<{ resource?: Record<string, string[]> }>(`/me/capabilities?resourceType=story&resourceId=${slug}`),
      ]);
      if (ignore) return;
      const actions = Object.values(caps.resource || {}).flat();
      setCanPublish(actions.includes('chapter.publish'));
      const local = await readLocalDraft(id);
      const useLocal = !!local && JSON.stringify(local.content) !== JSON.stringify(row.contentJson);
      const nextDoc = useLocal ? local.content : row.contentJson || emptyDoc();
      const nextTitle = useLocal ? local.title : row.title;
      version.current = row.version;
      setChapter(row);
      setTitle(nextTitle);
      setDoc(nextDoc);
      setRevision((value) => value + 1);
      if (useLocal) {
        setError('Đã khôi phục bản nháp trên máy.');
        dirty.current = true;
        schedule();
      }
    })().catch((err: { problem?: { detail?: string }; message?: string }) => {
      setError(err.problem?.detail || err.message || 'Không mở được chương.');
    });
    const onLeave = () => {
      if (!dirty.current) return;
      void saveLocalDraft({
        chapterId: id,
        title: titleRef.current,
        content: docRef.current,
        baseVersion: version.current,
        updatedAt: Date.now(),
      });
      void persist();
    };
    const onHide = () => {
      if (document.visibilityState === 'hidden') onLeave();
    };
    window.addEventListener('beforeunload', onLeave);
    document.addEventListener('visibilitychange', onHide);
    return () => {
      ignore = true;
      window.removeEventListener('beforeunload', onLeave);
      document.removeEventListener('visibilitychange', onHide);
      if (timer.current) window.clearTimeout(timer.current);
    };
  }, [id, slug]);

  async function changeStatus(next: 'published' | 'hidden') {
    if (!chapter) return;
    await persist();
    await ensureCsrf();
    const saved = await api<Chapter>(`/chapters/${id}/status`, {
      method: 'PATCH',
      headers: { 'If-Match': String(version.current) },
      json: { status: next, version: version.current },
    });
    version.current = saved.version;
    setChapter(saved);
  }

  async function uploadImage(file: File) {
    await ensureCsrf();
    const form = new FormData();
    form.set('image', file);
    const result = await apiForm<{ url: string }>(`/chapters/${id}/images`, form);
    return result.url;
  }

  if (!chapter && !error) return <p>Đang tải chương…</p>;

  return (
    <section className="panel" data-testid="chapter-editor-page">
      <p>
        <Link href={`/stories/${slug}/chapters`}>Danh sách chương</Link>
      </p>
      <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12, alignItems: 'center' }}>
        <SaveStatusIndicator state={status} savedAtLabel={savedLabel} onRetry={() => void persist()} />
        <WordCount count={wordCount(doc)} />
      </div>
      {error ? <div className="alert alert-error">{error}</div> : null}
      {chapter?.status === 'draft' && canPublish ? (
        <Banner tone="info" testId="draft-chapter-hint">
          Chương này đang là nháp. Bấm «Đăng chương» bên dưới để độc giả thấy được — cần ít nhất một chương đã đăng trước khi công khai truyện.
        </Banner>
      ) : null}
      {conflict ? (
        <div className="alert alert-info" data-testid="version-conflict">
          <p>Chương vừa được sửa ở chỗ khác.</p>
          <button
            type="button"
            className="btn"
            onClick={() => {
              version.current = conflict.version;
              void persist();
            }}
          >
            Giữ bản của tôi
          </button>
          <button
            type="button"
            className="btn"
            onClick={() => {
              version.current = conflict.version;
              setTitle(conflict.title);
              setDoc(conflict.contentJson);
              setRevision((value) => value + 1);
              setConflict(null);
              dirty.current = false;
            }}
          >
            Lấy bản trên máy chủ
          </button>
        </div>
      ) : null}
      <label>
        Tiêu đề chương {chapter ? `· Chương ${chapter.number}` : ''}
        <input
          value={title}
          maxLength={150}
          onChange={(event) => {
            setTitle(event.target.value);
            schedule();
          }}
        />
      </label>
      <ChapterEditor
        doc={doc}
        revision={revision}
        inset={inset}
        onChange={(next) => {
          setDoc(next);
          schedule();
        }}
        onImage={uploadImage}
      />
      {canPublish && chapter ? (
        <p style={{ display: 'flex', gap: 8, marginTop: 12 }}>
          {chapter.status !== 'published' ? (
            <button type="button" className="btn btn-primary" data-testid="publish-chapter" onClick={() => void changeStatus('published').catch((err: { problem?: { detail?: string }; message?: string }) => setError(err.problem?.detail || err.message || 'Không đăng được.'))}>
              Đăng chương
            </button>
          ) : (
            <button type="button" className="btn" onClick={() => void changeStatus('hidden')}>
              Ẩn chương
            </button>
          )}
          <button type="button" className="btn" onClick={() => router.push(`/stories/${slug}/chapters`)}>
            Xong
          </button>
        </p>
      ) : null}
    </section>
  );
}
