import { Injectable } from '@nestjs/common';
import { createHash } from 'crypto';
import { PrismaService } from '../prisma.service';
import { problem } from '../common/problem';
import { newId } from '../identity/crypto.util';
import { Policy, Principal } from '../identity/policy/policy';
import { IMPORT_MAX_CHAPTERS, applySingleChapter, validateConfirm, type PreviewChapter } from './chapter-import.rules';
import { DocxDraft, draftFromDocx } from './chapter-docx';
import { DocxReadError, readDocx } from './docx-reader';
import { UploadedDocx, checkedDocx } from './docx-upload';
import { defaultCover } from './default-cover';
import { ImportsService } from './imports.service';
import {
  PUBLISH_STATUSES,
  PublishStatus,
  applyEdits,
  chaptersFromText,
  nothingToPublish,
  prependPreamble,
  previewChapter,
  readEdits,
  readTextChapters,
} from './publishing.rules';
import { StoriesService } from './stories.service';
import { FileStore } from '../storage/file-store';

type SplitFile = DocxDraft & { wholeFile: boolean };
type Cover = { buffer: Buffer; size: number };
type Publication = {
  meta: Record<string, unknown>;
  cover?: Cover;
  status: PublishStatus;
  draft: Pick<DocxDraft, 'chapters' | 'warnings' | 'preamble' | 'dropped'>;
  source: { name: string; size: number };
  /** Truyện đã đăng cần thay nội dung. */
  replace?: string;
};

/** Luồng của chủ trang: một file Word vào, một truyện đã công khai ra. */
@Injectable()
export class PublishingService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly stories: StoriesService,
    private readonly imports: ImportsService,
    private readonly files: FileStore,
  ) {}

  private invalid(field: string, message: string): never {
    throw problem(400, 'VALIDATION_FAILED', 'Validation Failed', message, [{ field, code: 'INVALID', message }]);
  }

  private async split(file: UploadedDocx): Promise<SplitFile> {
    try {
      const draft = await draftFromDocx(file.buffer, []);
      if (draft.chapters.length) return { ...draft, wholeFile: false };
      const { blocks } = await readDocx(file.buffer);
      if (!blocks.length) throw new DocxReadError('File Word không có chữ nào để đăng.');
      return { ...draft, chapters: [applySingleChapter(blocks, 1, 'Chương 1')], preamble: null, wholeFile: true };
    } catch (error) {
      if (error instanceof DocxReadError) this.invalid('file', error.message);
      if (error instanceof Error && error.message === 'IMPORT_LIMIT_CHAPTERS') {
        throw problem(413, 'IMPORT_LIMIT_CHAPTERS', 'Payload Too Large', `Mỗi file tối đa ${IMPORT_MAX_CHAPTERS} chương. Hãy chia file rồi thêm phần sau vào truyện.`);
      }
      throw error;
    }
  }

  async preview(principal: Principal, file?: UploadedDocx) {
    Policy.assert(principal, 'story.create');
    const draft = await this.split(await checkedDocx(file));
    const preamble = draft.preamble?.text === draft.suggestedTitle ? null : draft.preamble;
    return {
      suggestedTitle: draft.suggestedTitle,
      wholeFile: draft.wholeFile,
      chapters: draft.chapters.map(previewChapter),
      warnings: draft.warnings,
      preamble: preamble && { wordCount: preamble.wordCount, excerpt: preamble.text.slice(0, 200) },
    };
  }

  async publish(
    principal: Principal,
    input: { file?: UploadedDocx; cover?: Cover; meta: Record<string, unknown> },
    idempotencyKey?: string,
  ) {
    Policy.assert(principal, 'story.create');
    const { meta, cover } = input;
    const file = await checkedDocx(input.file);
    const requestHash = createHash('sha256').update(JSON.stringify(meta)).update(file.buffer).digest('hex');
    return this.once(principal, idempotencyKey, requestHash, async () => {
      const status = this.readStatus(meta);
      const draft = await this.split(file);
      let chapters = applyEdits(draft.chapters, readEdits(meta.chapters));
      if (meta.includePreamble === true) chapters = prependPreamble(chapters, draft.preamble);
      return this.goLive(principal, { meta, cover, status, draft: { ...draft, chapters }, source: { name: file.originalname, size: file.size } });
    });
  }

  /** Đăng truyện vừa đổi ver. Có `meta.slug` thì thay nội dung truyện đó, không tạo truyện thứ hai. */
  async publishText(
    principal: Principal,
    input: { content: unknown; cover?: Cover; meta: Record<string, unknown> },
    idempotencyKey?: string,
  ) {
    Policy.assert(principal, 'story.create');
    const { meta, cover } = input;
    const content = readTextChapters(input.content);
    if (!content) this.invalid('content', 'Không nhận được nội dung chương. Hãy thử lại.');
    const text = JSON.stringify(content);
    const requestHash = createHash('sha256').update(JSON.stringify(meta)).update(text).digest('hex');
    return this.once(principal, idempotencyKey, requestHash, async () => {
      const status = this.readStatus(meta);
      const { chapters, joined, renumbered } = chaptersFromText(content);
      if (chapters.length > IMPORT_MAX_CHAPTERS) this.invalid('content', `Mỗi truyện tối đa ${IMPORT_MAX_CHAPTERS} chương một lần đăng.`);
      const result = await this.goLive(principal, {
        meta,
        cover,
        status,
        draft: { chapters, warnings: [], preamble: null, dropped: [] },
        source: { name: 'Đổi ver', size: Buffer.byteLength(text) },
        replace: typeof meta.slug === 'string' && meta.slug ? meta.slug : undefined,
      });
      return { ...result, joined, renumbered };
    });
  }

  private readStatus(meta: Record<string, unknown>): PublishStatus {
    const status = (meta.status ?? 'ongoing') as PublishStatus;
    if (!PUBLISH_STATUSES.includes(status)) this.invalid('status', 'Tình trạng truyện không hợp lệ.');
    return status;
  }

  /** Gửi lại cùng một mã và cùng nội dung thì trả kết quả cũ, không đăng lần hai. */
  private async once<T>(principal: Principal, key: string | undefined, requestHash: string, work: () => Promise<T>): Promise<T> {
    if (!key) return work();
    const done = await this.prisma.idempotencyRecord.findUnique({ where: { userId_key: { userId: principal.id, key } } });
    if (done) {
      if (done.requestHash === requestHash) return JSON.parse(done.responseJson);
      throw problem(409, 'CONFLICT_IDEMPOTENCY', 'Idempotency Conflict', 'Lần đăng này đã hoàn tất với nội dung khác. Hãy tải lại trang.');
    }
    const result = await work();
    await this.prisma.idempotencyRecord.create({
      data: { id: newId(), userId: principal.id, key, requestHash, statusCode: 201, responseJson: JSON.stringify(result) },
    });
    return result;
  }

  private async goLive(principal: Principal, input: Publication) {
    const { meta, cover, status, draft, source, replace } = input;
    const empty = nothingToPublish(draft.chapters);
    if (empty) this.invalid('chapters', empty);
    const issue = validateConfirm(draft.chapters, []);
    if (issue) this.invalid('chapters', issue.message);

    const info = { title: meta.title, summary: meta.summary, primaryGenreId: meta.primaryGenreId };
    const story = replace ? await this.liveStory(principal, replace) : await this.stories.create(principal, { ...info, language: 'vi' });
    try {
      if (cover?.buffer?.length) await this.stories.saveCover(principal, story.slug, cover);
      else if (!replace) await this.stories.saveCover(principal, story.slug, await this.textCover(story.title));
      const chapters = replace ? await this.overwriting(story.id, draft.chapters) : draft.chapters;
      const imported = await this.imports.importDraft(principal, story.id, source, { ...draft, chapters });
      const current = await this.stories.getBySlug(story.slug, principal);
      const live = await this.stories.update(
        principal,
        story.slug,
        { ...(replace ? info : {}), status, visibility: 'public', confirmCompleted: true },
        current.version,
      );
      return { slug: live.slug, title: live.title, published: imported.published, leftAsDraft: imported.leftAsDraft };
    } catch (error) {
      if (!replace) await this.discard(story.id);
      throw error;
    }
  }

  private async liveStory(principal: Principal, slug: string) {
    const story = await this.stories.getBySlug(slug, principal);
    if (story.deletedAt) throw problem(404, 'NOT_FOUND', 'Not Found', 'Không tìm thấy truyện.');
    return story;
  }

  private async overwriting(storyId: string, chapters: PreviewChapter[]): Promise<PreviewChapter[]> {
    const rows = await this.prisma.chapter.findMany({ where: { storyId, deletedAt: null }, select: { number: true } });
    const existing = new Set(rows.map((row) => row.number));
    return chapters.map((chapter) => (existing.has(chapter.number!) ? { ...chapter, resolution: 'overwrite' } : chapter));
  }

  private async textCover(title: string) {
    const buffer = await defaultCover(title);
    return { buffer, size: buffer.length };
  }

  /** Đăng hỏng giữa chừng thì gỡ truyện vừa tạo trong chính lần gọi này, để đăng lại không bị trùng. */
  private async discard(storyId: string) {
    await this.prisma.story.delete({ where: { id: storyId } }).catch((error) => console.error('[publishing:discard]', storyId, error));
    await this.files.remove(`covers/${storyId}/`).catch(() => undefined);
  }
}
