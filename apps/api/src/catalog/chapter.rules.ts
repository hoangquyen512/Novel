import { RESTORE_DAYS } from './story.rules';

export const TITLE_MIN = 1;
export const TITLE_MAX = 150;
export const PUBLISH_MIN_CHARS = 50;
export const AUTOSAVE_DEBOUNCE_MS = 3000;
export { RESTORE_DAYS };

export const CHAPTER_STATUSES = ['draft', 'published', 'hidden'] as const;
export type ChapterStatus = (typeof CHAPTER_STATUSES)[number];

const STATUS_EDGES: Record<ChapterStatus, ChapterStatus[]> = {
  draft: ['published'],
  published: ['hidden'],
  hidden: ['published'],
};

export type Mark = 'bold' | 'italic';
export type TextNode = { type: 'text'; text: string; marks?: Mark[] };
export type ParagraphNode = { type: 'paragraph'; id?: string; content: TextNode[] };
export type SceneBreakNode = { type: 'sceneBreak'; id?: string };
export type ImageNode = { type: 'image'; id?: string; src: string; alt: string };

const BLOCK_ID = /^[0-9A-HJKMNP-TV-Z]{26}$/i;

export function isBlockId(value: unknown): value is string {
  return typeof value === 'string' && BLOCK_ID.test(value);
}
export type ChapterBlock = ParagraphNode | SceneBreakNode | ImageNode;
export type ChapterDoc = { type: 'doc'; content: ChapterBlock[] };

export type FieldError = { field: string; code: string; message: string };

const IMAGE_SRC = /^\/api\/v1\/uploads\/chapters\/[A-Za-z0-9_-]+\/[A-Za-z0-9._-]+$/;

export function emptyDoc(): ChapterDoc {
  return { type: 'doc', content: [] };
}

export function validateTitle(value: unknown): { value: string; error?: FieldError } {
  if (typeof value !== 'string') {
    return { value: '', error: { field: 'title', code: 'REQUIRED', message: 'Tiêu đề chương là bắt buộc.' } };
  }
  const title = value.replace(/\s+/g, ' ').trim();
  if (title.length < TITLE_MIN) {
    return { value: title, error: { field: 'title', code: 'REQUIRED', message: 'Tiêu đề chương là bắt buộc.' } };
  }
  if (title.length > TITLE_MAX) {
    return {
      value: title,
      error: { field: 'title', code: 'TOO_LONG', message: 'Tiêu đề chương tối đa 150 ký tự.' },
    };
  }
  return { value: title };
}

export function plainText(doc: ChapterDoc): string {
  return doc.content
    .map((block) => {
      if (block.type !== 'paragraph') return '';
      return block.content.map((node) => node.text).join('');
    })
    .filter((part) => part.length > 0)
    .join('\n');
}

export function wordCount(doc: ChapterDoc): number {
  const text = plainText(doc).trim();
  if (!text) return 0;
  return text.split(/\s+/).filter(Boolean).length;
}

export function publishLengthOk(doc: ChapterDoc): boolean {
  return plainText(doc).trim().length >= PUBLISH_MIN_CHARS;
}

export function canTransition(from: ChapterStatus, to: ChapterStatus): boolean {
  return STATUS_EDGES[from].includes(to);
}

export function isWithinChapterRestoreWindow(deletedAt: Date, now = new Date()): boolean {
  const ms = RESTORE_DAYS * 24 * 60 * 60 * 1000;
  return now.getTime() - deletedAt.getTime() <= ms;
}

export function visibleToReader(status: string, deletedAt: Date | null): boolean {
  return status === 'published' && !deletedAt;
}

function escapeText(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function blockAttr(id: string | undefined): string {
  return isBlockId(id) ? ` data-block-id="${id}"` : '';
}

function attrBlockId(attrs: string): string | undefined {
  const match = attrs.match(/\bdata-block-id\s*=\s*(['"])([0-9A-HJKMNP-TV-Z]{26})\1/i);
  return match ? match[2] : undefined;
}

export function docToHtml(doc: ChapterDoc): string {
  return doc.content
    .map((block) => {
      if (block.type === 'sceneBreak') return `<hr${blockAttr(block.id)}>`;
      if (block.type === 'image') {
        if (!IMAGE_SRC.test(block.src) || block.src.includes('..')) return '';
        const alt = escapeText(block.alt || '');
        return `<img${blockAttr(block.id)} src="${escapeText(block.src)}" alt="${alt}">`;
      }
      const inner = block.content
        .map((node) => {
          let text = escapeText(node.text);
          const marks = node.marks || [];
          if (marks.includes('bold')) text = `<strong>${text}</strong>`;
          if (marks.includes('italic')) text = `<em>${text}</em>`;
          return text;
        })
        .join('');
      return `<p${blockAttr(block.id)}>${inner}</p>`;
    })
    .join('');
}

function stripDangerous(html: string): string {
  return html
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, '')
    .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, '')
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/\son\w+\s*=\s*(['"])[\s\S]*?\1/gi, '')
    .replace(/\son\w+\s*=\s*[^\s>]+/gi, '')
    .replace(/javascript\s*:/gi, '');
}

function marksOf(stack: Mark[]): Mark[] | undefined {
  const unique = [...new Set(stack)];
  return unique.length ? unique : undefined;
}

export function htmlToDoc(html: string): ChapterDoc {
  const source = stripDangerous(String(html || ''));
  const content: ChapterBlock[] = [];
  const token = /<(\/?)([a-zA-Z0-9]+)\b([^>]*)>|([^<]+)/g;
  let paragraph: TextNode[] | null = null;
  let paragraphId: string | undefined;
  const markStack: Mark[] = [];

  const flush = () => {
    if (!paragraph) return;
    const hasText = paragraph.some((node) => node.text.length > 0);
    if (hasText) content.push({ type: 'paragraph', id: paragraphId, content: paragraph });
    paragraph = null;
    paragraphId = undefined;
  };

  const ensureParagraph = () => {
    if (!paragraph) paragraph = [];
  };

  for (const match of source.matchAll(token)) {
    const closing = match[1] === '/';
    const tag = (match[2] || '').toLowerCase();
    const attrs = match[3] || '';
    const text = match[4];
    if (text != null) {
      const decoded = text
        .replace(/&nbsp;/g, ' ')
        .replace(/&amp;/g, '&')
        .replace(/&lt;/g, '<')
        .replace(/&gt;/g, '>')
        .replace(/&quot;/g, '"');
      if (!decoded) continue;
      ensureParagraph();
      paragraph!.push({ type: 'text', text: decoded, marks: marksOf(markStack) });
      continue;
    }
    if (tag === 'p' || tag === 'div') {
      if (closing) flush();
      else {
        flush();
        paragraph = [];
        paragraphId = attrBlockId(attrs);
      }
      continue;
    }
    if (tag === 'br') {
      ensureParagraph();
      paragraph!.push({ type: 'text', text: '\n', marks: marksOf(markStack) });
      continue;
    }
    if (tag === 'hr') {
      flush();
      content.push({ type: 'sceneBreak', id: attrBlockId(attrs) });
      continue;
    }
    if (tag === 'strong' || tag === 'b') {
      if (closing) {
        const index = markStack.lastIndexOf('bold');
        if (index >= 0) markStack.splice(index, 1);
      } else markStack.push('bold');
      continue;
    }
    if (tag === 'em' || tag === 'i') {
      if (closing) {
        const index = markStack.lastIndexOf('italic');
        if (index >= 0) markStack.splice(index, 1);
      } else markStack.push('italic');
      continue;
    }
    if (tag === 'img' && !closing) {
      const srcMatch = attrs.match(/\bsrc\s*=\s*(['"])(.*?)\1/i) || attrs.match(/\bsrc\s*=\s*([^\s>]+)/i);
      const altMatch = attrs.match(/\balt\s*=\s*(['"])(.*?)\1/i);
      const src = srcMatch ? srcMatch[2] || srcMatch[1] : '';
      if (src && IMAGE_SRC.test(src) && !src.includes('..')) {
        flush();
        content.push({ type: 'image', id: attrBlockId(attrs), src, alt: altMatch?.[2] || '' });
      }
    }
  }
  flush();
  return { type: 'doc', content };
}

export function sanitizeHtml(html: string): string {
  return docToHtml(htmlToDoc(html));
}

export function parseContentJson(value: unknown): ChapterDoc | FieldError {
  let raw = value;
  if (typeof raw === 'string') {
    try {
      raw = JSON.parse(raw);
    } catch {
      return { field: 'contentJson', code: 'INVALID', message: 'Nội dung chương không đúng định dạng.' };
    }
  }
  if (!raw || typeof raw !== 'object' || (raw as { type?: string }).type !== 'doc' || !Array.isArray((raw as { content?: unknown }).content)) {
    return { field: 'contentJson', code: 'INVALID', message: 'Nội dung chương không đúng định dạng.' };
  }
  const content: ChapterBlock[] = [];
  for (const block of (raw as { content: unknown[] }).content) {
    if (!block || typeof block !== 'object') continue;
    const kind = (block as { type?: string }).type;
    const id = isBlockId((block as { id?: string }).id) ? (block as { id: string }).id : undefined;
    if (kind === 'sceneBreak' || kind === 'horizontalRule') {
      content.push({ type: 'sceneBreak', id });
      continue;
    }
    if (kind === 'image') {
      const src = String((block as { src?: string }).src || '');
      const alt = String((block as { alt?: string }).alt || '');
      if (IMAGE_SRC.test(src) && !src.includes('..')) content.push({ type: 'image', id, src, alt });
      continue;
    }
    if (kind !== 'paragraph') continue;
    const nodes: TextNode[] = [];
    const children = (block as { content?: unknown[] }).content || [];
    for (const child of children) {
      if (!child || typeof child !== 'object' || (child as { type?: string }).type !== 'text') continue;
      const text = String((child as { text?: string }).text || '');
      if (!text) continue;
      const marks = Array.isArray((child as { marks?: unknown }).marks)
        ? ((child as { marks: { type?: string }[] }).marks
            .map((mark) => (typeof mark === 'string' ? mark : mark?.type))
            .filter((mark): mark is Mark => mark === 'bold' || mark === 'italic'))
        : [];
      nodes.push({ type: 'text', text, marks: marks.length ? marks : undefined });
    }
    if (nodes.length) content.push({ type: 'paragraph', id, content: nodes });
  }
  return { type: 'doc', content };
}

export function reorderPlan(
  existing: { id: string; number: number }[],
  request: { id: string; displayOrder: number; volumeId?: string | null }[],
): { id: string; displayOrder: number; volumeId: string | null }[] {
  const ids = new Set(existing.map((item) => item.id));
  return request.map((item) => {
    if (!ids.has(item.id) || !Number.isInteger(item.displayOrder)) {
      throw new Error('INVALID_ORDER');
    }
    return { id: item.id, displayOrder: item.displayOrder, volumeId: item.volumeId ?? null };
  });
}

export function numbersUnchanged(
  before: { id: string; number: number }[],
  after: { id: string; number: number }[],
): boolean {
  const map = new Map(before.map((item) => [item.id, item.number]));
  return after.every((item) => map.get(item.id) === item.number);
}
