import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { draftFromDocx } from '../src/catalog/chapter-docx';
import { DOCX_LIMITS, DocxReadError, readDocx } from '../src/catalog/docx-reader';
import { buildDocx, buildDocxXml, zipFiles } from './docx-fixture';

const p = (text: string, style = '') =>
  `<w:p>${style ? `<w:pPr><w:pStyle w:val="${style}"/></w:pPr>` : ''}<w:r><w:t xml:space="preserve">${text}</w:t></w:r></w:p>`;

describe('[TC-CHA-IMP-014] BR-CHA-IMP-05 docx reader', () => {
  it('joins one-letter runs and keeps bold and italic', async () => {
    const run = (text: string, props = '') => `<w:r>${props ? `<w:rPr>${props}</w:rPr>` : ''}<w:t xml:space="preserve">${text}</w:t></w:r>`;
    const { blocks } = await readDocx(
      buildDocxXml(`<w:p>${run('X')}${run('i')}${run('n ')}${run('ch', '<w:b/>')}${run('ào', '<w:b w:val="1"/>')}${run(' em', '<w:b w:val="0"/><w:i/>')}</w:p>`),
    );
    assert.equal(blocks.length, 1);
    assert.equal(blocks[0].text, 'Xin chào em');
    assert.equal(blocks[0].html, '<p>Xin <strong>chào</strong><em> em</em></p>');
  });

  it('keeps escaped characters safe and normalises decomposed Vietnamese', async () => {
    const { blocks } = await readDocx(buildDocxXml(p(`${'Chương'.normalize('NFD')} 1 &amp; &lt;b&gt; &#8220;x&#x201D;`)));
    assert.equal(blocks[0].text, 'Chương 1 & <b> “x”');
    assert.equal(blocks[0].html, '<p>Chương 1 &amp; &lt;b&gt; “x”</p>');
  });

  it('turns line breaks into paragraphs, but not inside a heading', async () => {
    const br = '<w:r><w:t>Chương 1</w:t><w:br/><w:t>Gặp lại</w:t></w:r>';
    const body = (await readDocx(buildDocxXml(`<w:p>${br}</w:p>`))).blocks;
    assert.deepEqual(body.map((block) => block.text), ['Chương 1', 'Gặp lại']);
    const heading = (await readDocx(buildDocxXml(`<w:p><w:pPr><w:pStyle w:val="Heading2"/></w:pPr>${br}</w:p>`))).blocks;
    assert.deepEqual(heading.map((block) => [block.text, block.level]), [['Chương 1 Gặp lại', 2]]);
  });

  it('finds headings and skips the table of contents by style name, not by localised id', async () => {
    const styles =
      '<w:style w:type="paragraph" w:styleId="u1"><w:name w:val="heading 1"/></w:style>' +
      '<w:style w:type="paragraph" w:styleId="Rieng"><w:name w:val="Tieu de rieng"/><w:basedOn w:val="u1"/></w:style>' +
      '<w:style w:type="paragraph" w:styleId="Mucluc1"><w:name w:val="toc 1"/></w:style>';
    const { blocks } = await readDocx(buildDocxXml(p('Chương 1 A 3', 'Mucluc1') + p('Chương 1 A', 'Rieng') + p('Thân.'), styles));
    assert.deepEqual(blocks.map((block) => [block.text, block.level]), [['Chương 1 A', 1], ['Thân.', 0]]);
  });

  it('leaves out deleted text, hidden text and pictures, and says pictures were dropped', async () => {
    const { blocks, dropped } = await readDocx(
      buildDocxXml(
        '<w:p><w:r><w:t>Còn</w:t></w:r><w:del><w:r><w:delText>xóa</w:delText></w:r></w:del>' +
          '<w:r><w:rPr><w:vanish/></w:rPr><w:t>ẩn</w:t></w:r>' +
          '<w:r><w:drawing><wp:x><w:p><w:r><w:t>ảnh</w:t></w:r></w:p></wp:x></w:drawing></w:r><w:r><w:t> đây</w:t></w:r></w:p>',
      ),
    );
    assert.deepEqual(blocks.map((block) => block.text), ['Còn đây']);
    assert.ok(dropped.some((note) => note.includes('Ảnh')));
  });

  it('keeps text pasted inside a table', async () => {
    const { blocks, dropped } = await readDocx(buildDocxXml(`<w:tbl><w:tr><w:tc>${p('Chương 1 - A')}${p('Thân.')}</w:tc></w:tr></w:tbl>`));
    assert.equal(blocks.length, 2);
    assert.ok(dropped.some((note) => note.includes('Bảng')));
  });

  it('explains broken files instead of crashing', async () => {
    await assert.rejects(readDocx(Buffer.from('không phải zip nhưng đủ dài để tìm chữ ký')), DocxReadError);
    await assert.rejects(readDocx(zipFiles([{ name: 'a.txt', data: Buffer.from('x') }])), DocxReadError);
    const cut = buildDocx([{ text: 'Chương 1' }]);
    const data = cut.indexOf('word/document.xml') + 'word/document.xml'.length;
    cut.fill(0xff, data, data + 40);
    await assert.rejects(readDocx(cut), DocxReadError);
  });
});

describe('[TC-CHA-IMP-017] BR-CHA-IMP-07 long files', () => {
  it('reads the same text no matter where the file is cut into pieces', async () => {
    const file = buildDocxXml(
      p('Chương 1 Gặp lại', 'Heading1') +
        '<w:p><w:r><w:drawing><wp:x><w:drawing><w:t>ảnh</w:t></w:drawing></wp:x></w:drawing></w:r><w:r><w:rPr><w:b/></w:rPr><w:t>Tiếng Việt có dấu &amp; ngoặc</w:t></w:r></w:p>' +
        p('Đoạn cuối.'),
    );
    const whole = await readDocx(file);
    assert.deepEqual(whole.blocks.map((block) => block.text), ['Chương 1 Gặp lại', 'Tiếng Việt có dấu & ngoặc', 'Đoạn cuối.']);
    for (let size = 64; size < 100; size += 1) assert.deepEqual(await readDocx(file, size), whole);
  });

  it('reads a small file whose XML unpacks to more than 200MB', async () => {
    const noise = `<w:p><w:pPr><w:rsid w:val="${'0'.repeat(1024 * 1024)}"/></w:pPr></w:p>`;
    const { blocks } = await readDocx(buildDocxXml(p('Chương 1 Đầu', 'Heading1') + noise.repeat(210) + p('Cuối.')));
    assert.deepEqual(blocks.map((block) => block.text), ['Chương 1 Đầu', 'Cuối.']);
  });

  it('still stops a file that never ends', async () => {
    const before = { ...DOCX_LIMITS };
    try {
      DOCX_LIMITS.xmlBytes = 1000;
      await assert.rejects(readDocx(buildDocxXml(p('Đoạn.').repeat(50))), /quá lớn/);
      Object.assign(DOCX_LIMITS, before, { textChars: 100 });
      await assert.rejects(readDocx(buildDocxXml(p('Đoạn.').repeat(50))), /quá lớn/);
    } finally {
      Object.assign(DOCX_LIMITS, before);
    }
  });
});

describe('[TC-CHA-IMP-016] BR-CHA-IMP-13 story title from the file', () => {
  it('suggests the first heading and does not warn when only the title sits before chapter 1', async () => {
    const draft = await draftFromDocx(buildDocxXml(p('Tên truyện', 'Heading1') + p('Chương 1 Mở đầu', 'Heading2') + p('Đoạn một.')), []);
    assert.equal(draft.suggestedTitle, 'Tên truyện');
    assert.equal(draft.preamble, null);
    assert.deepEqual(draft.warnings, []);
    assert.deepEqual([draft.chapters[0].number, draft.chapters[0].title], [1, 'Mở đầu']);
  });
  it('still reports a real preamble and never takes a chapter heading as the title', async () => {
    const withIntro = await draftFromDocx(buildDocxXml(p('Tên truyện', 'Heading1') + p('Văn án.') + p('Chương 1', 'Heading2') + p('Một.')), []);
    assert.ok(withIntro.warnings.some((warning) => warning.code === 'PREAMBLE'));
    const noTitle = await draftFromDocx(buildDocxXml(p('Chương 1 Mở', 'Heading1') + p('Một.')), []);
    assert.equal(noTitle.suggestedTitle, null);
  });
  it('takes an unstyled first line only when it is bold or stands alone before chapter 1', async () => {
    const titleOf = async (lines: { text: string; bold?: boolean }[]) => (await draftFromDocx(buildDocx(lines), [])).suggestedTitle;
    assert.equal(await titleOf([{ text: 'Gió mát biển' }, { text: 'Chương 1: Một' }, { text: 'Đoạn.' }]), 'Gió mát biển');
    assert.equal(await titleOf([{ text: 'Gió mát biển', bold: true }, { text: 'Tác giả: Qin' }, { text: 'Chương 1' }, { text: 'Đoạn.' }]), 'Gió mát biển');
    assert.equal(await titleOf([{ text: 'Gió mát biển' }, { text: 'Tác giả: Qin' }, { text: 'Chương 1' }, { text: 'Đoạn.' }]), null);
    assert.equal(await titleOf([{ text: 'Trời đã tối.' }, { text: 'Chương 1' }, { text: 'Đoạn.' }]), null);
  });
});
