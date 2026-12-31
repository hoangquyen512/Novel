import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { ulid } from 'ulid';
import type { ChapterBlock } from '../src/catalog/chapter.rules';
import {
  assignBlockIds,
  characterRatio,
  paragraphKeepsId,
  preferProgress,
  resolveReadingPoint,
  shouldRecordProgress,
  writeBlockProjection,
} from '../src/catalog/block.rules';

function paragraph(text: string, id?: string): ChapterBlock {
  return { type: 'paragraph', id, content: [{ type: 'text', text }] };
}

const long = 'Gió mát thổi qua hiên nhà khi trời còn sớm và biển chưa dậy sóng.';
const similar = 'Gió mát thổi qua hiên nhà khi trời còn sớm và biển đã dậy sóng.';
const rewritten = 'Một đoạn hoàn toàn khác không còn chung từ nào với đoạn gió mát ban đầu hết.';

describe('[TC-RD-POS-001] BR-RD-POS-01 stable block ids', () => {
  it('keeps the id when a long paragraph changes only a little', () => {
    assert.equal(paragraphKeepsId(long, similar), true);
    const minted: string[] = [];
    const assigned = assignBlockIds([paragraph(long, '01ARZ3NDEKTSV4RRFFQ69G5FAV')], [paragraph(similar, '01ARZ3NDEKTSV4RRFFQ69G5FAV')], () => {
      const id = ulid();
      minted.push(id);
      return id;
    });
    assert.equal(assigned.blocks[0].id, '01ARZ3NDEKTSV4RRFFQ69G5FAV');
    assert.equal(minted.length, 0);
    assert.equal(assigned.projection.some((row) => row.superseded), false);
  });

  it('keeps an id when the editor omits it but the paragraph text is unchanged', () => {
    const assigned = assignBlockIds([paragraph(long, '01ARZ3NDEKTSV4RRFFQ69G5FAV')], [paragraph(long)], () => ulid());
    assert.equal(assigned.blocks[0].id, '01ARZ3NDEKTSV4RRFFQ69G5FAV');
  });

  it('mints a new id when Jaccard falls under 0.5 and marks the old id superseded', () => {
    const assigned = assignBlockIds([paragraph(long, '01ARZ3NDEKTSV4RRFFQ69G5FAV')], [paragraph(rewritten, '01ARZ3NDEKTSV4RRFFQ69G5FAV')], () => ulid());
    assert.notEqual(assigned.blocks[0].id, '01ARZ3NDEKTSV4RRFFQ69G5FAV');
    const old = assigned.projection.find((row) => row.id === '01ARZ3NDEKTSV4RRFFQ69G5FAV');
    assert.equal(old?.superseded, true);
  });

  it('mints a new id when a short paragraph changes one character', () => {
    const assigned = assignBlockIds(
      [paragraph('Chín chữ.', '01ARZ3NDEKTSV4RRFFQ69G5FAV')],
      [paragraph('Chín chứ?', '01ARZ3NDEKTSV4RRFFQ69G5FAV')],
      () => ulid(),
    );
    assert.notEqual(assigned.blocks[0].id, '01ARZ3NDEKTSV4RRFFQ69G5FAV');
  });

  it('gives the later copy a new id when a split reuses the same id', () => {
    const original = 'Câu đầu nằm trước dấu tách và câu sau nằm ở nửa còn lại của đoạn văn.';
    const left = 'Câu đầu nằm trước dấu tách';
    const right = 'và câu sau nằm ở nửa còn lại của đoạn văn.';
    const assigned = assignBlockIds(
      [paragraph(original, '01ARZ3NDEKTSV4RRFFQ69G5FAV')],
      [paragraph(left, '01ARZ3NDEKTSV4RRFFQ69G5FAV'), paragraph(right, '01ARZ3NDEKTSV4RRFFQ69G5FAV')],
      () => ulid(),
    );
    assert.equal(assigned.blocks[0].id, '01ARZ3NDEKTSV4RRFFQ69G5FAV');
    assert.notEqual(assigned.blocks[1].id, assigned.blocks[0].id);
  });
});

describe('[TC-RD-POS-002] BR-RD-POS-02 fallback when a block is gone', () => {
  it('lands on the nearest surviving block before the deleted one', () => {
    const point = resolveReadingPoint(
      [
        { id: '01ARZ3NDEKTSV4RRFFQ69G5FAA', orderIndex: 0, text: 'Đầu chương.' },
        { id: '01ARZ3NDEKTSV4RRFFQ69G5FAB', orderIndex: 2, text: 'Sau chỗ đã xóa.' },
      ],
      { blockId: '01ARZ3NDEKTSV4RRFFQ69G5FAV', charOffset: 12, orderIndex: 1 },
    );
    assert.equal(point.blockId, '01ARZ3NDEKTSV4RRFFQ69G5FAA');
    assert.equal(point.charOffset, 0);
  });

  it('lands on the first block when nothing before the deleted block survives', () => {
    const point = resolveReadingPoint(
      [{ id: '01ARZ3NDEKTSV4RRFFQ69G5FAB', orderIndex: 3, text: 'Chỉ còn đoạn sau.' }],
      { blockId: 'missing-id-not-ulid', charOffset: 4, orderIndex: 0 },
    );
    assert.equal(point.blockId, '01ARZ3NDEKTSV4RRFFQ69G5FAB');
  });

  it('clamps the offset inside a live block', () => {
    const point = resolveReadingPoint(
      [{ id: '01ARZ3NDEKTSV4RRFFQ69G5FAV', orderIndex: 1, text: 'Ngắn' }],
      { blockId: '01ARZ3NDEKTSV4RRFFQ69G5FAV', charOffset: 40, orderIndex: 1 },
    );
    assert.equal(point.charOffset, 4);
  });
});

describe('[TC-RD-POS-004] BR-RD-POS-04 device conflict', () => {
  const order = (id: string) => (id === 'chapter-later' ? 4 : 1);

  it('keeps the newer update when the clocks differ by 5 seconds or more', () => {
    const winner = preferProgress(
      { chapterId: 'chapter-early', blockId: 'a', charOffset: 1, orderIndex: 0, clientUpdatedAt: 10_000 },
      { chapterId: 'chapter-later', blockId: 'b', charOffset: 1, orderIndex: 0, clientUpdatedAt: 4_000 },
      order,
    );
    assert.equal(winner.chapterId, 'chapter-early');
  });

  it('keeps the later display order when the clocks differ by under 5 seconds', () => {
    const winner = preferProgress(
      { chapterId: 'chapter-early', blockId: 'a', charOffset: 9, orderIndex: 3, clientUpdatedAt: 10_000 },
      { chapterId: 'chapter-later', blockId: 'b', charOffset: 1, orderIndex: 0, clientUpdatedAt: 8_000 },
      order,
    );
    assert.equal(winner.chapterId, 'chapter-later');
  });

  it('keeps the later block when both devices are in the same chapter', () => {
    const winner = preferProgress(
      { chapterId: 'chapter-later', blockId: 'a', charOffset: 9, orderIndex: 1, clientUpdatedAt: 10_000 },
      { chapterId: 'chapter-later', blockId: 'b', charOffset: 1, orderIndex: 2, clientUpdatedAt: 9_000 },
      order,
    );
    assert.equal(winner.orderIndex, 2);
  });
});

describe('[TC-RD-POS-006] BR-RD-POS-06 local progress writes stay off the scroll burst', () => {
  it('records immediately when the anchor block changes and waits 1.5 seconds otherwise', () => {
    assert.equal(shouldRecordProgress(2_000, 1_900, true), true);
    assert.equal(shouldRecordProgress(2_000, 1_000, false), false);
    assert.equal(shouldRecordProgress(2_500, 1_000, false), true);
  });
});

describe('[TC-RD-POS-005] character ratio is not a scroll percentage', () => {
  it('counts characters before the saved offset', () => {
    const ratio = characterRatio(
      [
        { id: 'a', type: 'paragraph', text: '1234' },
        { id: 'b', type: 'paragraph', text: '5678' },
      ],
      'b',
      2,
    );
    assert.equal(ratio, 6 / 8);
  });
});

describe('[TC-RD-POS-009] replacing a chapter only writes paragraphs that changed', () => {
  it('adds new ones, updates changed or returning ones and leaves the rest alone', async () => {
    const row = (id: string, orderIndex: number, contentHash: string, supersededAt: Date | null = null) => ({ id, chapterId: 'c1', orderIndex, contentHash, supersededAt });
    const saved = [row('same', 0, 'a'), row('edited', 1, 'b'), row('back', 2, 'c', new Date()), row('gone', 3, 'd')];
    const calls: [string, unknown][] = [];
    const db = {
      chapterBlock: {
        findMany: async ({ where }: { where: { id: { in: string[] } } }) => saved.filter((item) => where.id.in.includes(item.id)),
        createMany: async ({ data }: { data: { id: string }[] }) => calls.push(['create', data.map((item) => item.id)]),
        update: async ({ where }: { where: { id: string } }) => calls.push(['update', where.id]),
        updateMany: async ({ where }: { where: { id: string } }) => calls.push(['supersede', where.id]),
      },
    };
    const next = (id: string, orderIndex: number, contentHash: string, superseded = false) => ({ id, orderIndex, contentHash, superseded });
    await writeBlockProjection(db, 'c1', [next('same', 0, 'a'), next('edited', 1, 'B'), next('back', 2, 'c'), next('new', 3, 'e'), next('gone', 3, 'd', true)]);
    assert.deepEqual(calls, [['supersede', 'gone'], ['create', ['new']], ['update', 'edited'], ['update', 'back']]);
  });
});
