'use client';

import { useEffect } from 'react';
import { useEditor, EditorContent } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import Image from '@tiptap/extension-image';
import Paragraph from '@tiptap/extension-paragraph';
import HorizontalRule from '@tiptap/extension-horizontal-rule';
import Placeholder from '@tiptap/extension-placeholder';
import { EditorCanvas, EditorToolbar } from '@ds/components/editor/Editor';
import { ChapterDoc, fromEditorJson, toEditorJson } from './doc';

const blockIdAttr = {
  blockId: {
    default: null as string | null,
    parseHTML: (element: HTMLElement) => element.getAttribute('data-block-id'),
    renderHTML: (attributes: { blockId?: string | null }) => (attributes.blockId ? { 'data-block-id': attributes.blockId } : {}),
  },
};

const ParagraphWithId = Paragraph.extend({
  addAttributes() {
    return { ...this.parent?.(), ...blockIdAttr };
  },
});

const RuleWithId = HorizontalRule.extend({
  addAttributes() {
    return { ...this.parent?.(), ...blockIdAttr };
  },
});

const ImageWithId = Image.extend({
  addAttributes() {
    return { ...this.parent?.(), ...blockIdAttr };
  },
});

export function ChapterEditor({
  doc,
  revision,
  inset,
  onChange,
  onImage,
}: {
  doc: ChapterDoc;
  revision: number;
  inset: number;
  onChange: (doc: ChapterDoc) => void;
  onImage: (file: File) => Promise<string | null>;
}) {
  const editor = useEditor({
    immediatelyRender: false,
    extensions: [
      StarterKit.configure({
        heading: false,
        bulletList: false,
        orderedList: false,
        codeBlock: false,
        paragraph: false,
        horizontalRule: false,
      }),
      ParagraphWithId,
      RuleWithId,
      ImageWithId.configure({ inline: false }),
      Placeholder.configure({ placeholder: 'Viết chương ở đây…' }),
    ],
    content: toEditorJson(doc),
    onUpdate: ({ editor: current }) => onChange(fromEditorJson(current.getJSON())),
  });

  useEffect(() => {
    if (!editor) return;
    editor.commands.setContent(toEditorJson(doc), { emitUpdate: false });
  }, [editor, revision]);

  async function pickImage() {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'image/png,image/jpeg,image/webp,image/gif';
    input.onchange = async () => {
      const file = input.files?.[0];
      if (!file || !editor) return;
      const url = await onImage(file);
      if (url) editor.chain().focus().setImage({ src: url, alt: '' }).run();
    };
    input.click();
  }

  return (
    <div>
      <EditorToolbar>
        <button type="button" className="btn" aria-pressed={editor?.isActive('bold') || false} onClick={() => editor?.chain().focus().toggleBold().run()}>
          Đậm
        </button>
        <button type="button" className="btn" aria-pressed={editor?.isActive('italic') || false} onClick={() => editor?.chain().focus().toggleItalic().run()}>
          Nghiêng
        </button>
        <button type="button" className="btn" onClick={() => editor?.chain().focus().setHorizontalRule().run()}>
          Ngắt cảnh
        </button>
        <button type="button" className="btn" onClick={() => void pickImage()}>
          Ảnh
        </button>
      </EditorToolbar>
      <EditorCanvas inset={inset}>
        <EditorContent editor={editor} />
      </EditorCanvas>
    </div>
  );
}
