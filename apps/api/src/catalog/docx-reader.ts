import { StringDecoder } from 'string_decoder';
import { createInflateRaw, inflateRawSync } from 'zlib';
import type { SourceBlock } from './chapter-import.rules';

/**
 * Đọc thẳng word/document.xml bằng một lượt quét, không dựng cây XML.
 * File truyện dài thường bung ra hàng chục MB XML (mỗi chữ một run), thư viện dựng cây
 * như mammoth mất vài phút; cách này dưới vài giây và chỉ giữ thứ truyện cần: chữ, đậm, nghiêng.
 * XML được giải nén và quét theo từng khúc, nên bộ nhớ không tăng theo độ dài file.
 */

const MB = 1024 * 1024;
const PIECE_BYTES = 4 * MB;

/** Chỉ để chặn file nén độc hại. Truyện thật nén khoảng 40 lần, file 20MB bung ra chừng 800MB XML. */
export const DOCX_LIMITS = { xmlBytes: 2048 * MB, textChars: 60_000_000, tagChars: 64 * MB, styleBytes: 32 * MB };

export class DocxReadError extends Error {}

const tooBig = () => new DocxReadError('Nội dung file Word quá lớn. Hãy chia thành vài file nhỏ hơn.');

export type DocxContent = { blocks: SourceBlock[]; dropped: string[] };

type StyleInfo = { level: number; toc: boolean };
type Segment = { text: string; bold: boolean; italic: boolean };

const NOTES = {
  image: 'Ảnh nhúng trong file đã bị bỏ.',
  table: 'Bảng được chuyển thành các đoạn văn thường.',
  note: 'Chú thích chân trang đã bị bỏ.',
  textbox: 'Chữ trong khung (text box) đã bị bỏ.',
} as const;

const SKIPPED = new Set([
  'w:drawing',
  'w:pict',
  'w:object',
  'mc:AlternateContent',
  'w:del',
  'w:moveFrom',
  'w:instrText',
]);

type ZipEntry = { data: Buffer; deflated: boolean };

function zipEntry(buffer: Buffer, wanted: string): ZipEntry | null {
  let end = buffer.length - 22;
  while (end >= 0 && buffer.readUInt32LE(end) !== 0x06054b50) end -= 1;
  if (end < 0) throw new DocxReadError('Không đọc được file .docx. File có thể bị hỏng.');
  const count = buffer.readUInt16LE(end + 10);
  let at = buffer.readUInt32LE(end + 16);
  for (let i = 0; i < count; i += 1) {
    if (buffer.readUInt32LE(at) !== 0x02014b50) break;
    const nameLength = buffer.readUInt16LE(at + 28);
    const name = buffer.toString('utf8', at + 46, at + 46 + nameLength).replace(/\\/g, '/');
    if (name === wanted) {
      const method = buffer.readUInt16LE(at + 10);
      const size = buffer.readUInt32LE(at + 20);
      const local = buffer.readUInt32LE(at + 42);
      const start = local + 30 + buffer.readUInt16LE(local + 26) + buffer.readUInt16LE(local + 28);
      const data = buffer.subarray(start, start + size);
      if (method !== 0 && method !== 8) {
        throw new DocxReadError('File Word dùng kiểu nén chưa hỗ trợ. Hãy lưu lại bằng Word rồi thử lại.');
      }
      return { data, deflated: method === 8 };
    }
    at += 46 + nameLength + buffer.readUInt16LE(at + 30) + buffer.readUInt16LE(at + 32);
  }
  return null;
}

async function* xmlPieces({ data, deflated }: ZipEntry, pieceBytes: number): AsyncGenerator<string> {
  const decoder = new StringDecoder('utf8');
  if (!deflated) {
    for (let at = 0; at < data.length; at += pieceBytes) yield decoder.write(data.subarray(at, at + pieceBytes));
    return;
  }
  const inflate = createInflateRaw({ chunkSize: pieceBytes });
  inflate.end(data);
  let total = 0;
  for await (const piece of inflate as AsyncIterable<Buffer>) {
    total += piece.length;
    if (total > DOCX_LIMITS.xmlBytes) throw tooBig();
    yield decoder.write(piece);
  }
}

function attr(tag: string, name: string): string | null {
  const match = new RegExp(`\\s${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)')`).exec(tag);
  return match ? match[1] ?? match[2] : null;
}

function isOn(tag: string): boolean {
  const value = attr(tag, 'w:val');
  return value == null || !['0', 'false', 'off', 'none'].includes(value.toLowerCase());
}

function decode(text: string): string {
  if (!text.includes('&')) return text;
  return text.replace(/&(?:#(\d+)|#x([0-9a-fA-F]+)|(amp|lt|gt|quot|apos));/g, (whole, dec, hex, named) => {
    if (named) return { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" }[named as string] as string;
    const code = dec ? Number(dec) : parseInt(hex, 16);
    return code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : whole;
  });
}

function escapeHtml(text: string): string {
  return text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

/** Tên style ("heading 1", "toc 1") giữ nguyên ở mọi ngôn ngữ Word; styleId thì không. */
function readStyles(xml: string): Map<string, StyleInfo> {
  const raw = new Map<string, { level: number; toc: boolean; base: string | null }>();
  for (const match of xml.matchAll(/<w:style\b([^>]*)>([\s\S]*?)<\/w:style>/g)) {
    const id = attr(match[1], 'w:styleId');
    if (!id) continue;
    const pick = (tag: string) => {
      const found = new RegExp(`<${tag}\\b[^>]*>`).exec(match[2]);
      return found ? attr(found[0], 'w:val') : null;
    };
    const name = (pick('w:name') || '').toLowerCase();
    const heading = /^heading (\d)$/.exec(name);
    const outline = pick('w:outlineLvl');
    const level = heading ? Number(heading[1]) : name === 'title' ? 1 : outline && Number(outline) < 9 ? Number(outline) + 1 : 0;
    raw.set(id, { level, toc: /^toc \d$/.test(name), base: pick('w:basedOn') });
  }
  const styles = new Map<string, StyleInfo>();
  for (const [id, own] of raw) {
    let level = own.level;
    let base = own.base;
    for (let hop = 0; !level && base && hop < 10; hop += 1) {
      const parent = raw.get(base);
      level = parent?.level || 0;
      base = parent?.base || null;
    }
    styles.set(id, { level, toc: own.toc });
  }
  return styles;
}

function styleOf(styles: Map<string, StyleInfo>, id: string): StyleInfo {
  const known = styles.get(id);
  if (known) return known;
  const heading = /^heading(\d)$/i.exec(id);
  return { level: heading ? Number(heading[1]) : 0, toc: /^toc\d$/i.test(id) };
}

/** Chuỗi cắt ra từ XML giữ cả khúc XML trong bộ nhớ; chép lại để chỉ giữ phần chữ. */
function detached(text: string): string {
  return Buffer.from(text, 'utf8').toString('utf8');
}

function blockFrom(line: Segment[], level: number): SourceBlock | null {
  const merged: Segment[] = [];
  for (const segment of line) {
    const last = merged[merged.length - 1];
    if (last && last.bold === segment.bold && last.italic === segment.italic) last.text += segment.text;
    else merged.push({ ...segment });
  }
  for (const segment of merged) {
    segment.text = decode(segment.text).normalize('NFC').replace(/[\u200b\ufeff]/g, '');
  }
  const text = merged.map((segment) => segment.text).join('').replace(/\s+/g, ' ').trim();
  if (!text) return null;
  merged[0].text = merged[0].text.trimStart();
  merged[merged.length - 1].text = merged[merged.length - 1].text.trimEnd();
  const inner = merged
    .map((segment) => {
      let html = escapeHtml(segment.text);
      if (!html) return '';
      if (segment.bold) html = `<strong>${html}</strong>`;
      if (segment.italic) html = `<em>${html}</em>`;
      return html;
    })
    .join('');
  return {
    text: detached(text),
    html: detached(`<p>${inner}</p>`),
    level,
    bold: merged.every((segment) => segment.bold || !segment.text.trim()),
  };
}

function documentScanner(styles: Map<string, StyleInfo>) {
  const blocks: SourceBlock[] = [];
  const dropped = new Set<string>();
  let lines: Segment[][] = [[]];
  let level = 0;
  let toc = false;
  let inParagraphProps = false;
  let inRun = false;
  let inRunProps = false;
  let bold = false;
  let italic = false;
  let hidden = false;
  let kept = 0;

  const push = (text: string) => {
    kept += text.length;
    if (kept > DOCX_LIMITS.textChars) throw tooBig();
    if (!hidden) lines[lines.length - 1].push({ text, bold, italic });
  };
  const flush = () => {
    if (!toc) {
      // Trong Word, Shift+Enter ở dòng tiêu đề chỉ để xuống dòng cho đẹp; ở thân truyện nó tách đoạn.
      const joined = level ? [lines.flatMap((line, index) => (index ? [{ text: ' ', bold: false, italic: false }, ...line] : line))] : lines;
      for (const line of joined) {
        const block = blockFrom(line, level);
        if (block) blocks.push(block);
      }
    }
    lines = [[]];
    level = 0;
    toc = false;
  };

  /** Quét một khúc, trả về chỗ đã quét xong. Phần tử bị cắt giữa hai khúc được quét lại khi có khúc sau. */
  const scan = (xml: string, last: boolean): number => {
    let at = 0;
    for (;;) {
      const open = xml.indexOf('<', at);
      if (open < 0) return xml.length;
      const close = xml.indexOf('>', open);
      if (close < 0) return open;
      at = close + 1;
      const ending = xml.charCodeAt(open + 1) === 47;
      const empty = xml.charCodeAt(close - 1) === 47;
      let nameEnd = open + (ending ? 2 : 1);
      const nameStart = nameEnd;
      while (nameEnd < close) {
        const code = xml.charCodeAt(nameEnd);
        if (code === 47 || code <= 32) break;
        nameEnd += 1;
      }
      const name = xml.slice(nameStart, nameEnd);

      if (SKIPPED.has(name)) {
        if (ending || empty) continue;
        const from = at;
        let depth = 1;
        while (depth > 0) {
          const nextClose = xml.indexOf(`</${name}>`, at);
          if (nextClose < 0) {
            if (!last) return open;
            at = xml.length;
            break;
          }
          let nextOpen = xml.indexOf(`<${name}`, at);
          while (nextOpen >= 0 && nextOpen < nextClose) {
            const tagEnd = xml.indexOf('>', nextOpen);
            if (xml.charCodeAt(tagEnd - 1) !== 47 && /[\s>]/.test(xml[nextOpen + name.length + 1])) depth += 1;
            nextOpen = xml.indexOf(`<${name}`, tagEnd);
          }
          depth -= 1;
          at = nextClose + name.length + 3;
        }
        if (name === 'w:drawing' || name === 'w:pict' || name === 'w:object' || name === 'mc:AlternateContent') {
          dropped.add(xml.slice(from, at).includes('<w:txbxContent') ? NOTES.textbox : NOTES.image);
        }
        continue;
      }

      switch (name) {
        case 'w:p':
          if (ending) flush();
          break;
        case 'w:pPr':
          inParagraphProps = !ending && !empty;
          break;
        case 'w:pStyle':
          if (inParagraphProps) {
            const style = styleOf(styles, attr(xml.slice(open, close), 'w:val') || '');
            level = level || style.level;
            toc = style.toc;
          }
          break;
        case 'w:outlineLvl':
          if (inParagraphProps) {
            const outline = Number(attr(xml.slice(open, close), 'w:val'));
            if (outline >= 0 && outline < 9) level = outline + 1;
          }
          break;
        case 'w:r':
          inRun = !ending && !empty;
          bold = false;
          italic = false;
          hidden = false;
          break;
        case 'w:rPr':
          inRunProps = !ending && !empty;
          break;
        case 'w:b':
          if (inRun && inRunProps) bold = isOn(xml.slice(open, close));
          break;
        case 'w:i':
          if (inRun && inRunProps) italic = isOn(xml.slice(open, close));
          break;
        case 'w:vanish':
          if (inRun && inRunProps) hidden = isOn(xml.slice(open, close));
          break;
        case 'w:t': {
          if (!inRun || ending || empty) break;
          const textEnd = xml.indexOf('</w:t>', at);
          if (textEnd < 0) {
            if (!last) return open;
            break;
          }
          push(xml.slice(at, textEnd));
          at = textEnd + 6;
          break;
        }
        case 'w:tab':
          if (inRun && !inRunProps) push(' ');
          break;
        case 'w:noBreakHyphen':
          if (inRun) push('-');
          break;
        case 'w:br':
        case 'w:cr':
          if (inRun && !ending && !/w:type\s*=\s*["'](page|column)/.test(xml.slice(open, close))) lines.push([]);
          break;
        case 'w:tbl':
          dropped.add(NOTES.table);
          break;
        case 'w:footnoteReference':
        case 'w:endnoteReference':
          dropped.add(NOTES.note);
          break;
        default:
      }
    }
  };

  return { scan, result: (): DocxContent => ({ blocks, dropped: [...dropped] }) };
}

export async function readDocx(buffer: Buffer, pieceBytes = PIECE_BYTES): Promise<DocxContent> {
  try {
    const document = zipEntry(buffer, 'word/document.xml');
    if (!document) throw new DocxReadError('File không phải tài liệu Word (.docx) hợp lệ.');
    const styles = zipEntry(buffer, 'word/styles.xml');
    const stylesXml = styles?.deflated ? inflateRawSync(styles.data, { maxOutputLength: DOCX_LIMITS.styleBytes }) : styles?.data;
    const scanner = documentScanner(readStyles(stylesXml?.toString('utf8') || ''));
    let rest = '';
    for await (const piece of xmlPieces(document, pieceBytes)) {
      const xml = rest + piece;
      rest = xml.slice(scanner.scan(xml, false));
      if (rest.length > DOCX_LIMITS.tagChars) throw tooBig();
    }
    scanner.scan(rest, true);
    return scanner.result();
  } catch (error) {
    if (error instanceof DocxReadError) throw error;
    if ((error as NodeJS.ErrnoException).code === 'ERR_BUFFER_TOO_LARGE') throw tooBig();
    throw new DocxReadError('Không đọc được file .docx. File có thể bị hỏng.');
  }
}
