'use client';

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ReaderView, type ReaderFont, type ReaderTheme } from '@ds/components/reader-view/ReaderView';
import { ReaderSettingsPanel, type ReaderSettingsValue } from '@ds/components/reader-settings/ReaderSettingsPanel';
import { ReaderToolbar } from '@ds/components/reader-toolbar/ReaderToolbar';
import { ChapterNavigator } from '@ds/components/chapter-navigator/ChapterNavigator';
import { ReadingProgress } from '@ds/components/reading-progress/ReadingProgress';
import { Skeleton } from '@ds/components/skeleton/Skeleton';
import { api, fetchMe } from '@/lib/api';
import { shouldRecordProgress } from './pace';
import {
  deviceId,
  readLocalProgress,
  readPrefs,
  writeLocalProgress,
  writePrefs,
  type LocalProgress,
  type ReaderPrefs,
} from './progress-store';

type ReaderBlock = { id: string; type: 'paragraph' | 'sceneBreak' | 'image'; orderIndex: number; text: string; html: string };
type Neighbor = { number: number; title: string } | null;
type ChapterPayload = {
  id: string;
  storyId: string;
  storyTitle?: string;
  number: number;
  title: string;
  blocks: ReaderBlock[];
  prev: Neighbor;
  next: Neighbor;
};
type ServerProgress = {
  blockId: string;
  resolvedBlockId: string | null;
  charOffset: number;
  orderIndex: number;
  clientUpdatedAt: string;
  chapterId: string;
  isChapterFinished: boolean;
};

const ANCHOR = 0.5;

function centerBlock(blocks: HTMLElement[]): HTMLElement | null {
  const y = window.innerHeight * ANCHOR;
  return blocks.find((el) => {
    const rect = el.getBoundingClientRect();
    return rect.top <= y && rect.bottom >= y;
  }) || null;
}

function charOffsetIn(el: HTMLElement): number {
  const y = window.innerHeight * ANCHOR;
  const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
  let passed = 0;
  let node = walker.nextNode() as Text | null;
  while (node) {
    const length = node.data.length;
    for (let i = 0; i < length; i += 1) {
      const range = document.createRange();
      range.setStart(node, i);
      range.setEnd(node, Math.min(i + 1, length));
      const rect = range.getBoundingClientRect();
      if (rect.top >= y) return passed;
      passed += 1;
    }
    node = walker.nextNode() as Text | null;
  }
  return passed;
}

let restoringUntil = 0;

function isRestoring() {
  return Date.now() < restoringUntil;
}

function scrollToPoint(blockId: string, charOffset: number) {
  const el = document.querySelector<HTMLElement>(`[data-block-id="${blockId}"]`);
  if (!el) return;
  const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
  let remaining = charOffset;
  let node = walker.nextNode() as Text | null;
  while (node) {
    if (remaining <= node.data.length) {
      const range = document.createRange();
      const at = Math.min(remaining, node.data.length);
      range.setStart(node, at);
      range.setEnd(node, at);
      const rect = range.getBoundingClientRect();
      const top = window.scrollY + rect.top - window.innerHeight * 0.28;
      restoringUntil = Date.now() + 120;
      window.scrollTo({ top: Math.max(0, top), behavior: 'auto' });
      return;
    }
    remaining -= node.data.length;
    node = walker.nextNode() as Text | null;
  }
  el.scrollIntoView({ block: 'start' });
}

export function ReaderScreen({ slug, number }: { slug: string; number: string }) {
  const router = useRouter();
  const [prefs, setPrefs] = useState<ReaderPrefs>(defaultSafePrefs);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [chapter, setChapter] = useState<ChapterPayload | null>(null);
  const [error, setError] = useState('');
  const [ready, setReady] = useState(false);
  const [ratio, setRatio] = useState(0);
  const prefsRef = useRef(prefs);
  const chapterRef = useRef<ChapterPayload | null>(null);
  const lastWrite = useRef(0);
  const lastBlock = useRef('');
  const pointRef = useRef({ blockId: '', charOffset: 0, orderIndex: 0, finished: false });
  const loggedIn = useRef(false);
  const syncTimer = useRef(0);

  useEffect(() => {
    prefsRef.current = prefs;
  }, [prefs]);

  const syncServer = useCallback(async (row: LocalProgress) => {
    if (!loggedIn.current) return;
    try {
      const saved = await api<{ progress: ServerProgress | null }>('/me/reading-progress', {
        method: 'PUT',
        headers: { 'Idempotency-Key': row.idempotencyKey },
        json: {
          storyId: row.storyId,
          chapterId: row.chapterId,
          blockId: row.blockId,
          charOffset: row.charOffset,
          orderIndex: row.orderIndex,
          isChapterFinished: row.isChapterFinished,
          deviceId: row.deviceId,
          clientUpdatedAt: row.clientUpdatedAt,
        },
      });
      await writeLocalProgress({ ...row, synced: true, ...(saved.progress ? {} : {}) });
    } catch {
      await writeLocalProgress({ ...row, synced: false });
    }
  }, []);

  const record = useCallback(
    async (force: boolean) => {
      const current = chapterRef.current;
      if (!current || isRestoring()) return;
      const nodes = [...document.querySelectorAll<HTMLElement>('[data-block-id]')];
      const hit = centerBlock(nodes);
      if (!hit) return;
      const blockId = hit.dataset.blockId || '';
      const block = current.blocks.find((item) => item.id === blockId);
      if (!block) return;
      const changed = blockId !== lastBlock.current;
      if (!force && !shouldRecordProgress(Date.now(), lastWrite.current, changed)) return;
      lastBlock.current = blockId;
      lastWrite.current = Date.now();
      const charOffset = block.type === 'paragraph' ? charOffsetIn(hit) : 0;
      const last = current.blocks[current.blocks.length - 1];
      const lastEl = last ? document.querySelector<HTMLElement>(`[data-block-id="${last.id}"]`) : null;
      const finished = Boolean(lastEl && lastEl.getBoundingClientRect().bottom <= window.innerHeight);
      pointRef.current = { blockId, charOffset, orderIndex: block.orderIndex, finished };
      const textTotal = current.blocks.reduce((sum, item) => sum + item.text.length, 0) || 1;
      let passed = 0;
      for (const item of current.blocks) {
        if (item.id === blockId) {
          passed += Math.min(charOffset, item.text.length);
          break;
        }
        passed += item.text.length;
      }
      setRatio(passed / textTotal);
      const row: LocalProgress = {
        storyId: current.storyId,
        chapterId: current.id,
        chapterNumber: current.number,
        blockId,
        charOffset,
        orderIndex: block.orderIndex,
        isChapterFinished: finished,
        scrollFallback: passed / textTotal,
        clientUpdatedAt: new Date().toISOString(),
        deviceId: deviceId(),
        synced: false,
        idempotencyKey: crypto.randomUUID(),
      };
      await writeLocalProgress(row);
      if (current.next && block.orderIndex >= current.blocks.length - 2) {
        void api(`/stories/${slug}/chapters/${current.next.number}`).catch(() => undefined);
      }
      window.clearTimeout(syncTimer.current);
      syncTimer.current = window.setTimeout(() => void syncServer(row), 4000);
    },
    [slug, syncServer],
  );

  useEffect(() => {
    let cancel = false;
    setReady(false);
    setError('');
    (async () => {
      const localPrefs = readPrefs();
      setPrefs(localPrefs);
      const me = await fetchMe();
      loggedIn.current = Boolean(me);
      if (me) {
        const remote = await api<{ settings: ReaderPrefs | null }>('/me/reader-settings').catch(() => ({ settings: null }));
        if (!cancel && remote.settings) {
          setPrefs(remote.settings);
          writePrefs(remote.settings);
        }
      }
      const payload = await api<ChapterPayload>(`/stories/${slug}/chapters/${number}`);
      if (cancel) return;
      chapterRef.current = payload;
      const local = await readLocalProgress(payload.storyId);
      let point = local && local.chapterId === payload.id ? local : null;
      if (me) {
        const remote = await api<{ progress: ServerProgress | null }>(`/me/reading-progress?story_id=${payload.storyId}`).catch(() => ({
          progress: null,
        }));
        const server = remote.progress;
        if (server && server.chapterId === payload.id) {
          const serverAt = new Date(server.clientUpdatedAt).getTime();
          const localAt = point ? new Date(point.clientUpdatedAt).getTime() : 0;
          if (!point || serverAt >= localAt) {
            point = {
              storyId: payload.storyId,
              chapterId: payload.id,
              chapterNumber: payload.number,
              blockId: server.resolvedBlockId || server.blockId,
              charOffset: server.charOffset,
              orderIndex: server.orderIndex,
              isChapterFinished: server.isChapterFinished,
              scrollFallback: 0,
              clientUpdatedAt: server.clientUpdatedAt,
              deviceId: deviceId(),
              synced: true,
              idempotencyKey: crypto.randomUUID(),
            };
          }
        }
      }
      pointRef.current = {
        blockId: point?.blockId || '',
        charOffset: point?.charOffset || 0,
        orderIndex: point?.orderIndex || 0,
        finished: point?.isChapterFinished || false,
      };
      setChapter(payload);
    })().catch((err: { status?: number; problem?: { detail?: string }; message?: string }) => {
      if (cancel) return;
      setError(err.problem?.detail || err.message || 'Không đọc được chương.');
      setReady(true);
    });
    return () => {
      cancel = true;
    };
  }, [slug, number]);

  useEffect(() => {
    if (!chapter || ready || error) return;
    const point = pointRef.current;
    requestAnimationFrame(() => {
      if (point.blockId) scrollToPoint(point.blockId, point.charOffset);
      requestAnimationFrame(() => {
        if (point.blockId) scrollToPoint(point.blockId, point.charOffset);
        setReady(true);
      });
    });
  }, [chapter, ready, error]);

  useEffect(() => {
    const onScroll = () => void record(false);
    const onHide = () => {
      if (document.visibilityState === 'hidden') void record(true);
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    document.addEventListener('visibilitychange', onHide);
    return () => {
      window.removeEventListener('scroll', onScroll);
      document.removeEventListener('visibilitychange', onHide);
    };
  }, [record]);

  useLayoutEffect(() => {
    if (!ready) return;
    const point = pointRef.current;
    if (point.blockId) scrollToPoint(point.blockId, point.charOffset);
  }, [prefs, ready]);

  async function changePrefs(next: ReaderSettingsValue) {
    const value = next as ReaderPrefs;
    setPrefs(value);
    writePrefs(value);
    prefsRef.current = value;
    if (loggedIn.current) {
      await api('/me/reader-settings', { method: 'PUT', json: value }).catch(() => undefined);
    }
  }

  if (!chapter && !error) return <Skeleton testId="reader-skeleton" />;

  return (
    <section data-testid="reader-chapter" style={{ opacity: ready ? 1 : 0 }} aria-busy={!ready}>
      <ReaderToolbar
        storyTitle={chapter?.storyTitle || slug}
        chapterTitle={chapter ? `Chương ${chapter.number} · ${chapter.title}` : 'Đang đọc'}
        onOpenSettings={() => setSettingsOpen(true)}
        onOpenToc={() => router.push(`/stories/${slug}`)}
        onBack={() => router.push(`/stories/${slug}`)}
      />
      <ReadingProgress value={ratio * 100} />
      {error ? (
        <div className="alert alert-error" data-testid="reader-error">
          {error}
        </div>
      ) : null}
      {chapter ? (
        <ReaderView
          title={`${chapter.title}`}
          readerTheme={prefs.theme as ReaderTheme}
          fontSize={prefs.fontSize}
          fontFamily={prefs.fontFamily as ReaderFont}
          lineHeight={prefs.lineHeight}
        >
          {chapter.blocks.map((block) => (
            <div key={block.id} data-block-id={block.id} data-order-index={block.orderIndex} dangerouslySetInnerHTML={{ __html: block.html }} />
          ))}
        </ReaderView>
      ) : null}
      {chapter ? (
        <ChapterNavigator
          hasPrev={Boolean(chapter.prev)}
          hasNext={Boolean(chapter.next)}
          currentLabel={`Chương ${chapter.number}`}
          onPrev={() => chapter.prev && router.push(`/stories/${slug}/read/${chapter.prev.number}`)}
          onNext={() => chapter.next && router.push(`/stories/${slug}/read/${chapter.next.number}`)}
          onOpenPicker={() => router.push(`/stories/${slug}`)}
        />
      ) : null}
      <p>
        <Link href={`/stories/${slug}`}>Về trang truyện</Link>
      </p>
      <ReaderSettingsPanel open={settingsOpen} value={prefs} onChange={(next) => void changePrefs(next)} onClose={() => setSettingsOpen(false)} />
    </section>
  );
}

function defaultSafePrefs(): ReaderPrefs {
  return { theme: 'dark', fontSize: 'lg', fontFamily: 'literata', lineHeight: 'reader' };
}
