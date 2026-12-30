import type { ChapterDoc } from './doc';

const DB = 'qc-chapter-drafts';
const STORE = 'drafts';

export type LocalDraft = {
  chapterId: string;
  title: string;
  content: ChapterDoc;
  baseVersion: number;
  updatedAt: number;
};

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB, 1);
    request.onupgradeneeded = () => {
      request.result.createObjectStore(STORE, { keyPath: 'chapterId' });
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

export async function saveLocalDraft(draft: LocalDraft) {
  const db = await openDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE, 'readwrite');
    tx.objectStore(STORE).put(draft);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
  db.close();
}

export async function readLocalDraft(chapterId: string): Promise<LocalDraft | null> {
  const db = await openDb();
  const row = await new Promise<LocalDraft | undefined>((resolve, reject) => {
    const tx = db.transaction(STORE, 'readonly');
    const request = tx.objectStore(STORE).get(chapterId);
    request.onsuccess = () => resolve(request.result as LocalDraft | undefined);
    request.onerror = () => reject(request.error);
  });
  db.close();
  return row || null;
}

export async function clearLocalDraft(chapterId: string) {
  const db = await openDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE, 'readwrite');
    tx.objectStore(STORE).delete(chapterId);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
  db.close();
}
