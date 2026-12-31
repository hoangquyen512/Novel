import { PUBLISH_MIN_CHARS, TITLE_MAX, htmlToDoc, publishLengthOk, sanitizeHtml, wordCount } from './chapter.rules';
import { applySingleChapter, matchChapterHeading, type Preamble, type PreviewChapter } from './chapter-import.rules';

export const PUBLISH_STATUSES = ['ongoing', 'completed'] as const;
export type PublishStatus = (typeof PUBLISH_STATUSES)[number];

/** Những gì người đăng được sửa ở bước xem trước. Nội dung chương luôn lấy từ file, không nhận từ trình duyệt. */
export type ChapterEdit = { key: string; number: number | null; title: string; selected: boolean };

export function readEdits(raw: unknown): ChapterEdit[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((item): item is Record<string, unknown> => !!item && typeof item === 'object')
    .map((item) => ({
      key: String(item.key ?? ''),
      number: typeof item.number === 'number' && Number.isInteger(item.number) ? item.number : null,
      title: typeof item.title === 'string' ? item.title.replace(/\s+/g, ' ').trim() : '',
      selected: item.selected !== false,
    }));
}

export function applyEdits(chapters: PreviewChapter[], edits: ChapterEdit[]): PreviewChapter[] {
  const byKey = new Map(edits.map((edit) => [edit.key, edit]));
  return chapters.map((chapter) => {
    const edit = byKey.get(chapter.key);
    return edit ? { ...chapter, number: edit.number, title: edit.title, selected: edit.selected } : chapter;
  });
}

/** Gộp phần mở đầu (văn án, lời tựa) vào đầu chương được đăng đầu tiên. */
export function prependPreamble(chapters: PreviewChapter[], preamble: Preamble): PreviewChapter[] {
  const target = chapters.findIndex((chapter) => chapter.selected);
  if (!preamble || target < 0) return chapters;
  return chapters.map((chapter, index) => {
    if (index !== target) return chapter;
    const html = sanitizeHtml(`${preamble.html}${chapter.html}`);
    return { ...chapter, html, wordCount: wordCount(htmlToDoc(html)) };
  });
}

export function isTooShort(chapter: PreviewChapter): boolean {
  return !publishLengthOk(htmlToDoc(chapter.html));
}

export function nothingToPublish(chapters: PreviewChapter[]): string | null {
  const selected = chapters.filter((chapter) => chapter.selected);
  if (!selected.length) return 'Chưa chọn chương nào để đăng.';
  if (selected.every(isTooShort)) return `Chưa có chương nào đủ ${PUBLISH_MIN_CHARS} ký tự để đăng.`;
  return null;
}

/** Bản xem trước gửi về trình duyệt: không kèm toàn văn, vì cả bộ truyện có thể nặng vài MB. */
export function previewChapter(chapter: PreviewChapter) {
  return {
    key: chapter.key,
    number: chapter.number,
    title: chapter.title,
    wordCount: chapter.wordCount,
    excerpt: chapter.excerpt,
    tooShort: isTooShort(chapter),
  };
}

/** Chương đã đổi ver ở trang công cụ: chữ do trình duyệt gửi lên, không có file Word. */
export type TextChapter = { title: string; html: string };

export function readTextChapters(raw: unknown): TextChapter[] | null {
  if (!Array.isArray(raw)) return null;
  const chapters = raw.map((item) => ({
    title: typeof item?.title === 'string' ? item.title.normalize('NFC').replace(/\s+/g, ' ').trim() : '',
    html: typeof item?.html === 'string' ? item.html : '',
  }));
  return chapters.length ? chapters : null;
}

/** Quá số này mà không có số riêng thì không gộp nữa, đánh số lại cả truyện. */
const MAX_LOOSE = 3;

/** Tên chương lấy từ web viết nhiều kiểu: "Chương 5: Gặp lại", "Chapter 5", "5. Gặp lại", "5". */
function headingOf(title: string): { number: number; name: string } | null {
  const match = matchChapterHeading(title.replace(/^(?:chuong|chapter|chap)\.?(?=[\s\d])\s*/i, 'Chương '), true);
  if (match) return { number: match.number, name: match.titleName };
  const digits = /^#?(\d{1,4})(?:\s*[.:：\-–—)]\s*(\D.*))?$/.exec(title);
  return digits && Number(digits[1]) > 0 ? { number: Number(digits[1]), name: digits[2] || '' } : null;
}

export type NumberedChapter = { number: number; title: string; parts: number[] };

/**
 * Giữ số chương ghi trong tên. Phần không có số (văn án, thông báo) và phần chia đôi "5 (1)", "5 (2)"
 * được gộp vào chương bên cạnh để các số sau không bị lệch. Số bị đảo thì đánh lại từ 1.
 */
export function numberChapters(titles: string[]): { chapters: NumberedChapter[]; renumbered: boolean } {
  const inOrder = () => ({
    chapters: titles.map((title, index) => ({ number: index + 1, title: title || `Chương ${index + 1}`, parts: [index] })),
    renumbered: true,
  });
  const chapters: NumberedChapter[] = [];
  let loose: number[] = [];
  const last = () => chapters[chapters.length - 1]?.number ?? 0;
  const giveOwnNumbers = () => {
    for (const index of loose) chapters.push({ number: last() + 1, title: titles[index] || `Chương ${last() + 1}`, parts: [index] });
    loose = [];
  };

  for (let index = 0; index < titles.length; index += 1) {
    const heading = headingOf(titles[index]);
    if (!heading) {
      loose.push(index);
      continue;
    }
    if (heading.number < last()) return inOrder();
    if (last() + loose.length < heading.number) giveOwnNumbers();
    else if (loose.length > MAX_LOOSE) return inOrder();
    if (heading.number === last()) {
      chapters[chapters.length - 1].parts.push(...loose, index);
    } else {
      if (chapters.length) chapters[chapters.length - 1].parts.push(...loose);
      const before = chapters.length ? [] : loose;
      chapters.push({ number: heading.number, title: heading.name || `Chương ${heading.number}`, parts: [...before, index] });
    }
    loose = [];
  }
  giveOwnNumbers();
  return { chapters, renumbered: false };
}

const escapeHtml = (text: string) => text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

export function chaptersFromText(input: TextChapter[]): { chapters: PreviewChapter[]; joined: string[]; renumbered: boolean } {
  const { chapters, renumbered } = numberChapters(input.map((chapter) => chapter.title));
  const joined: string[] = [];
  return {
    chapters: chapters.map(({ number, title, parts }, index) => {
      const own = parts.find((part) => headingOf(input[part].title)) ?? parts[0];
      const html = parts
        .map((part) => {
          if (part === own) return input[part].html;
          joined.push(input[part].title);
          return `<p>${escapeHtml(input[part].title)}</p>${input[part].html}`;
        })
        .join('');
      return { ...applySingleChapter([{ text: '', html }], number, title.slice(0, TITLE_MAX)), key: `c${index + 1}` };
    }),
    joined,
    renumbered,
  };
}
