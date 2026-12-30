export type Mark = 'bold' | 'italic';
export type TextNode = { type: 'text'; text: string; marks?: Mark[] };
export type ChapterBlock =
  | { type: 'paragraph'; id?: string; content: TextNode[] }
  | { type: 'sceneBreak'; id?: string }
  | { type: 'image'; id?: string; src: string; alt: string };

const BLOCK_ID = /^[0-9A-HJKMNP-TV-Z]{26}$/i;

function blockId(value: unknown): string | undefined {
  return typeof value === 'string' && BLOCK_ID.test(value) ? value : undefined;
}
export type ChapterDoc = { type: 'doc'; content: ChapterBlock[] };

export function emptyDoc(): ChapterDoc {
  return { type: 'doc', content: [{ type: 'paragraph', content: [] }] };
}

export function plainText(doc: ChapterDoc): string {
  return doc.content
    .map((block) => (block.type === 'paragraph' ? block.content.map((node) => node.text).join('') : ''))
    .filter(Boolean)
    .join('\n');
}

export function wordCount(doc: ChapterDoc): number {
  const text = plainText(doc).trim();
  if (!text) return 0;
  return text.split(/\s+/).filter(Boolean).length;
}

export function toEditorJson(doc: ChapterDoc) {
  const content = doc.content.length
    ? doc.content.map((block) => {
        if (block.type === 'sceneBreak') return { type: 'horizontalRule', attrs: { blockId: block.id || null } };
        if (block.type === 'image') return { type: 'image', attrs: { src: block.src, alt: block.alt, blockId: block.id || null } };
        return {
          type: 'paragraph',
          attrs: { blockId: block.id || null },
          content: block.content
            .filter((node) => node.text.length > 0)
            .map((node) => ({
              type: 'text',
              text: node.text,
              marks: (node.marks || []).map((mark) => ({ type: mark })),
            })),
        };
      })
    : [{ type: 'paragraph' }];
  return { type: 'doc', content };
}

export function fromEditorJson(raw: unknown): ChapterDoc {
  const content: ChapterBlock[] = [];
  const blocks = (raw as { content?: unknown[] })?.content || [];
  for (const block of blocks) {
    const kind = (block as { type?: string }).type;
    const id = blockId((block as { attrs?: { blockId?: string } }).attrs?.blockId);
    if (kind === 'horizontalRule') {
      content.push({ type: 'sceneBreak', id });
      continue;
    }
    if (kind === 'image') {
      const attrs = (block as { attrs?: { src?: string; alt?: string } }).attrs || {};
      if (attrs.src) content.push({ type: 'image', id, src: attrs.src, alt: attrs.alt || '' });
      continue;
    }
    if (kind !== 'paragraph') continue;
    const nodes: TextNode[] = [];
    for (const child of (block as { content?: { type?: string; text?: string; marks?: { type?: string }[] }[] }).content || []) {
      if (child.type !== 'text' || !child.text) continue;
      const marks = (child.marks || []).map((mark) => mark.type).filter((mark): mark is Mark => mark === 'bold' || mark === 'italic');
      nodes.push({ type: 'text', text: child.text, marks: marks.length ? marks : undefined });
    }
    content.push({ type: 'paragraph', id, content: nodes });
  }
  return { type: 'doc', content };
}
