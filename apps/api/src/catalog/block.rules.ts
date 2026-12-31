import { createHash } from 'crypto';
import { ChapterBlock, ChapterDoc, isBlockId, parseContentJson } from './chapter.rules';

export const SIMILARITY_MIN = 0.5;
export const SHORT_TEXT_MAX = 10;
export const CONFLICT_WINDOW_MS = 5000;
export const LOCAL_WRITE_MS = 1500;

export function shouldRecordProgress(now: number, lastWriteAt: number, blockChanged: boolean): boolean {
  if (blockChanged) return true;
  return now - lastWriteAt >= LOCAL_WRITE_MS;
}

export type BlockProjection = {
  id: string;
  orderIndex: number;
  contentHash: string;
  superseded: boolean;
};

export type ProgressPoint = {
  chapterId: string;
  blockId: string;
  charOffset: number;
  orderIndex: number;
  clientUpdatedAt: number;
};

export function normalizeText(value: string): string {
  return value.normalize('NFC').replace(/\s+/g, ' ').trim();
}

export function codePointLength(value: string): number {
  return [...normalizeText(value)].length;
}

function wordSet(value: string): Set<string> {
  const text = normalizeText(value);
  if (!text) return new Set();
  return new Set(text.split(' '));
}

export function wordJaccard(left: string, right: string): number {
  const a = wordSet(left);
  const b = wordSet(right);
  if (a.size === 0 && b.size === 0) return 1;
  let shared = 0;
  for (const word of a) if (b.has(word)) shared += 1;
  const union = a.size + b.size - shared;
  return union === 0 ? 1 : shared / union;
}

export function paragraphKeepsId(previous: string, next: string): boolean {
  const before = normalizeText(previous);
  const after = normalizeText(next);
  if (before === after) return true;
  if (codePointLength(before) < SHORT_TEXT_MAX || codePointLength(after) < SHORT_TEXT_MAX) return false;
  return wordJaccard(before, after) >= SIMILARITY_MIN;
}

export function blockPlain(block: ChapterBlock): string {
  if (block.type === 'paragraph') return normalizeText(block.content.map((node) => node.text).join(''));
  if (block.type === 'image') return `${block.src}\n${block.alt || ''}`;
  return 'scene-break';
}

export function contentHash(block: ChapterBlock): string {
  return createHash('sha256').update(blockPlain(block)).digest('hex');
}

function sameIdentity(previous: ChapterBlock, next: ChapterBlock): boolean {
  if (previous.type !== next.type) return false;
  if (previous.type === 'sceneBreak') return true;
  if (previous.type === 'image' && next.type === 'image') return previous.src === next.src;
  if (previous.type === 'paragraph' && next.type === 'paragraph') return paragraphKeepsId(blockPlain(previous), blockPlain(next));
  return false;
}

export function assignBlockIds(previous: ChapterBlock[], next: ChapterBlock[], mint: () => string): {
  blocks: ChapterBlock[];
  projection: BlockProjection[];
} {
  const prior = previous.map((block, orderIndex) => ({
    block,
    orderIndex,
    id: isBlockId(block.id) ? block.id : '',
  }));
  const taken = new Set<number>();
  const used = new Set<string>();
  const blocks: ChapterBlock[] = [];

  const fresh = () => {
    let id = mint();
    while (!isBlockId(id) || used.has(id)) id = mint();
    used.add(id);
    return id;
  };

  const claim = (index: number) => {
    taken.add(index);
    const id = prior[index].id || fresh();
    used.add(id);
    return id;
  };

  const duplicateId = new Set<string>();
  const seenIncoming = new Set<string>();
  for (const block of next) {
    if (!isBlockId(block.id)) continue;
    if (seenIncoming.has(block.id)) duplicateId.add(block.id);
    seenIncoming.add(block.id);
  }

  next.forEach((block, index) => {
    let id = isBlockId(block.id) && !used.has(block.id) ? block.id : '';
    if (id) {
      const prevIndex = prior.findIndex((row, rowIndex) => row.id === id && !taken.has(rowIndex));
      const splitKeepsFirst = duplicateId.has(id);
      if (prevIndex >= 0 && (splitKeepsFirst || sameIdentity(prior[prevIndex].block, block))) {
        taken.add(prevIndex);
        used.add(id);
      } else if (prevIndex >= 0) {
        id = '';
      } else {
        used.add(id);
      }
    }
    if (!id) {
      if (prior[index] && !taken.has(index) && sameIdentity(prior[index].block, block)) {
        id = claim(index);
      } else if (block.type === 'paragraph') {
        const exact = prior.findIndex(
          (row, rowIndex) =>
            !taken.has(rowIndex) &&
            row.block.type === 'paragraph' &&
            normalizeText(blockPlain(row.block)) === normalizeText(blockPlain(block)) &&
            normalizeText(blockPlain(block)).length > 0,
        );
        id = exact >= 0 ? claim(exact) : fresh();
      } else {
        id = fresh();
      }
    }
    blocks.push({ ...block, id });
  });

  const projection: BlockProjection[] = blocks.map((block, orderIndex) => ({
    id: block.id as string,
    orderIndex,
    contentHash: contentHash(block),
    superseded: false,
  }));
  prior.forEach((row) => {
    if (!row.id || taken.has(row.orderIndex) || blocks.some((block) => block.id === row.id)) return;
    projection.push({
      id: row.id,
      orderIndex: row.orderIndex,
      contentHash: contentHash(row.block),
      superseded: true,
    });
  });
  return { blocks, projection };
}

export function readerBlocks(doc: ChapterDoc): { id: string; type: ChapterBlock['type']; orderIndex: number; text: string; html: string }[] {
  return doc.content
    .filter((block) => isBlockId(block.id))
    .map((block, orderIndex) => ({
      id: block.id as string,
      type: block.type,
      orderIndex,
      text: block.type === 'paragraph' ? block.content.map((node) => node.text).join('').normalize('NFC') : '',
      html: blockHtml(block),
    }));
}

function escapeText(value: string): string {
  return value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function blockHtml(block: ChapterBlock): string {
  if (block.type === 'sceneBreak') return '<hr>';
  if (block.type === 'image') return `<img src="${escapeText(block.src)}" alt="${escapeText(block.alt || '')}">`;
  const inner = block.content
    .map((node) => {
      let text = escapeText(node.text);
      if (node.marks?.includes('bold')) text = `<strong>${text}</strong>`;
      if (node.marks?.includes('italic')) text = `<em>${text}</em>`;
      return text;
    })
    .join('');
  return `<p>${inner}</p>`;
}

export function clampOffset(offset: number, text: string): number {
  const length = [...text.normalize('NFC')].length;
  if (!Number.isInteger(offset) || offset < 0) return 0;
  return Math.min(offset, length);
}

export function resolveReadingPoint(
  live: { id: string; orderIndex: number; text: string }[],
  saved: { blockId: string; charOffset: number; orderIndex: number },
): { blockId: string; charOffset: number } {
  const ordered = [...live].sort((a, b) => a.orderIndex - b.orderIndex);
  const found = ordered.find((block) => block.id === saved.blockId);
  if (found) return { blockId: found.id, charOffset: clampOffset(saved.charOffset, found.text) };
  const earlier = ordered.filter((block) => block.orderIndex <= saved.orderIndex);
  const prior = earlier[earlier.length - 1];
  const target = prior || ordered[0];
  if (!target) return { blockId: saved.blockId, charOffset: 0 };
  return { blockId: target.id, charOffset: 0 };
}

export function characterRatio(blocks: { id: string; type: string; text: string }[], blockId: string, charOffset: number): number {
  const total = blocks.reduce((sum, block) => sum + (block.type === 'paragraph' ? [...block.text.normalize('NFC')].length : 0), 0);
  if (total === 0) return 0;
  let passed = 0;
  for (const block of blocks) {
    const length = block.type === 'paragraph' ? [...block.text.normalize('NFC')].length : 0;
    if (block.id === blockId) {
      passed += Math.min(Math.max(charOffset, 0), length);
      break;
    }
    passed += length;
  }
  return Math.min(1, passed / total);
}

type BlockDb = {
  chapterBlock: {
    updateMany: (args: {
      where: { id: string; supersededAt: null };
      data: { supersededAt: Date; orderIndex: number; contentHash: string };
    }) => Promise<unknown>;
    findMany: (args: {
      where: { id: { in: string[] } };
      select: { id: true; chapterId: true; orderIndex: true; contentHash: true; supersededAt: true };
    }) => Promise<{ id: string; chapterId: string; orderIndex: number; contentHash: string; supersededAt: Date | null }[]>;
    update: (args: {
      where: { id: string };
      data: { chapterId: string; orderIndex: number; contentHash: string; supersededAt: null };
    }) => Promise<unknown>;
    createMany: (args: {
      data: { id: string; chapterId: string; orderIndex: number; contentHash: string }[];
    }) => Promise<unknown>;
  };
};

export async function writeBlockProjection(
  db: BlockDb,
  chapterId: string,
  projection: BlockProjection[],
  options?: { bulkCreate?: boolean },
) {
  const now = new Date();
  const live: BlockProjection[] = [];
  for (const row of projection) {
    if (row.superseded) {
      await db.chapterBlock.updateMany({
        where: { id: row.id, supersededAt: null },
        data: { supersededAt: now, orderIndex: row.orderIndex, contentHash: row.contentHash },
      });
      continue;
    }
    live.push(row);
  }
  if (!live.length) return;

  // Import tạo chương mới: bulk insert thay vì N upsert (104 chương × ~100 block).
  if (options?.bulkCreate) {
    await db.chapterBlock.createMany({
      data: live.map((row) => ({
        id: row.id,
        chapterId,
        orderIndex: row.orderIndex,
        contentHash: row.contentHash,
      })),
    });
    return;
  }

  // Đổi ver lại một truyện dài thì phần lớn đoạn văn giữ nguyên: chỉ ghi đoạn mới và đoạn có thay đổi.
  const saved = await db.chapterBlock.findMany({
    where: { id: { in: live.map((row) => row.id) } },
    select: { id: true, chapterId: true, orderIndex: true, contentHash: true, supersededAt: true },
  });
  const known = new Map(saved.map((row) => [row.id, row]));
  const added = live.filter((row) => !known.has(row.id));
  if (added.length) {
    await db.chapterBlock.createMany({
      data: added.map((row) => ({ id: row.id, chapterId, orderIndex: row.orderIndex, contentHash: row.contentHash })),
    });
  }
  for (const row of live) {
    const before = known.get(row.id);
    if (!before) continue;
    const same =
      before.chapterId === chapterId &&
      before.orderIndex === row.orderIndex &&
      before.contentHash === row.contentHash &&
      !before.supersededAt;
    if (same) continue;
    await db.chapterBlock.update({
      where: { id: row.id },
      data: { chapterId, orderIndex: row.orderIndex, contentHash: row.contentHash, supersededAt: null },
    });
  }
}

export function withBlockIds(previousRaw: string | null | undefined, incoming: ChapterDoc, mint: () => string) {
  let previous: ChapterBlock[] = [];
  if (previousRaw) {
    const parsed = parseContentJson(previousRaw);
    if (!('field' in parsed)) previous = parsed.content;
  }
  const assigned = assignBlockIds(previous, incoming.content, mint);
  return { doc: { type: 'doc' as const, content: assigned.blocks }, projection: assigned.projection };
}

export function preferProgress<T extends ProgressPoint>(
  left: T,
  right: T,
  displayOrder: (chapterId: string) => number,
): T {
  const delta = Math.abs(left.clientUpdatedAt - right.clientUpdatedAt);
  if (delta >= CONFLICT_WINDOW_MS) return left.clientUpdatedAt >= right.clientUpdatedAt ? left : right;
  const leftOrder = displayOrder(left.chapterId);
  const rightOrder = displayOrder(right.chapterId);
  if (leftOrder !== rightOrder) return leftOrder > rightOrder ? left : right;
  if (left.orderIndex !== right.orderIndex) return left.orderIndex > right.orderIndex ? left : right;
  if (left.charOffset !== right.charOffset) return left.charOffset > right.charOffset ? left : right;
  return left.clientUpdatedAt >= right.clientUpdatedAt ? left : right;
}
