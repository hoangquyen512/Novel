export type LocalProgress = {
  storyId: string;
  chapterId: string;
  chapterNumber: number;
  blockId: string;
  charOffset: number;
  orderIndex: number;
  isChapterFinished: boolean;
  scrollFallback: number;
  clientUpdatedAt: string;
  deviceId: string;
  synced: boolean;
  idempotencyKey: string;
};

const DB = 'qincomic-reading';
const STORE = 'progress';

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB, 1);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE)) db.createObjectStore(STORE, { keyPath: 'storyId' });
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

export async function readLocalProgress(storyId: string): Promise<LocalProgress | null> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, 'readonly');
    const request = tx.objectStore(STORE).get(storyId);
    request.onsuccess = () => resolve((request.result as LocalProgress) || null);
    request.onerror = () => reject(request.error);
  });
}

export async function writeLocalProgress(row: LocalProgress): Promise<void> {
  const db = await openDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE, 'readwrite');
    tx.objectStore(STORE).put(row);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export function deviceId(): string {
  const key = 'qc.device-id';
  const existing = localStorage.getItem(key);
  if (existing) return existing;
  const created = crypto.randomUUID();
  localStorage.setItem(key, created);
  return created;
}

export type ReaderPrefs = {
  theme: 'light' | 'dark' | 'sepia';
  fontSize: 'sm' | 'md' | 'lg' | 'xl' | '2xl';
  fontFamily: 'literata' | 'crimson' | 'system';
  lineHeight: 'snug' | 'reader' | 'loose';
};

const PREFS_KEY = 'qc.reader-settings';

export const defaultPrefs = (): ReaderPrefs => ({
  theme: 'dark',
  fontSize: 'lg',
  fontFamily: 'literata',
  lineHeight: 'reader',
});

export function readPrefs(): ReaderPrefs {
  try {
    const raw = localStorage.getItem(PREFS_KEY);
    if (!raw) return defaultPrefs();
    return { ...defaultPrefs(), ...JSON.parse(raw) };
  } catch {
    return defaultPrefs();
  }
}

export function writePrefs(prefs: ReaderPrefs) {
  localStorage.setItem(PREFS_KEY, JSON.stringify(prefs));
}
