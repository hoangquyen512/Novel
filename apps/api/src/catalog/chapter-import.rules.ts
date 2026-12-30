import { docToHtml, htmlToDoc, plainText, sanitizeHtml, validateTitle, wordCount, type ChapterDoc } from './chapter.rules';

export const IMPORT_MAX_BYTES = 20 * 1024 * 1024;
export const IMPORT_MAX_CHAPTERS = 2000;

export const HEADING_CATALOG = [
  { id: 'P-AR', description: 'Chương + số thường, cho phép số 0 đứng đầu' },
  { id: 'P-RO', description: 'Chương + số La Mã chuẩn' },
  { id: 'S-NONE', description: 'Không có tên sau số' },
  { id: 'S-HY', description: 'Tên sau dấu -' },
  { id: 'S-EN', description: 'Tên sau dấu –' },
  { id: 'S-EM', description: 'Tên sau dấu —' },
  { id: 'S-COL', description: 'Tên sau dấu : hoặc ：' },
  { id: 'S-DOT', description: 'Tên sau dấu .' },
  { id: 'S-PAR', description: 'Tên nằm trọn trong ngoặc tròn' },
  { id: 'S-STY', description: 'Tên cách số một dấu cách, chỉ khi dòng dùng style Heading hoặc in đậm cả dòng' },
  { id: 'P-EX', description: 'Phiên ngoại / Ngoại truyện, đánh số nối tiếp chương trước' },
] as const;

const SEPARATORS = new Set(['-', '–', '—', ':', '：', '.']);
const EXTRA_RE = /^(?:phiên ngoại|ngoại truyện)(?=$|[\s:：.\-–—])/i;
const EXTRA_PLAIN_RE = /^(?:phiên ngoại|ngoại truyện)\s*(?:\d+|[ivxlcdm]+)?\s*(?:[:：.\-–—].*)?$/i;
const HEADING_LINE_MAX = 150;
const ROMAN_RE = /^(?=[IVXLCDM])M{0,4}(CM|CD|D?C{0,3})(XC|XL|L?X{0,3})(IX|IV|V?I{0,3})$/i;

export type ImportWarningCode =
  | 'DUPLICATE_NUMBER'
  | 'NUMBER_GAP'
  | 'EXISTING_NUMBER'
  | 'DROPPED_FORMAT'
  | 'PREAMBLE'
  | 'NO_HEADING'
  | 'TITLE_TOO_LONG';

export type ImportWarning = {
  code: ImportWarningCode;
  message: string;
  numbers?: number[];
};

export type ImportResolution = 'create' | 'overwrite' | 'skip';

export type PreviewChapter = {
  key: string;
  number: number | null;
  title: string;
  html: string;
  wordCount: number;
  excerpt: string;
  selected: boolean;
  resolution: ImportResolution;
};

export type Preamble = { html: string; text: string; wordCount: number } | null;

export type ImportDraft = {
  chapters: PreviewChapter[];
  warnings: ImportWarning[];
  preamble: Preamble;
  dropped: string[];
  fallback: 'none' | 'choose';
};

/** level: cấp Heading trong Word (0 = đoạn thường). bold: cả dòng in đậm. */
export type SourceBlock = { text: string; html: string; level?: number; bold?: boolean };

export type HeadingMatch = {
  number: number;
  numberRaw: string;
  titleName: string;
  patternIds: string[];
};

function romanToInt(raw: string): number | null {
  if (!ROMAN_RE.test(raw)) return null;
  const map: Record<string, number> = { I: 1, V: 5, X: 10, L: 50, C: 100, D: 500, M: 1000 };
  const token = raw.toUpperCase();
  let total = 0;
  for (let i = 0; i < token.length; i += 1) {
    const value = map[token[i]];
    const next = map[token[i + 1]] || 0;
    total += value < next ? -value : value;
  }
  return total >= 1 ? total : null;
}

/** styled: dòng dùng style Heading hoặc in đậm cả dòng, nên "Chương 5 Gặp lại" chắc chắn là tiêu đề. */
export function matchChapterHeading(line: string, styled = false): HeadingMatch | null {
  const raw = line.normalize('NFC').replace(/\s+/g, ' ').trim();
  if (!raw) return null;
  const lower = raw.toLocaleLowerCase('vi');
  if (!/^chương(?: |\d)/.test(lower)) return null;
  const rest = raw.slice('chương'.length).trim();
  const tokenMatch = rest.match(/^(\d+|[IVXLCDMivxlcdm]+)([\s\S]*)$/);
  if (!tokenMatch) return null;
  const token = tokenMatch[1];
  const spaced = /^\s/.test(tokenMatch[2] || '');
  const leftover = (tokenMatch[2] || '').trim();
  let number: number | null = null;
  const patternIds: string[] = [];
  if (/^\d+$/.test(token)) {
    number = Number(token);
    if (number < 1) return null;
    patternIds.push('P-AR');
  } else {
    number = romanToInt(token);
    if (number == null) return null;
    patternIds.push('P-RO');
  }
  let titleName = '';
  if (!leftover) patternIds.push('S-NONE');
  else {
    const separator = leftover[0];
    // "Chương 1.5" là số lẻ, không phải chương 1 tên "5".
    if (/^\.\d/.test(leftover)) return null;
    if (SEPARATORS.has(separator)) {
      if (separator === '-') patternIds.push('S-HY');
      else if (separator === '–') patternIds.push('S-EN');
      else if (separator === '—') patternIds.push('S-EM');
      else if (separator === '.') patternIds.push('S-DOT');
      else patternIds.push('S-COL');
      titleName = leftover.slice(1).trim();
    } else if (/^\([^()]+\)$/.test(leftover)) {
      patternIds.push('S-PAR');
      titleName = leftover;
    } else if (styled && spaced && raw.length <= HEADING_LINE_MAX) {
      patternIds.push('S-STY');
      titleName = leftover;
    } else return null;
  }
  return { number, numberRaw: token, titleName, patternIds };
}

function matchExtraHeading(line: string, styled: boolean, number: number): HeadingMatch | null {
  const raw = line.normalize('NFC').replace(/\s+/g, ' ').trim();
  if (raw.length > HEADING_LINE_MAX || !EXTRA_RE.test(raw)) return null;
  if (!styled && !EXTRA_PLAIN_RE.test(raw)) return null;
  return { number, numberRaw: '', titleName: raw, patternIds: ['P-EX'] };
}

function excerptOf(text: string): string {
  const flat = text.replace(/\s+/g, ' ').trim();
  return flat.length <= 140 ? flat : `${flat.slice(0, 139)}…`;
}

function chapterFromBlocks(key: string, heading: HeadingMatch | null, blocks: SourceBlock[], numberOverride?: number | null): PreviewChapter {
  const html = sanitizeHtml(blocks.map((block) => block.html).join(''));
  const doc = htmlToDoc(html);
  const text = plainText(doc);
  const number = numberOverride === undefined ? heading?.number ?? null : numberOverride;
  const proposed = heading ? (heading.titleName || (number ? `Chương ${number}` : '')) : '';
  const titleCheck = validateTitle(proposed);
  return {
    key,
    number,
    title: titleCheck.value,
    html,
    wordCount: wordCount(doc),
    excerpt: excerptOf(text),
    selected: true,
    resolution: 'create',
  };
}

export function splitSourceBlocks(blocks: SourceBlock[]): ImportDraft {
  const usable = blocks.filter((block) => block.text.replace(/\s+/g, ' ').trim().length > 0 || block.html.includes('<hr'));
  const warnings: ImportWarning[] = [];
  const preambleBlocks: SourceBlock[] = [];
  const sections: { heading: HeadingMatch; blocks: SourceBlock[] }[] = [];
  let lastNumber = 0;

  for (const block of usable) {
    const styled = !!block.level || !!block.bold;
    const heading =
      matchChapterHeading(block.text, styled) ||
      (sections.length ? matchExtraHeading(block.text, styled, lastNumber + 1) : null);
    if (heading) {
      lastNumber = Math.max(lastNumber, heading.number);
      sections.push({ heading, blocks: [] });
      continue;
    }
    if (!sections.length) preambleBlocks.push(block);
    else sections[sections.length - 1].blocks.push(block);
  }

  // Mục lục gõ tay lặp lại tên chương mà không có nội dung: bỏ dòng mục lục, giữ chương thật.
  const withBody = new Set(sections.filter((section) => section.blocks.length).map((section) => section.heading.number));
  const chapters = sections
    .filter((section) => section.blocks.length || !withBody.has(section.heading.number))
    .map((section, index) => chapterFromBlocks(`c${index + 1}`, section.heading, section.blocks));

  const preambleHtml = sanitizeHtml(preambleBlocks.map((block) => block.html).join(''));
  const preambleDoc = htmlToDoc(preambleHtml);
  const preambleText = plainText(preambleDoc).trim();
  const preamble: Preamble = preambleText
    ? { html: preambleHtml, text: preambleText, wordCount: wordCount(preambleDoc) }
    : null;
  if (!chapters.length) {
    warnings.push({
      code: 'NO_HEADING',
      message: 'Không thấy dòng "Chương n". Có thể coi cả file là một chương, hoặc tự đánh dấu chỗ ngắt.',
    });
    return { chapters: [], warnings, preamble: preamble || wholePreamble(usable), dropped: [], fallback: 'choose' };
  }

  if (preamble) {
    warnings.push({
      code: 'PREAMBLE',
      message: 'Có nội dung trước chương đầu. Phần này chưa được gộp vào chương nào.',
    });
  }
  warnings.push(...collectNumberWarnings(chapters));
  warnings.push(...collectTitleWarnings(chapters));
  return { chapters, warnings, preamble, dropped: [], fallback: 'none' };
}

function wholePreamble(blocks: SourceBlock[]): Preamble {
  const html = sanitizeHtml(blocks.map((block) => block.html).join(''));
  const doc = htmlToDoc(html);
  const text = plainText(doc).trim();
  if (!text) return null;
  return { html, text, wordCount: wordCount(doc) };
}

export function chapterLimitError(count: number): string | null {
  if (count > IMPORT_MAX_CHAPTERS) return `IMPORT_LIMIT_CHAPTERS`;
  return null;
}

function collectNumberWarnings(chapters: PreviewChapter[]): ImportWarning[] {
  const warnings: ImportWarning[] = [];
  const counts = new Map<number, number>();
  for (const chapter of chapters) {
    if (chapter.number == null) continue;
    counts.set(chapter.number, (counts.get(chapter.number) || 0) + 1);
  }
  const duplicates = [...counts.entries()].filter(([, count]) => count > 1).map(([number]) => number);
  if (duplicates.length) {
    warnings.push({
      code: 'DUPLICATE_NUMBER',
      message: `Số chương bị trùng: ${duplicates.join(', ')}. Hệ thống không tự đánh lại số.`,
      numbers: duplicates,
    });
  }
  const unique = [...counts.keys()].sort((a, b) => a - b);
  const gaps: number[] = [];
  for (let i = 1; i < unique.length; i += 1) {
    if (unique[i] - unique[i - 1] > 1) gaps.push(unique[i - 1], unique[i]);
  }
  if (gaps.length) {
    warnings.push({
      code: 'NUMBER_GAP',
      message: 'Số chương bị nhảy cóc. Hệ thống không tự điền số thiếu.',
      numbers: [...new Set(gaps)],
    });
  }
  return warnings;
}

function collectTitleWarnings(chapters: PreviewChapter[]): ImportWarning[] {
  const bad = chapters.filter((chapter) => validateTitle(chapter.title).error);
  if (!bad.length) return [];
  return [{ code: 'TITLE_TOO_LONG', message: 'Có chương chưa có tên hợp lệ (1–150 ký tự).' }];
}

export function refreshWarnings(draft: ImportDraft, existingNumbers: number[] = []): ImportDraft {
  const kept = draft.warnings.filter((warning) => warning.code === 'DROPPED_FORMAT' || warning.code === 'NO_HEADING');
  const structural: ImportWarning[] = [...kept];
  if (draft.preamble && draft.chapters.length) {
    structural.push({
      code: 'PREAMBLE',
      message: 'Có nội dung trước chương đầu. Phần này chưa được gộp vào chương nào.',
    });
  }
  return annotateExisting(
    {
      ...draft,
      warnings: [...structural, ...collectNumberWarnings(draft.chapters), ...collectTitleWarnings(draft.chapters)],
    },
    existingNumbers,
  );
}

export function annotateExisting(draft: ImportDraft, existingNumbers: number[]): ImportDraft {
  const existing = new Set(existingNumbers);
  const hit = draft.chapters.map((chapter) => chapter.number).filter((number): number is number => number != null && existing.has(number));
  if (!hit.length) return draft;
  const unique = [...new Set(hit)];
  return {
    ...draft,
    warnings: [
      ...draft.warnings,
      {
        code: 'EXISTING_NUMBER',
        message: `Số đã có trong truyện: ${unique.join(', ')}. Hãy chọn ghi đè hoặc bỏ qua.`,
        numbers: unique,
      },
    ],
  };
}

export function applySingleChapter(blocks: SourceBlock[], number: number, title: string): PreviewChapter {
  const safeTitle = validateTitle(title);
  const html = sanitizeHtml(blocks.map((block) => block.html).join(''));
  const doc = htmlToDoc(html);
  return {
    key: 'c1',
    number,
    title: safeTitle.value,
    html,
    wordCount: wordCount(doc),
    excerpt: excerptOf(plainText(doc)),
    selected: true,
    resolution: 'create',
  };
}

export function mergePreviewChapters(chapters: PreviewChapter[], keyA: string, keyB: string): PreviewChapter[] {
  const indexA = chapters.findIndex((chapter) => chapter.key === keyA);
  const indexB = chapters.findIndex((chapter) => chapter.key === keyB);
  if (indexA < 0 || indexB < 0 || indexA === indexB) return chapters;
  const first = chapters[indexA];
  const second = chapters[indexB];
  const html = sanitizeHtml(`${first.html}${second.html}`);
  const doc = htmlToDoc(html);
  const merged: PreviewChapter = {
    ...first,
    html,
    wordCount: wordCount(doc),
    excerpt: excerptOf(plainText(doc)),
  };
  return chapters.filter((chapter) => chapter.key !== keyB).map((chapter) => (chapter.key === keyA ? merged : chapter));
}

export function splitPreviewChapter(chapters: PreviewChapter[], key: string, blockIndex: number): PreviewChapter[] {
  const index = chapters.findIndex((chapter) => chapter.key === key);
  if (index < 0) return chapters;
  const chapter = chapters[index];
  const doc = htmlToDoc(chapter.html);
  if (blockIndex <= 0 || blockIndex >= doc.content.length) return chapters;
  const left = htmlFromSlice(doc, 0, blockIndex);
  const right = htmlFromSlice(doc, blockIndex, doc.content.length);
  const next: PreviewChapter = {
    key: `${key}-split`,
    number: null,
    title: '',
    html: right,
    wordCount: wordCount(htmlToDoc(right)),
    excerpt: excerptOf(plainText(htmlToDoc(right))),
    selected: true,
    resolution: 'create',
  };
  const updated: PreviewChapter = {
    ...chapter,
    html: left,
    wordCount: wordCount(htmlToDoc(left)),
    excerpt: excerptOf(plainText(htmlToDoc(left))),
  };
  return [...chapters.slice(0, index), updated, next, ...chapters.slice(index + 1)];
}

function htmlFromSlice(doc: ChapterDoc, start: number, end: number): string {
  return docToHtml({ type: 'doc', content: doc.content.slice(start, end) });
}

export type ConfirmIssue = { code: 'IMPORT_CONFLICT_NUMBER' | 'VALIDATION_FAILED'; message: string };

export function validateConfirm(
  chapters: PreviewChapter[],
  existingNumbers: number[],
): ConfirmIssue | null {
  const existing = new Set(existingNumbers);
  const creating = new Map<number, number>();
  for (const chapter of chapters) {
    if (!chapter.selected || chapter.resolution === 'skip') continue;
    if (chapter.number == null || !Number.isInteger(chapter.number) || chapter.number < 1) {
      return { code: 'VALIDATION_FAILED', message: 'Mỗi chương được nhập cần một số nguyên từ 1 trở lên.' };
    }
    const title = validateTitle(chapter.title);
    if (title.error) return { code: 'VALIDATION_FAILED', message: title.error.message };
    if (chapter.resolution === 'overwrite') {
      if (!existing.has(chapter.number)) {
        return { code: 'VALIDATION_FAILED', message: `Không có chương ${chapter.number} để ghi đè.` };
      }
      continue;
    }
    if (existing.has(chapter.number)) {
      return {
        code: 'IMPORT_CONFLICT_NUMBER',
        message: `Chương ${chapter.number} đã có. Hãy ghi đè hoặc bỏ qua.`,
      };
    }
    creating.set(chapter.number, (creating.get(chapter.number) || 0) + 1);
  }
  for (const [number, count] of creating) {
    if (count > 1) {
      return {
        code: 'IMPORT_CONFLICT_NUMBER',
        message: `Số ${number} được chọn nhiều hơn một lần. Hãy sửa số hoặc bỏ bớt.`,
      };
    }
  }
  return null;
}

export function uploadRejection(input: { byteLength: number; filename: string }): { status: number; code: string; message: string } | null {
  const name = input.filename.toLowerCase();
  if (name.endsWith('.doc') && !name.endsWith('.docx')) {
    return { status: 415, code: 'UNSUPPORTED_MEDIA', message: 'Chỉ nhận file .docx. File .doc cũ chưa được hỗ trợ.' };
  }
  if (!name.endsWith('.docx')) {
    return { status: 415, code: 'UNSUPPORTED_MEDIA', message: 'Chỉ nhận file .docx.' };
  }
  if (input.byteLength > IMPORT_MAX_BYTES) {
    return { status: 413, code: 'PAYLOAD_TOO_LARGE', message: 'File nhập tối đa 20MB.' };
  }
  if (input.byteLength <= 0) {
    return { status: 400, code: 'VALIDATION_FAILED', message: 'File trống.' };
  }
  return null;
}

/**
 * BR-CHA-IMP-09: Xác nhận nhập Word đăng chương (published) khi đủ độ dài đăng;
 * không đổi visibility/trạng thái công khai của truyện.
 */
export function chapterStatusAfterImport(plainLength: number, publishMinChars: number): 'published' | 'draft' {
  return plainLength >= publishMinChars ? 'published' : 'draft';
}
