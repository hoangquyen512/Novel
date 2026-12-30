import { PUBLISH_MIN_CHARS, htmlToDoc, publishLengthOk, sanitizeHtml, wordCount } from './chapter.rules';
import type { Preamble, PreviewChapter } from './chapter-import.rules';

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
