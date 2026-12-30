import { Injectable } from '@nestjs/common';
import * as path from 'path';
import { PrismaService } from '../prisma.service';
import { problem, ProblemDetailsException } from '../common/problem';
import { Principal, Policy } from '../identity/policy/policy';
import { newId } from '../identity/crypto.util';
import { docToHtml, htmlToDoc, publishLengthOk, wordCount } from './chapter.rules';
import { withBlockIds, writeBlockProjection } from './block.rules';
import {
  IMPORT_MAX_CHAPTERS,
  PreviewChapter,
  applySingleChapter,
  chapterLimitError,
  mergePreviewChapters,
  refreshWarnings,
  splitPreviewChapter,
  validateConfirm,
} from './chapter-import.rules';
import { DocxDraft, draftFromDocx } from './chapter-docx';
import { checkedDocx } from './docx-upload';
import { DocxReadError, readDocx } from './docx-reader';
import { ChaptersService } from './chapters.service';
import { FileStore } from '../storage/file-store';

type JobRow = {
  id: string;
  storyId: string;
  uploadedById: string;
  fileName: string;
  fileSize: number;
  filePath: string | null;
  status: string;
  progress: number;
  detectedJson: string;
  warningsJson: string;
  preambleJson: string;
  droppedJson: string;
  fallback: string;
  errorCode: string | null;
  errorDetail: string | null;
  resultJson: string | null;
  createdAt: Date;
  updatedAt: Date;
};

@Injectable()
export class ImportsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly chapters: ChaptersService,
    private readonly files: FileStore,
  ) {}

  /** Lần nhập cũ lưu cả đường dẫn trên ổ đĩa (uploads\\imports\\...); kho file chỉ cần phần từ "imports/". */
  private async readUpload(filePath: string): Promise<Buffer | null> {
    const slashed = filePath.replace(/\\/g, '/');
    return this.files.read(slashed.slice(Math.max(0, slashed.lastIndexOf('imports/'))));
  }

  private fail(detail: string, errors?: { field: string; code: string; message: string }[]): never {
    throw problem(400, 'VALIDATION_FAILED', 'Validation Failed', detail, errors);
  }

  private toJob(row: JobRow, storySlug?: string) {
    return {
      id: row.id,
      storyId: row.storyId,
      storySlug: storySlug || null,
      fileName: row.fileName,
      fileSize: row.fileSize,
      status: row.status,
      progress: row.progress,
      chapters: JSON.parse(row.detectedJson) as PreviewChapter[],
      warnings: JSON.parse(row.warningsJson),
      preamble: JSON.parse(row.preambleJson),
      dropped: JSON.parse(row.droppedJson),
      fallback: row.fallback,
      errorCode: row.errorCode,
      errorDetail: row.errorDetail,
      result: row.resultJson ? JSON.parse(row.resultJson) : null,
      createdAt: row.createdAt,
      updatedAt: row.updatedAt,
    };
  }

  private async writableStory(principal: Principal, slug: string) {
    const story = await this.prisma.story.findUnique({ where: { slug } });
    if (!story || story.deletedAt) throw problem(404, 'NOT_FOUND', 'Not Found', 'Không tìm thấy truyện.');
    Policy.assert(principal, 'chapter.draft.write', { type: 'story', id: story.id, ownerId: story.ownerId });
    return story;
  }

  private async ownedJob(principal: Principal, id: string) {
    const row = (await this.prisma.importJob.findUnique({ where: { id } })) as JobRow | null;
    if (!row) throw problem(404, 'NOT_FOUND', 'Not Found', 'Không tìm thấy lần nhập.');
    const story = await this.prisma.story.findUnique({ where: { id: row.storyId } });
    if (!story) throw problem(404, 'NOT_FOUND', 'Not Found', 'Không tìm thấy lần nhập.');
    Policy.assert(principal, 'chapter.draft.write', { type: 'story', id: story.id, ownerId: story.ownerId });
    return { row, story };
  }

  async enqueue(
    principal: Principal,
    slug: string,
    upload?: { buffer: Buffer; originalname: string; size: number },
  ) {
    const story = await this.writableStory(principal, slug);
    const file = await checkedDocx(upload);
    const id = newId();
    const filePath = `imports/${story.id}/${id}.docx`;
    await this.files.save(filePath, file.buffer);
    const created = await this.prisma.importJob.create({
      data: {
        id,
        storyId: story.id,
        uploadedById: principal.id,
        fileName: path.basename(file.originalname || 'import.docx'),
        fileSize: file.buffer.length,
        filePath,
        status: 'processing',
        progress: 0.05,
      },
    });
    setImmediate(() => {
      void this.process(id).catch((error) => {
        console.error('[import]', error);
      });
    });
    return this.toJob(created as JobRow, story.slug);
  }

  private async process(id: string) {
    const row = (await this.prisma.importJob.findUnique({ where: { id } })) as JobRow | null;
    if (!row || row.status === 'cancelled' || !row.filePath) return;
    try {
      await this.prisma.importJob.update({ where: { id }, data: { progress: 0.15 } });
      const buffer = await this.readUpload(row.filePath);
      if (!buffer) throw new DocxReadError('File Word vừa tải lên không còn. Hãy tải lại.');
      await this.prisma.importJob.update({ where: { id }, data: { progress: 0.35 } });
      const existing = await this.prisma.chapter.findMany({ where: { storyId: row.storyId }, select: { number: true } });
      const draft = await draftFromDocx(buffer, existing.map((chapter) => chapter.number));
      const fresh = (await this.prisma.importJob.findUnique({ where: { id } })) as JobRow | null;
      if (!fresh || fresh.status === 'cancelled') return;
      await this.prisma.importJob.update({
        where: { id },
        data: {
          status: 'needs_review',
          progress: 1,
          detectedJson: JSON.stringify(draft.chapters),
          warningsJson: JSON.stringify(draft.warnings),
          preambleJson: JSON.stringify(draft.preamble),
          droppedJson: JSON.stringify(draft.dropped),
          fallback: draft.fallback,
        },
      });
    } catch (error) {
      console.error('[import:process]', id, error);
      const limit = error instanceof Error && error.message === 'IMPORT_LIMIT_CHAPTERS';
      await this.prisma.importJob.update({
        where: { id },
        data: {
          status: 'failed',
          progress: 1,
          errorCode: limit ? 'IMPORT_LIMIT_CHAPTERS' : 'IMPORT_PARSE_FAILED',
          errorDetail: limit
            ? `File vượt quá ${IMPORT_MAX_CHAPTERS} chương mỗi lần nhập.`
            : error instanceof DocxReadError
              ? error.message
              : 'Không đọc được file .docx.',
        },
      });
    }
  }

  async get(principal: Principal, id: string) {
    const { row, story } = await this.ownedJob(principal, id);
    return this.toJob(row, story.slug);
  }

  async updatePreview(principal: Principal, id: string, body: Record<string, unknown>) {
    const { row, story } = await this.ownedJob(principal, id);
    if (row.status !== 'needs_review') {
      throw problem(409, 'IMPORT_NOT_READY', 'Conflict', 'Lần nhập chưa ở bước xem trước.');
    }
    let chapters = JSON.parse(row.detectedJson) as PreviewChapter[];
    if (body.action === 'single') {
      const buffer = row.filePath ? await this.readUpload(row.filePath) : null;
      if (!buffer) this.fail('File import không còn.', [{ field: 'file', code: 'INVALID', message: 'File import không còn.' }]);
      const { blocks } = await readDocx(buffer);
      const number = typeof body.number === 'number' ? body.number : 1;
      const title = typeof body.title === 'string' ? body.title : 'Chương nhập';
      chapters = [applySingleChapter(blocks, number, title)];
    } else if (body.action === 'merge') {
      chapters = mergePreviewChapters(chapters, String(body.keyA || ''), String(body.keyB || ''));
    } else if (body.action === 'split') {
      chapters = splitPreviewChapter(chapters, String(body.key || ''), Number(body.blockIndex));
    } else if (Array.isArray(body.chapters)) {
      const byKey = new Map(chapters.map((chapter) => [chapter.key, chapter]));
      chapters = (body.chapters as PreviewChapter[]).map((incoming, index) => {
        const prev =
          (incoming.key && byKey.get(String(incoming.key))) ||
          chapters[index] ||
          incoming;
        const htmlSource =
          typeof incoming.html === 'string' && incoming.html.length > 0
            ? incoming.html
            : String(prev.html || '');
        const doc = htmlToDoc(htmlSource);
        return {
          ...prev,
          ...incoming,
          key: String(incoming.key || prev.key || `c${index + 1}`),
          html: docToHtml(doc),
          wordCount: wordCount(doc),
          excerpt: typeof incoming.excerpt === 'string' ? incoming.excerpt : prev.excerpt,
          selected: incoming.selected !== false,
          resolution:
            incoming.resolution === 'overwrite' || incoming.resolution === 'skip'
              ? incoming.resolution
              : 'create',
        };
      });
    }
    if (body.preambleAction === 'discard') {
      await this.prisma.importJob.update({
        where: { id },
        data: { preambleJson: 'null' },
      });
      row.preambleJson = 'null';
    }
    const existing = await this.prisma.chapter.findMany({ where: { storyId: story.id }, select: { number: true } });
    const refreshed = refreshWarnings(
      {
        chapters,
        warnings: JSON.parse(row.warningsJson),
        preamble: JSON.parse(row.preambleJson),
        dropped: JSON.parse(row.droppedJson),
        fallback: (chapters.length ? 'none' : row.fallback) as 'none' | 'choose',
      },
      existing.map((chapter) => chapter.number),
    );
    if (chapterLimitError(refreshed.chapters.length)) {
      throw problem(413, 'IMPORT_LIMIT_CHAPTERS', 'Payload Too Large', `Mỗi lần nhập tối đa ${IMPORT_MAX_CHAPTERS} chương.`);
    }
    const saved = await this.prisma.importJob.update({
      where: { id },
      data: {
        detectedJson: JSON.stringify(refreshed.chapters),
        warningsJson: JSON.stringify(refreshed.warnings),
        preambleJson: JSON.stringify(refreshed.preamble),
        fallback: refreshed.fallback,
      },
    });
    return this.toJob(saved as JobRow, story.slug);
  }

  /** Đăng thẳng một bản tách đã chốt, dùng chung đường lưu chương với confirm(). */
  async importDraft(
    principal: Principal,
    storyId: string,
    file: { name: string; size: number },
    draft: Pick<DocxDraft, 'chapters' | 'warnings' | 'preamble' | 'dropped'>,
  ) {
    const id = newId();
    await this.prisma.importJob.create({
      data: {
        id,
        storyId,
        uploadedById: principal.id,
        fileName: file.name,
        fileSize: file.size,
        status: 'needs_review',
        progress: 1,
        detectedJson: JSON.stringify(draft.chapters),
        warningsJson: JSON.stringify(draft.warnings),
        preambleJson: JSON.stringify(draft.preamble),
        droppedJson: JSON.stringify(draft.dropped),
      },
    });
    return this.confirm(principal, id);
  }

  async confirm(principal: Principal, id: string, idempotencyKey?: string) {
    const hash = this.chapters.hashBody({ importId: id });
    if (idempotencyKey) {
      const existing = await this.prisma.idempotencyRecord.findUnique({
        where: { userId_key: { userId: principal.id, key: idempotencyKey } },
      });
      if (existing) {
        if (existing.requestHash !== hash) {
          throw problem(409, 'CONFLICT_IDEMPOTENCY', 'Idempotency Conflict', 'Khóa Idempotency-Key đã dùng cho nội dung khác.');
        }
        return JSON.parse(existing.responseJson);
      }
    }
    const { row, story } = await this.ownedJob(principal, id);
    if (row.status === 'confirmed' && row.resultJson) return JSON.parse(row.resultJson);
    if (row.status !== 'needs_review') {
      throw problem(409, 'IMPORT_NOT_READY', 'Conflict', 'Hãy đợi xong bước tách chương trước khi xác nhận.');
    }
    const preview = JSON.parse(row.detectedJson) as PreviewChapter[];
    const existingRows = await this.prisma.chapter.findMany({
      where: { storyId: story.id },
      select: {
        id: true,
        number: true,
        deletedAt: true,
        displayOrder: true,
        status: true,
        version: true,
        contentJson: true,
        publishedAt: true,
      },
    });
    const liveNumbers = existingRows.filter((chapter) => !chapter.deletedAt).map((chapter) => chapter.number);
    const issue = validateConfirm(preview, liveNumbers);
    if (issue) {
      throw problem(issue.code === 'IMPORT_CONFLICT_NUMBER' ? 409 : 400, issue.code, 'Conflict', issue.message);
    }
    const deletedNumbers = new Set(existingRows.filter((chapter) => chapter.deletedAt).map((chapter) => chapter.number));
    for (const chapter of preview) {
      if (!chapter.selected || chapter.resolution === 'skip' || chapter.number == null) continue;
      if (deletedNumbers.has(chapter.number)) {
        this.fail(`Số ${chapter.number} thuộc chương đã xóa. Hãy khôi phục hoặc chọn số khác.`, [
          { field: 'number', code: 'NOT_UNIQUE', message: `Số ${chapter.number} thuộc chương đã xóa.` },
        ]);
      }
    }
    let displayOrder = existingRows.reduce((max, chapter) => Math.max(max, chapter.displayOrder), -1);
    const createdIds: string[] = [];
    const overwrittenIds: string[] = [];
    const publishedIds: string[] = [];
    const leftAsDraftIds: string[] = [];
    const publishedAt = new Date();
    try {
      await this.prisma.$transaction(
        async (tx) => {
          for (const chapter of preview) {
            if (!chapter.selected || chapter.resolution === 'skip' || chapter.number == null) continue;
            const target = existingRows.find((row) => row.number === chapter.number && !row.deletedAt);
            const prepared = withBlockIds(
              chapter.resolution === 'overwrite' ? target?.contentJson : null,
              htmlToDoc(chapter.html),
              newId,
            );
            const doc = prepared.doc;
            const canPublish = publishLengthOk(doc);
            const payload = {
              title: chapter.title,
              contentJson: JSON.stringify(doc),
              contentHtml: docToHtml(doc),
              wordCount: wordCount(doc),
            };
            if (chapter.resolution === 'overwrite') {
              if (!target) throw problem(400, 'VALIDATION_FAILED', 'Validation Failed', `Không có chương ${chapter.number} để ghi đè.`);
              // Ghi đè: đăng nếu đủ nội dung; giữ hidden nếu đang ẩn; không đủ dài thì để nháp.
              const nextStatus =
                target.status === 'hidden' ? 'hidden' : canPublish ? 'published' : 'draft';
              await tx.chapter.update({
                where: { id: target.id },
                data: {
                  ...payload,
                  status: nextStatus,
                  ...(nextStatus === 'published'
                    ? { publishedAt: target.publishedAt || publishedAt }
                    : {}),
                  version: { increment: 1 },
                },
              });
              await writeBlockProjection(tx, target.id, prepared.projection);
              overwrittenIds.push(target.id);
              if (nextStatus === 'published') publishedIds.push(target.id);
              else if (nextStatus === 'draft') leftAsDraftIds.push(target.id);
              continue;
            }
            displayOrder += 1;
            const status = canPublish ? 'published' : 'draft';
            const created = await tx.chapter.create({
              data: {
                id: newId(),
                storyId: story.id,
                number: chapter.number,
                displayOrder,
                status,
                publishedAt: status === 'published' ? publishedAt : null,
                ...payload,
              },
            });
            createdIds.push(created.id);
            if (status === 'published') publishedIds.push(created.id);
            else leftAsDraftIds.push(created.id);
            await writeBlockProjection(tx, created.id, prepared.projection, { bulkCreate: true });
          }
          await tx.importJob.update({
            where: { id },
            data: {
              status: 'confirmed',
              resultJson: JSON.stringify({
                created: createdIds.length,
                overwritten: overwrittenIds.length,
                createdIds,
                overwrittenIds,
                published: publishedIds.length,
                publishedIds,
                leftAsDraft: leftAsDraftIds.length,
                leftAsDraftIds,
                // Truyện không tự công khai; chỉ chương được đăng.
                storyVisibilityUnchanged: true,
                preamble: JSON.parse(row.preambleJson),
                dropped: JSON.parse(row.droppedJson),
              }),
            },
          });
        },
        // 104 chương × nhiều block dễ vượt mặc định 5s của Prisma interactive transaction.
        { maxWait: 20_000, timeout: 180_000 },
      );
    } catch (error) {
      if (error instanceof ProblemDetailsException) throw error;
      console.error('[import:confirm]', id, error);
      throw problem(
        500,
        'IMPORT_CONFIRM_FAILED',
        'Import Failed',
        'Không tạo được chương từ file. Thử lại; nếu file rất dài hãy tách nhỏ hơn.',
      );
    }
    const result = {
      created: createdIds.length,
      overwritten: overwrittenIds.length,
      createdIds,
      overwrittenIds,
      published: publishedIds.length,
      publishedIds,
      leftAsDraft: leftAsDraftIds.length,
      leftAsDraftIds,
      storyVisibilityUnchanged: true,
      preamble: JSON.parse(row.preambleJson),
      dropped: JSON.parse(row.droppedJson),
      status: 'published',
    };
    if (row.filePath) await this.files.doneWithImport(row.filePath).catch(() => undefined);
    if (idempotencyKey) {
      await this.prisma.idempotencyRecord.create({
        data: {
          id: newId(),
          userId: principal.id,
          key: idempotencyKey,
          requestHash: hash,
          statusCode: 200,
          responseJson: JSON.stringify(result),
        },
      });
    }
    return result;
  }

  async cancel(principal: Principal, id: string) {
    const { row, story } = await this.ownedJob(principal, id);
    if (row.status === 'confirmed') {
      throw problem(409, 'IMPORT_NOT_READY', 'Conflict', 'Lần nhập đã xác nhận, không hủy được.');
    }
    const saved = await this.prisma.importJob.update({
      where: { id },
      data: { status: 'cancelled' },
    });
    if (row.filePath) await this.files.doneWithImport(row.filePath).catch(() => undefined);
    return this.toJob(saved as JobRow, story.slug);
  }
}
