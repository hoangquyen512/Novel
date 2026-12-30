import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import * as fs from 'fs';
import * as path from 'path';
import { buildDocx } from './docx-fixture';
import { draftFromDocx } from '../src/catalog/chapter-docx';

const fixtures = path.join(__dirname, 'fixtures');

function save(name: string, buffer: Buffer) {
  fs.mkdirSync(fixtures, { recursive: true });
  fs.writeFileSync(path.join(fixtures, name), buffer);
}

describe('[TC-CHA-IMP-013] BR-CHA-IMP-02 BR-CHA-IMP-05 docx files', () => {
  it('splits a real docx and keeps bold text', async () => {
    const buffer = buildDocx([
      { text: 'Lời tựa.' },
      { text: 'Chương 1 - Mở' },
      { text: 'Đoạn đậm', bold: true },
      { text: 'Chương 2 – Khác' },
      { text: 'Nghiêng', italic: true },
    ]);
    save('preamble-and-dash.docx', buffer);
    const draft = await draftFromDocx(buffer, []);
    assert.equal(draft.chapters.length, 2);
    assert.equal(draft.chapters[0].number, 1);
    assert.equal(draft.chapters[1].number, 2);
    assert.match(draft.preamble?.text || '', /Lời tựa/);
    assert.match(draft.chapters[0].html, /<strong>Đoạn đậm<\/strong>/);
    assert.match(draft.chapters[1].html, /<em>Nghiêng<\/em>/);
    assert.equal(draft.chapters.every((chapter) => chapter.resolution === 'create'), true);
  });

  it('writes the sample set used for review', async () => {
    save('separators.docx', buildDocx([
      { text: 'Chương 1 - Gạch' },
      { text: 'A' },
      { text: 'Chương 2: Hai chấm' },
      { text: 'B' },
      { text: 'Chương III — La Mã' },
      { text: 'C' },
    ]));
    save('duplicate-number.docx', buildDocx([
      { text: 'Chương 5 - Một' },
      { text: 'Nội dung một' },
      { text: 'Chương 5 - Hai' },
      { text: 'Nội dung hai' },
    ]));
    save('number-gap.docx', buildDocx([
      { text: 'Chương 3 - Ba' },
      { text: 'Ba' },
      { text: 'Chương 10 - Mười' },
      { text: 'Mười' },
    ]));
    save('no-heading.docx', buildDocx([{ text: 'Một file không có tiêu đề chương.' }]));
    const gap = await draftFromDocx(fs.readFileSync(path.join(fixtures, 'number-gap.docx')), []);
    assert.ok(gap.warnings.some((warning) => warning.code === 'NUMBER_GAP'));
    const duplicate = await draftFromDocx(fs.readFileSync(path.join(fixtures, 'duplicate-number.docx')), []);
    assert.ok(duplicate.warnings.some((warning) => warning.code === 'DUPLICATE_NUMBER'));
    const plain = await draftFromDocx(fs.readFileSync(path.join(fixtures, 'no-heading.docx')), []);
    assert.equal(plain.fallback, 'choose');
  });
});
