import { TITLE_MAX as STORY_TITLE_MAX } from './story.rules';
import { annotateExisting, chapterLimitError, matchChapterHeading, splitSourceBlocks, type ImportDraft, type SourceBlock } from './chapter-import.rules';
import { readDocx } from './docx-reader';

export type DocxDraft = ImportDraft & { suggestedTitle: string | null };

/** Dòng đầu là tên truyện khi nó là tiêu đề, in đậm, hoặc là dòng duy nhất trước chương đầu. */
function storyTitle(first: SourceBlock | undefined, draft: ImportDraft): string | null {
  if (!first || first.text.length > STORY_TITLE_MAX || matchChapterHeading(first.text, true)) return null;
  if (first.level) return first.text;
  const alone = draft.chapters.length > 0 && draft.preamble?.text === first.text;
  return (first.bold || alone) && !/[.:,;…]$/.test(first.text) ? first.text : null;
}

export async function draftFromDocx(buffer: Buffer, existingNumbers: number[]): Promise<DocxDraft> {
  const { blocks, dropped } = await readDocx(buffer);
  const draft = splitSourceBlocks(blocks);
  if (chapterLimitError(draft.chapters.length)) {
    const error = new Error('IMPORT_LIMIT_CHAPTERS');
    error.name = 'ImportLimitError';
    throw error;
  }
  const suggestedTitle = storyTitle(blocks[0], draft);
  // Phần trước chương 1 chỉ có đúng tên truyện thì không có gì để cảnh báo mất nội dung.
  const onlyTitle = draft.chapters.length > 0 && !!blocks[0]?.level && !!suggestedTitle && draft.preamble?.text === suggestedTitle;
  const warnings = draft.warnings.filter((warning) => !(onlyTitle && warning.code === 'PREAMBLE'));
  if (dropped.length) warnings.push({ code: 'DROPPED_FORMAT', message: dropped.join(' ') });
  return {
    ...annotateExisting({ ...draft, preamble: onlyTitle ? null : draft.preamble, dropped, warnings }, existingNumbers),
    suggestedTitle,
  };
}
