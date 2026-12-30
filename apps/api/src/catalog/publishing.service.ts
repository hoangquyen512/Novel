import { Injectable } from '@nestjs/common';
import { createHash } from 'crypto';
import * as fs from 'fs';
import * as path from 'path';
import { PrismaService } from '../prisma.service';
import { problem } from '../common/problem';
import { newId } from '../identity/crypto.util';
import { Policy, Principal } from '../identity/policy/policy';
import { IMPORT_MAX_CHAPTERS, applySingleChapter, validateConfirm } from './chapter-import.rules';
import { DocxDraft, draftFromDocx } from './chapter-docx';
import { DocxReadError, readDocx } from './docx-reader';
import { UploadedDocx, checkedDocx } from './docx-upload';
import { defaultCover } from './default-cover';
import { ImportsService } from './imports.service';
import {
  PUBLISH_STATUSES,
  PublishStatus,
  applyEdits,
  nothingToPublish,
  prependPreamble,
  previewChapter,
  readEdits,
} from './publishing.rules';
import { StoriesService } from './stories.service';

type SplitFile = DocxDraft & { wholeFile: boolean };

/** Luồng của chủ trang: một file Word vào, một truyện đã công khai ra. */
@Injectable()
export class PublishingService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly stories: StoriesService,
    private readonly imports: ImportsService,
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
    input: { file?: UploadedDocx; cover?: { buffer: Buffer; size: number }; meta: Record<string, unknown> },
    idempotencyKey?: string,
  ) {
    Policy.assert(principal, 'story.create');
    const { meta, cover } = input;
    const file = await checkedDocx(input.file);

    const requestHash = createHash('sha256').update(JSON.stringify(meta)).update(file.buffer).digest('hex');
    if (idempotencyKey) {
      const done = await this.prisma.idempotencyRecord.findUnique({
        where: { userId_key: { userId: principal.id, key: idempotencyKey } },
      });
      if (done) {
        if (done.requestHash === requestHash) return JSON.parse(done.responseJson);
        throw problem(409, 'CONFLICT_IDEMPOTENCY', 'Idempotency Conflict', 'Lần đăng này đã hoàn tất với nội dung khác. Hãy tải lại trang.');
      }
    }

    const status = (meta.status ?? 'ongoing') as PublishStatus;
    if (!PUBLISH_STATUSES.includes(status)) this.invalid('status', 'Tình trạng truyện không hợp lệ.');

    const draft = await this.split(file);
    let chapters = applyEdits(draft.chapters, readEdits(meta.chapters));
    if (meta.includePreamble === true) chapters = prependPreamble(chapters, draft.preamble);
    const empty = nothingToPublish(chapters);
    if (empty) this.invalid('chapters', empty);
    const issue = validateConfirm(chapters, []);
    if (issue) this.invalid('chapters', issue.message);

    const story = await this.stories.create(principal, {
      title: meta.title,
      summary: meta.summary,
      primaryGenreId: meta.primaryGenreId,
      language: 'vi',
    });
    try {
      const image = cover?.buffer?.length ? cover : await this.textCover(story.title);
      await this.stories.saveCover(principal, story.slug, image);
      const imported = await this.imports.importDraft(principal, story.id, { name: file.originalname, size: file.size }, { ...draft, chapters });
      const current = await this.stories.getBySlug(story.slug, principal);
      const live = await this.stories.update(
        principal,
        story.slug,
        { status, visibility: 'public', confirmCompleted: true },
        current.version,
      );
      const result = { slug: live.slug, title: live.title, published: imported.published, leftAsDraft: imported.leftAsDraft };
      if (idempotencyKey) {
        await this.prisma.idempotencyRecord.create({
          data: { id: newId(), userId: principal.id, key: idempotencyKey, requestHash, statusCode: 201, responseJson: JSON.stringify(result) },
        });
      }
      return result;
    } catch (error) {
      await this.discard(story.id);
      throw error;
    }
  }

  private async textCover(title: string) {
    const buffer = await defaultCover(title);
    return { buffer, size: buffer.length };
  }

  /** Đăng hỏng giữa chừng thì gỡ truyện vừa tạo trong chính lần gọi này, để đăng lại không bị trùng. */
  private async discard(storyId: string) {
    await this.prisma.story.delete({ where: { id: storyId } }).catch((error) => console.error('[publishing:discard]', storyId, error));
    const covers = path.join(path.resolve(process.env.UPLOAD_DIR || './uploads'), 'covers', storyId);
    await fs.promises.rm(covers, { recursive: true, force: true }).catch(() => undefined);
  }
}
