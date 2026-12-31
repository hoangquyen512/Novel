import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { splitSourceBlocks, validateConfirm } from '../src/catalog/chapter-import.rules';
import {
  applyEdits,
  chaptersFromText,
  isTooShort,
  nothingToPublish,
  numberChapters,
  prependPreamble,
  previewChapter,
  readEdits,
  readTextChapters,
} from '../src/catalog/publishing.rules';
import { coverLineWidth, wrapCoverTitle } from '../src/catalog/default-cover';

const LONG = 'Đoạn văn này đủ dài hơn năm mươi ký tự để chương được phép đăng công khai.';
const draftOf = (lines: string[]) => splitSourceBlocks(lines.map((line) => ({ text: line, html: `<p>${line}</p>` })));

describe('[TC-PUB-001] BR-PUB-02 edits from the preview step', () => {
  it('changes number, title and selection, and never the text', () => {
    const { chapters } = draftOf(['Chương 1 - A', LONG, 'Chương 1 - B', LONG]);
    const edits = readEdits([
      { key: 'c1', number: 1, title: ' Mới  ', selected: true, html: '<p>thay ruột</p>' },
      { key: 'c2', number: 2, title: 'B', selected: false },
      { key: 'la', number: 9, title: 'Lạ' },
      null,
    ]);
    const edited = applyEdits(chapters, edits);
    assert.equal(edited.length, 2);
    assert.deepEqual([edited[0].title, edited[0].html], ['Mới', chapters[0].html]);
    assert.equal(edited[1].selected, false);
    assert.equal(validateConfirm(edited, []), null);
  });
  it('still blocks duplicate numbers that the owner left in place', () => {
    const { chapters } = draftOf(['Chương 1 - A', LONG, 'Chương 1 - B', LONG]);
    assert.equal(validateConfirm(applyEdits(chapters, []), [])?.code, 'IMPORT_CONFLICT_NUMBER');
  });
});

describe('[TC-PUB-002] BR-PUB-03 something must be publishable', () => {
  it('refuses an empty selection and a file with only very short chapters', () => {
    const { chapters } = draftOf(['Chương 1 - A', 'Ngắn.', 'Chương 2 - B', LONG]);
    assert.equal(isTooShort(chapters[0]), true);
    assert.equal(previewChapter(chapters[1]).tooShort, false);
    assert.equal('html' in previewChapter(chapters[1]), false);
    assert.equal(nothingToPublish(chapters), null);
    assert.match(nothingToPublish([chapters[0]]) || '', /50 ký tự/);
    assert.match(nothingToPublish(chapters.map((chapter) => ({ ...chapter, selected: false }))) || '', /Chưa chọn/);
  });
});

describe('[TC-PUB-003] BR-PUB-04 preamble joins the first published chapter', () => {
  it('goes before the first selected chapter only', () => {
    const { chapters, preamble } = draftOf(['Văn án.', 'Chương 1 - A', LONG, 'Chương 2 - B', LONG]);
    const [first, second] = prependPreamble([{ ...chapters[0], selected: false }, chapters[1]], preamble);
    assert.equal(first.html, chapters[0].html);
    assert.match(second.html, /^<p>Văn án\.<\/p><p>Đoạn/);
    assert.equal(second.wordCount, chapters[1].wordCount + 2);
  });
});

describe('[TC-PUB-004] BR-PUB-05 text cover', () => {
  it('fits long titles in six lines', () => {
    assert.deepEqual(wrapCoverTitle('Gió mát biển').lines, ['Gió mát', 'biển']);
    const long = wrapCoverTitle('Sau khi sống lại, thừa tướng chỉ muốn buông tha cho hoàng thượng và về quê trồng rau nuôi cá');
    assert.ok(long.lines.length <= 6 && long.lines.every((line) => line.length <= 20));
  });

  it('shrinks the text so wide words stay inside the cover', () => {
    for (const title of ['Gió mát biển', 'HOÀNG THƯỢNG ĐỪNG MÀ', 'Thử đăng 1798593974135', 'Entertainmentindustry']) {
      const { lines, fontSize } = wrapCoverTitle(title);
      assert.ok(lines.every((line) => coverLineWidth(line) * fontSize <= 488), title);
    }
  });
});

describe('[TC-PUB-005] BR-PUB-08 chapter numbers of a story brought in as text', () => {
  const numbers = (titles: string[]) => numberChapters(titles).chapters.map((chapter) => [chapter.number, chapter.title, chapter.parts]);

  it('keeps the numbers written in the titles, whatever the style', () => {
    assert.deepEqual(numbers(['Chương 5: Gặp lại', 'Chapter 6', 'chuong 7 - Chia xa', '8. Bến mới', '#9', 'Chương 12']), [
      [5, 'Gặp lại', [0]],
      [6, 'Chương 6', [1]],
      [7, 'Chia xa', [2]],
      [8, 'Bến mới', [3]],
      [9, 'Chương 9', [4]],
      [12, 'Chương 12', [5]],
    ]);
  });
  it('joins an intro, a notice or a second half to its neighbour so later numbers do not shift', () => {
    assert.deepEqual(numbers(['Văn án', 'Chương 1', 'Chương 2 (1)', 'Chương 2 (2)', 'Thông báo', 'Chương 3']), [
      [1, 'Chương 1', [0, 1]],
      [2, '(1)', [2, 3, 4]],
      [3, 'Chương 3', [5]],
    ]);
  });
  it('gives extras after the last chapter their own numbers', () => {
    assert.deepEqual(numbers(['Chương 1', 'Ngoại truyện 1', 'Ngoại truyện 2']).map(([number, title]) => [number, title]), [
      [1, 'Chương 1'],
      [2, 'Ngoại truyện 1'],
      [3, 'Ngoại truyện 2'],
    ]);
  });
  it('counts from 1 when nothing is numbered or the numbers go backwards', () => {
    assert.deepEqual(numbers(['Gặp gỡ', '']).map(([number, title]) => [number, title]), [[1, 'Gặp gỡ'], [2, 'Chương 2']]);
    const restarted = numberChapters(['Quyển 1', 'Chương 1', 'Chương 2', 'Chương 1', 'Chương 2']);
    assert.equal(restarted.renumbered, true);
    assert.deepEqual(restarted.chapters.map((chapter) => chapter.number), [1, 2, 3, 4, 5]);
  });
  it('does not lose text when joining, and removes unsafe markup', () => {
    const { chapters, joined } = chaptersFromText([
      { title: 'Văn án <b>', html: '<p>Mở đầu.</p>' },
      { title: 'Chương 1: Một', html: `<p>${LONG}</p><script>alert(1)</script>` },
    ]);
    assert.deepEqual(joined, ['Văn án <b>']);
    assert.equal(chapters.length, 1);
    assert.match(chapters[0].html, /^<p>Văn án &lt;b&gt;<\/p><p>Mở đầu\.<\/p><p>Đoạn/);
    assert.doesNotMatch(chapters[0].html, /script/);
    assert.equal(validateConfirm(chapters, []), null);
  });
  it('refuses a body that is not a list of chapters', () => {
    assert.equal(readTextChapters(null), null);
    assert.equal(readTextChapters([]), null);
    assert.deepEqual(readTextChapters([{ title: ' A  b ', html: 5 }, null]), [{ title: 'A b', html: '' }, { title: '', html: '' }]);
  });
});
