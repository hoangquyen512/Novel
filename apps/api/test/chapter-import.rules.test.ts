import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  IMPORT_MAX_BYTES,
  IMPORT_MAX_CHAPTERS,
  annotateExisting,
  applySingleChapter,
  chapterLimitError,
  chapterStatusAfterImport,
  matchChapterHeading,
  mergePreviewChapters,
  splitPreviewChapter,
  splitSourceBlocks,
  uploadRejection,
  validateConfirm,
} from '../src/catalog/chapter-import.rules';
import { sanitizeHtml } from '../src/catalog/chapter.rules';

function blocks(lines: string[]) {
  return lines.map((line) => ({ text: line, html: `<p>${line}</p>` }));
}

describe('[TC-CHA-IMP-001] BR-CHA-IMP-01 heading catalog', () => {
  it('accepts arabic, padded, roman, and the listed separators', () => {
    assert.equal(matchChapterHeading('Chương 1')?.number, 1);
    assert.equal(matchChapterHeading('Chương 01')?.number, 1);
    assert.deepEqual(matchChapterHeading('Chương 1')?.patternIds, ['P-AR', 'S-NONE']);
    assert.equal(matchChapterHeading('Chương I')?.number, 1);
    assert.equal(matchChapterHeading('Chương IV - Đêm')?.titleName, 'Đêm');
    assert.equal(matchChapterHeading('Chương 2 – Mưa')?.titleName, 'Mưa');
    assert.equal(matchChapterHeading('Chương 3 — Nắng')?.titleName, 'Nắng');
    assert.equal(matchChapterHeading('Chương 4: Sáng')?.titleName, 'Sáng');
    assert.equal(matchChapterHeading('Chương 4：Sáng')?.titleName, 'Sáng');
  });
  it('rejects forms outside the catalog', () => {
    assert.equal(matchChapterHeading('Chuong 1'), null);
    assert.equal(matchChapterHeading('Chapter 1'), null);
    assert.equal(matchChapterHeading('Chương một'), null);
    assert.equal(matchChapterHeading('Chương IIII'), null);
    assert.equal(matchChapterHeading('Hôm đó Chương 1 bắt đầu'), null);
    assert.equal(matchChapterHeading('Chương 1 là một buổi sáng'), null);
  });
});

describe('[TC-CHA-IMP-002] BR-CHA-IMP-02 split body between headings', () => {
  it('assigns body text to the heading above it', () => {
    const draft = splitSourceBlocks(
      blocks(['Chương 1 - Gặp lại', 'Lan gặp Mai.', 'Chương 2: Mưa', 'Trời mưa.']),
    );
    assert.equal(draft.chapters.length, 2);
    assert.equal(draft.chapters[0].number, 1);
    assert.equal(draft.chapters[0].title, 'Gặp lại');
    assert.match(draft.chapters[0].html, /Lan gặp Mai/);
    assert.equal(draft.chapters[1].number, 2);
    assert.match(draft.chapters[1].html, /Trời mưa/);
    assert.doesNotMatch(draft.chapters[0].html, /Trời mưa/);
  });
});

describe('[TC-CHA-IMP-003] BR-CHA-IMP-03 preamble stays out of chapter 1', () => {
  it('keeps text before the first heading', () => {
    const draft = splitSourceBlocks(blocks(['Lời tựa của tác giả.', 'Chương 1 - Mở', 'Nội dung.']));
    assert.equal(draft.preamble?.text, 'Lời tựa của tác giả.');
    assert.doesNotMatch(draft.chapters[0].html, /Lời tựa/);
    assert.ok(draft.warnings.some((warning) => warning.code === 'PREAMBLE'));
  });
});

describe('[TC-CHA-IMP-004] BR-CHA-IMP-04 duplicates and gaps are warnings', () => {
  it('does not renumber duplicates or gaps', () => {
    const draft = splitSourceBlocks(
      blocks(['Chương 5 - A', 'Năm.', 'Chương 5 - B', 'Năm nữa.', 'Chương 10 - C', 'Mười.']),
    );
    assert.deepEqual(
      draft.chapters.map((chapter) => chapter.number),
      [5, 5, 10],
    );
    assert.ok(draft.warnings.some((warning) => warning.code === 'DUPLICATE_NUMBER'));
    assert.ok(draft.warnings.some((warning) => warning.code === 'NUMBER_GAP'));
  });
  it('blocks confirm until the author resolves a duplicate', () => {
    const draft = splitSourceBlocks(blocks(['Chương 5 - A', 'Năm.', 'Chương 5 - B', 'Năm nữa.']));
    const blocked = validateConfirm(draft.chapters, []);
    assert.equal(blocked?.code, 'IMPORT_CONFLICT_NUMBER');
    const fixed = draft.chapters.map((chapter, index) =>
      index === 1 ? { ...chapter, resolution: 'skip' as const } : chapter,
    );
    assert.equal(validateConfirm(fixed, []), null);
  });
});

describe('[TC-CHA-IMP-005] BR-CHA-IMP-05 keeps basic formatting', () => {
  it('keeps bold and italic from paragraph html', () => {
    const draft = splitSourceBlocks([
      { text: 'Chương 1 - Nét', html: '<p>Chương 1 - Nét</p>' },
      { text: 'Chữ đậm và nghiêng', html: '<p>Chữ <strong>đậm</strong> và <em>nghiêng</em></p>' },
    ]);
    assert.match(draft.chapters[0].html, /<strong>đậm<\/strong>/);
    assert.match(draft.chapters[0].html, /<em>nghiêng<\/em>/);
  });
});

describe('[TC-CHA-IMP-007] BR-CHA-IMP-07 size and chapter limits', () => {
  it('rejects non-docx and files over 20MB', () => {
    assert.equal(uploadRejection({ byteLength: 10, filename: 'a.doc' })?.code, 'UNSUPPORTED_MEDIA');
    assert.equal(uploadRejection({ byteLength: IMPORT_MAX_BYTES + 1, filename: 'a.docx' })?.code, 'PAYLOAD_TOO_LARGE');
    assert.equal(uploadRejection({ byteLength: 10, filename: 'a.docx' }), null);
  });
  it('flags more chapters than one file may hold', () => {
    const lines = Array.from({ length: IMPORT_MAX_CHAPTERS + 1 }, (_, index) => [
      `Chương ${index + 1} - N`,
      'Thân.',
    ]).flat();
    const draft = splitSourceBlocks(blocks(lines));
    assert.equal(draft.chapters.length, IMPORT_MAX_CHAPTERS + 1);
    assert.equal(chapterLimitError(draft.chapters.length), 'IMPORT_LIMIT_CHAPTERS');
  });
});

describe('[TC-CHA-IMP-008] BR-CHA-IMP-08 preview edits', () => {
  it('merges, splits, and deselects without writing chapters', () => {
    const draft = splitSourceBlocks(blocks(['Chương 1 - A', 'Một.', 'Hai.', 'Chương 2 - B', 'Ba.']));
    const merged = mergePreviewChapters(draft.chapters, draft.chapters[0].key, draft.chapters[1].key);
    assert.equal(merged.length, 1);
    assert.match(merged[0].html, /Một/);
    assert.match(merged[0].html, /Ba/);
    const split = splitPreviewChapter(draft.chapters, draft.chapters[0].key, 1);
    assert.equal(split.length, 3);
    assert.equal(split[1].number, null);
  });
});

describe('[TC-CHA-IMP-009] BR-CHA-IMP-09 confirm publishes chapters, not the story', () => {
  it('selected new chapters are creates; confirm status is published when long enough', () => {
    const draft = splitSourceBlocks(blocks(['Chương 1 - A', 'Nội dung chương dài hơn năm mươi ký tự để đủ điều kiện đăng.']));
    assert.equal(draft.chapters[0].resolution, 'create');
    assert.equal(validateConfirm(draft.chapters, []), null);
    assert.equal(chapterStatusAfterImport(60, 50), 'published');
    assert.equal(chapterStatusAfterImport(10, 50), 'draft');
  });
});

describe('[TC-CHA-IMP-010] BR-CHA-IMP-10 existing numbers need overwrite or skip', () => {
  it('warns and rejects a silent second chapter 1', () => {
    const draft = annotateExisting(splitSourceBlocks(blocks(['Chương 1 - Mới', 'Thêm chương mới đủ để xem.'])), [1]);
    assert.ok(draft.warnings.some((warning) => warning.code === 'EXISTING_NUMBER'));
    assert.equal(validateConfirm(draft.chapters, [1])?.code, 'IMPORT_CONFLICT_NUMBER');
    const overwrite = draft.chapters.map((chapter) => ({ ...chapter, resolution: 'overwrite' as const }));
    assert.equal(validateConfirm(overwrite, [1]), null);
  });
});

describe('[TC-CHA-IMP-011] BR-CHA-IMP-11 no heading is a fallback, not a hard error', () => {
  it('offers the whole file as one chapter', () => {
    const source = blocks(['Không có tiêu đề chương.', 'Chỉ là một đoạn dài.']);
    const draft = splitSourceBlocks(source);
    assert.equal(draft.chapters.length, 0);
    assert.equal(draft.fallback, 'choose');
    assert.ok(draft.warnings.some((warning) => warning.code === 'NO_HEADING'));
    const single = applySingleChapter(source, 3, 'Lời mở');
    assert.equal(single.number, 3);
    assert.equal(single.title, 'Lời mở');
    assert.match(single.html, /Không có tiêu đề/);
  });
});

describe('[TC-CHA-IMP-012] script in a block', () => {
  it('strips script and keeps bold', () => {
    const draft = splitSourceBlocks([
      { text: 'Chương 1 - A', html: '<p>Chương 1 - A</p>' },
      { text: 'Xin chào', html: '<p>Xin <strong>chào</strong><script>bad()</script></p>' },
    ]);
    assert.equal(draft.chapters.length, 1);
    assert.equal(sanitizeHtml(draft.chapters[0].html).includes('script'), false);
    assert.match(draft.chapters[0].html, /<strong>chào<\/strong>/);
  });
});

describe('[TC-CHA-IMP-015] BR-CHA-IMP-12 more heading shapes', () => {
  it('accepts a dot, a bracketed name and a missing space', () => {
    assert.equal(matchChapterHeading('Chương 5. Gặp lại')?.titleName, 'Gặp lại');
    assert.equal(matchChapterHeading('Chương 5 (Thượng)')?.titleName, '(Thượng)');
    assert.equal(matchChapterHeading('CHƯƠNG12: Mưa')?.number, 12);
    assert.equal(matchChapterHeading('Chương 1'.normalize('NFD'))?.number, 1);
  });
  it('needs a Heading style or bold line when nothing separates number and name', () => {
    assert.equal(matchChapterHeading('Chương 5 Gặp lại'), null);
    assert.equal(matchChapterHeading('Chương 5 Gặp lại', true)?.titleName, 'Gặp lại');
    assert.equal(matchChapterHeading('Chương Mở đầu', true), null);
    assert.equal(matchChapterHeading('Chương 1.5 - Lẻ', true), null);
  });
  it('numbers extras after the last chapter and ignores prose that mentions them', () => {
    const draft = splitSourceBlocks(
      blocks(['Chương 9 - Cuối', 'Hết.', 'Phiên ngoại 1: Hai năm sau', 'Ngoại truyện này rất dài.', 'Ngoại truyện', 'Thêm.']),
    );
    assert.deepEqual(draft.chapters.map((chapter) => [chapter.number, chapter.title]), [
      [9, 'Cuối'],
      [10, 'Phiên ngoại 1: Hai năm sau'],
      [11, 'Ngoại truyện'],
    ]);
    assert.match(draft.chapters[1].html, /Ngoại truyện này rất dài/);
  });
  it('drops a typed table of contents but keeps a chapter that is really empty', () => {
    const draft = splitSourceBlocks(
      blocks(['Chương 1 - A', 'Chương 2 - B', 'Chương 1 - A', 'Một.', 'Chương 2 - B', 'Hai.', 'Chương 3 - C']),
    );
    assert.deepEqual(draft.chapters.map((chapter) => [chapter.number, chapter.wordCount]), [[1, 1], [2, 1], [3, 0]]);
    assert.equal(draft.warnings.some((warning) => warning.code === 'DUPLICATE_NUMBER'), false);
  });
});
