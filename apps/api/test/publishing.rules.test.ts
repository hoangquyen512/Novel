import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { splitSourceBlocks, validateConfirm } from '../src/catalog/chapter-import.rules';
import { applyEdits, isTooShort, nothingToPublish, prependPreamble, previewChapter, readEdits } from '../src/catalog/publishing.rules';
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
