import { Injectable } from '@nestjs/common';
import { createHash } from 'crypto';
import { PrismaService } from '../prisma.service';
import { problem } from '../common/problem';
import { Principal, Policy } from '../identity/policy/policy';
import { newId } from '../identity/crypto.util';
import {
  ChapterDoc,
  ChapterStatus,
  canTransition,
  docToHtml,
  emptyDoc,
  isWithinChapterRestoreWindow,
  parseContentJson,
  publishLengthOk,
  reorderPlan,
  validateTitle,
  visibleToReader,
  wordCount,
} from './chapter.rules';
import { BlockProjection, readerBlocks, withBlockIds, writeBlockProjection } from './block.rules';

type StoryRow = {
  id: string;
  ownerId: string;
  slug: string;
  title: string;
  deletedAt: Date | null;
  status: string;
  visibility: string;
};

type ChapterRow = {
  id: string;
  storyId: string;
  volumeId: string | null;
  number: number;
  displayOrder: number;
  title: string;
  contentJson: string;
  contentHtml: string;
  wordCount: number;
  status: string;
  version: number;
  publishedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
  deletedAt: Date | null;
};

@Injectable()
export class ChaptersService {
  constructor(private readonly prisma: PrismaService) {}

  private fail(detail: string, errors: { field: string; code: string; message: string }[]): never {
    throw problem(400, 'VALIDATION_FAILED', 'Validation Failed', detail, errors);
  }

  private isStaff(principal: Principal) {
    return principal.permissions.has('admin.users.manage');
  }

  private async storyBySlug(slug: string): Promise<StoryRow> {
    const story = await this.prisma.story.findUnique({ where: { slug } });
    if (!story) throw problem(404, 'NOT_FOUND', 'Not Found', 'Không tìm thấy truyện.');
    return story;
  }

  private canManage(principal: Principal | null, story: StoryRow) {
    return !!principal && (principal.id === story.ownerId || this.isStaff(principal));
  }

  private assertReader(principal: Principal | null, story: StoryRow) {
    if (this.canManage(principal, story)) return;
    if (story.deletedAt || story.status === 'taken_down' || story.visibility === 'private' || story.visibility === 'hidden') {
      throw problem(404, 'NOT_FOUND', 'Not Found', 'Không tìm thấy truyện.');
    }
  }

  private async loadWritable(principal: Principal, slug: string) {
    const story = await this.storyBySlug(slug);
    Policy.assert(principal, 'chapter.draft.write', { type: 'story', id: story.id, ownerId: story.ownerId });
    if (story.deletedAt) this.fail('Truyện đã xóa mềm.', [{ field: 'slug', code: 'INVALID', message: 'Truyện đã xóa mềm.' }]);
    return story;
  }

  private toAuthor(row: ChapterRow) {
    return {
      id: row.id,
      storyId: row.storyId,
      volumeId: row.volumeId,
      number: row.number,
      displayOrder: row.displayOrder,
      title: row.title,
      contentJson: JSON.parse(row.contentJson),
      contentHtml: row.contentHtml,
      wordCount: row.wordCount,
      status: row.status,
      version: row.version,
      publishedAt: row.publishedAt,
      updatedAt: row.updatedAt,
      deletedAt: row.deletedAt,
    };
  }

  private toListItem(row: Pick<
    ChapterRow,
    'id' | 'number' | 'displayOrder' | 'volumeId' | 'title' | 'wordCount' | 'status' | 'version' | 'updatedAt' | 'deletedAt'
  >) {
    return {
      id: row.id,
      number: row.number,
      displayOrder: row.displayOrder,
      volumeId: row.volumeId,
      title: row.title,
      wordCount: row.wordCount,
      status: row.status,
      version: row.version,
      updatedAt: row.updatedAt,
      deletedAt: row.deletedAt,
    };
  }

  async list(slug: string, principal: Principal | null) {
    const story = await this.storyBySlug(slug);
    const manage = this.canManage(principal, story);
    if (!manage) this.assertReader(principal, story);
    const rows = (await this.prisma.chapter.findMany({
      where: { storyId: story.id },
      orderBy: [{ displayOrder: 'asc' }, { number: 'asc' }],
      select: {
        id: true,
        storyId: true,
        volumeId: true,
        number: true,
        displayOrder: true,
        title: true,
        wordCount: true,
        status: true,
        version: true,
        publishedAt: true,
        createdAt: true,
        updatedAt: true,
        deletedAt: true,
      },
    })) as ChapterRow[];
    const cutoff = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
    const visible = rows.filter((row) => {
      if (!manage) return visibleToReader(row.status, row.deletedAt);
      if (row.deletedAt && row.deletedAt < cutoff) return false;
      return true;
    });
    const volumes = await this.prisma.volume.findMany({
      where: { storyId: story.id },
      orderBy: { orderIndex: 'asc' },
    });
    return {
      items: visible.filter((row) => !row.deletedAt).map((row) => this.toListItem(row)),
      deletedItems: manage ? visible.filter((row) => row.deletedAt).map((row) => this.toListItem(row)) : [],
      volumes: volumes.map((volume) => ({ id: volume.id, title: volume.title, orderIndex: volume.orderIndex })),
    };
  }

  async readByNumber(slug: string, number: number, principal: Principal | null) {
    const story = await this.storyBySlug(slug);
    this.assertReader(principal, story);
    const manage = this.canManage(principal, story);
    const row = (await this.prisma.chapter.findUnique({
      where: { storyId_number: { storyId: story.id, number } },
    })) as ChapterRow | null;
    if (!row || row.deletedAt || (!manage && row.status !== 'published')) {
      throw problem(404, 'NOT_FOUND', 'Not Found', 'Không tìm thấy chương.');
    }
    const siblings = await this.prisma.chapter.findMany({
      where: { storyId: story.id, status: 'published', deletedAt: null },
      orderBy: [{ displayOrder: 'asc' }, { number: 'asc' }],
      select: { id: true, number: true, title: true },
    });
    const index = siblings.findIndex((item) => item.id === row.id);
    const neighbor = (item?: { number: number; title: string }) => (item ? { number: item.number, title: item.title } : null);
    const reading = {
      storyTitle: story.title,
      prev: neighbor(siblings[index - 1]),
      next: index < 0 ? null : neighbor(siblings[index + 1]),
    };
    if (manage) return { ...this.toAuthor(row), ...reading };
    return {
      id: row.id,
      storyId: row.storyId,
      number: row.number,
      title: row.title,
      contentHtml: row.contentHtml,
      wordCount: row.wordCount,
      updatedAt: row.updatedAt,
      blocks: readerBlocks(this.contentOf(row.contentJson)),
      ...reading,
    };
  }

  async readById(id: string, principal: Principal) {
    const row = await this.ownedChapter(principal, id);
    return this.toAuthor(row);
  }

  private async ownedChapter(principal: Principal, id: string) {
    const row = (await this.prisma.chapter.findUnique({ where: { id } })) as ChapterRow | null;
    if (!row) throw problem(404, 'NOT_FOUND', 'Not Found', 'Không tìm thấy chương.');
    const story = await this.prisma.story.findUnique({ where: { id: row.storyId } });
    if (!story) throw problem(404, 'NOT_FOUND', 'Not Found', 'Không tìm thấy chương.');
    Policy.assert(principal, 'chapter.draft.write', { type: 'chapter', id: row.id, ownerId: story.ownerId });
    return row;
  }

  private contentOf(value: unknown): ChapterDoc {
    if (value == null) return emptyDoc();
    const parsed = parseContentJson(value);
    if ('field' in parsed) this.fail(parsed.message, [parsed]);
    return parsed;
  }

  private storedDoc(previousRaw: string | null | undefined, incoming: ChapterDoc) {
    return withBlockIds(previousRaw, incoming, newId);
  }

  private writeBlocks(chapterId: string, projection: BlockProjection[]) {
    return writeBlockProjection(this.prisma, chapterId, projection);
  }

  async create(principal: Principal, slug: string, body: Record<string, unknown>) {
    const story = await this.loadWritable(principal, slug);
    const title = validateTitle(body.title);
    if (title.error) this.fail(title.error.message, [title.error]);
    const prepared = this.storedDoc(null, this.contentOf(body.contentJson));
    const doc = prepared.doc;
    const siblings = await this.prisma.chapter.findMany({ where: { storyId: story.id }, select: { number: true, displayOrder: true } });
    let number = typeof body.number === 'number' && Number.isInteger(body.number) ? body.number : 0;
    if (!number) number = siblings.reduce((max, row) => Math.max(max, row.number), 0) + 1;
    if (number < 1) this.fail('Số chương phải từ 1 trở lên.', [{ field: 'number', code: 'INVALID', message: 'Số chương phải từ 1 trở lên.' }]);
    if (siblings.some((row) => row.number === number)) {
      this.fail(`Đã có chương ${number}.`, [{ field: 'number', code: 'NOT_UNIQUE', message: `Đã có chương ${number}.` }]);
    }
    const displayOrder = siblings.reduce((max, row) => Math.max(max, row.displayOrder), -1) + 1;
    const volumeId = await this.volumeOnStory(story.id, body.volumeId);
    const created = await this.prisma.chapter.create({
      data: {
        id: newId(),
        storyId: story.id,
        volumeId,
        number,
        displayOrder,
        title: title.value,
        contentJson: JSON.stringify(doc),
        contentHtml: docToHtml(doc),
        wordCount: wordCount(doc),
        status: 'draft',
      },
    });
    await this.writeBlocks(created.id, prepared.projection);
    return this.toAuthor(created as ChapterRow);
  }

  private async volumeOnStory(storyId: string, volumeId: unknown): Promise<string | null> {
    if (volumeId == null || volumeId === '') return null;
    if (typeof volumeId !== 'string') {
      this.fail('Tập không hợp lệ.', [{ field: 'volumeId', code: 'INVALID', message: 'Tập không hợp lệ.' }]);
    }
    const volume = await this.prisma.volume.findFirst({ where: { id: volumeId, storyId } });
    if (!volume) this.fail('Tập không thuộc truyện này.', [{ field: 'volumeId', code: 'INVALID', message: 'Tập không thuộc truyện này.' }]);
    return volumeId;
  }

  async update(principal: Principal, id: string, body: Record<string, unknown>, expectedVersion: number | null) {
    if (expectedVersion == null) {
      this.fail('Thiếu phiên bản chương (If-Match hoặc version).', [
        { field: 'version', code: 'REQUIRED', message: 'Thiếu phiên bản chương.' },
      ]);
    }
    const current = await this.ownedChapter(principal, id);
    if (current.deletedAt) this.fail('Chương đã xóa mềm.', [{ field: 'id', code: 'INVALID', message: 'Chương đã xóa mềm.' }]);
    if (current.version !== expectedVersion) {
      throw problem(409, 'CONFLICT_VERSION', 'Conflict', 'Chương vừa được sửa ở chỗ khác. Hãy chọn bản để giữ.', undefined, {
        current: this.toAuthor(current),
      });
    }
    const data: Record<string, unknown> = { version: { increment: 1 } };
    if (body.title !== undefined) {
      const title = validateTitle(body.title);
      if (title.error) this.fail(title.error.message, [title.error]);
      data.title = title.value;
    }
    let projection: BlockProjection[] | null = null;
    if (body.contentJson !== undefined) {
      const prepared = this.storedDoc(current.contentJson, this.contentOf(body.contentJson));
      projection = prepared.projection;
      data.contentJson = JSON.stringify(prepared.doc);
      data.contentHtml = docToHtml(prepared.doc);
      data.wordCount = wordCount(prepared.doc);
    }
    if (body.volumeId !== undefined) data.volumeId = await this.volumeOnStory(current.storyId, body.volumeId);
    if (body.number !== undefined) {
      const number = body.number;
      if (typeof number !== 'number' || !Number.isInteger(number) || number < 1) {
        this.fail('Số chương phải từ 1 trở lên.', [{ field: 'number', code: 'INVALID', message: 'Số chương phải từ 1 trở lên.' }]);
      }
      const clash = await this.prisma.chapter.findFirst({
        where: { storyId: current.storyId, number, NOT: { id: current.id } },
      });
      if (clash) this.fail(`Đã có chương ${number}.`, [{ field: 'number', code: 'NOT_UNIQUE', message: `Đã có chương ${number}.` }]);
      data.number = number;
    }
    const saved = await this.prisma.chapter.update({ where: { id }, data });
    if (projection) await this.writeBlocks(saved.id, projection);
    return this.toAuthor(saved as ChapterRow);
  }

  async setStatus(principal: Principal, id: string, status: unknown, expectedVersion: number | null) {
    if (expectedVersion == null) {
      this.fail('Thiếu phiên bản chương (If-Match hoặc version).', [
        { field: 'version', code: 'REQUIRED', message: 'Thiếu phiên bản chương.' },
      ]);
    }
    const current = await this.ownedChapter(principal, id);
    Policy.assert(principal, 'chapter.publish', { type: 'chapter', id: current.id, ownerId: (await this.prisma.story.findUnique({ where: { id: current.storyId } }))!.ownerId });
    if (current.version !== expectedVersion) {
      throw problem(409, 'CONFLICT_VERSION', 'Conflict', 'Chương vừa được sửa ở chỗ khác. Hãy chọn bản để giữ.', undefined, {
        current: this.toAuthor(current),
      });
    }
    if (status !== 'draft' && status !== 'published' && status !== 'hidden') {
      this.fail('Trạng thái không hợp lệ.', [{ field: 'status', code: 'INVALID', message: 'Trạng thái không hợp lệ.' }]);
    }
    if (!canTransition(current.status as ChapterStatus, status)) {
      this.fail('Không chuyển được trạng thái này.', [{ field: 'status', code: 'INVALID', message: 'Không chuyển được trạng thái này.' }]);
    }
    if (status === 'published') {
      const doc = this.contentOf(current.contentJson);
      if (!publishLengthOk(doc)) {
        this.fail('Cần ít nhất 50 ký tự nội dung để đăng chương.', [
          { field: 'contentJson', code: 'TOO_SHORT', message: 'Cần ít nhất 50 ký tự nội dung để đăng chương.' },
        ]);
      }
    }
    const saved = await this.prisma.chapter.update({
      where: { id },
      data: {
        status,
        publishedAt: status === 'published' ? new Date() : current.publishedAt,
        version: { increment: 1 },
      },
    });
    return this.toAuthor(saved as ChapterRow);
  }

  async publishDrafts(principal: Principal, slug: string) {
    const story = await this.loadWritable(principal, slug);
    Policy.assert(principal, 'chapter.publish', { type: 'story', id: story.id, ownerId: story.ownerId });
    const drafts = (await this.prisma.chapter.findMany({
      where: { storyId: story.id, status: 'draft', deletedAt: null },
      orderBy: [{ displayOrder: 'asc' }, { number: 'asc' }],
    })) as ChapterRow[];
    const now = new Date();
    let published = 0;
    let skippedShort = 0;
    for (const row of drafts) {
      if (!publishLengthOk(this.contentOf(row.contentJson))) {
        skippedShort += 1;
        continue;
      }
      await this.prisma.chapter.update({
        where: { id: row.id },
        data: { status: 'published', publishedAt: now, version: { increment: 1 } },
      });
      published += 1;
    }
    return { published, skippedShort, totalDrafts: drafts.length };
  }

  async remove(principal: Principal, id: string) {
    const current = await this.ownedChapter(principal, id);
    if (current.deletedAt) return this.toAuthor(current);
    const saved = await this.prisma.chapter.update({ where: { id }, data: { deletedAt: new Date() } });
    return this.toAuthor(saved as ChapterRow);
  }

  async restore(principal: Principal, id: string) {
    const current = await this.ownedChapter(principal, id);
    if (!current.deletedAt) return this.toAuthor(current);
    if (!isWithinChapterRestoreWindow(current.deletedAt)) {
      throw problem(409, 'CONFLICT_VERSION', 'Conflict', 'Đã quá 30 ngày, không khôi phục được chương.');
    }
    const saved = await this.prisma.chapter.update({ where: { id }, data: { deletedAt: null } });
    return this.toAuthor(saved as ChapterRow);
  }

  async reorder(principal: Principal, slug: string, body: { order?: { id: string; displayOrder: number; volumeId?: string | null }[] }) {
    const story = await this.loadWritable(principal, slug);
    const existing = await this.prisma.chapter.findMany({
      where: { storyId: story.id, deletedAt: null },
      select: { id: true, number: true },
    });
    let plan: { id: string; displayOrder: number; volumeId: string | null }[];
    try {
      plan = reorderPlan(existing, body.order || []);
    } catch {
      this.fail('Thứ tự chương không hợp lệ.', [{ field: 'order', code: 'INVALID', message: 'Thứ tự chương không hợp lệ.' }]);
    }
    for (const item of plan) {
      if (item.volumeId) await this.volumeOnStory(story.id, item.volumeId);
    }
    await this.prisma.$transaction(
      plan.map((item) =>
        this.prisma.chapter.update({
          where: { id: item.id },
          data: { displayOrder: item.displayOrder, volumeId: item.volumeId },
        }),
      ),
    );
    const after = await this.prisma.chapter.findMany({
      where: { storyId: story.id, deletedAt: null },
      select: { id: true, number: true },
    });
    if (after.some((row) => existing.find((item) => item.id === row.id)?.number !== row.number)) {
      throw problem(500, 'INTERNAL_ERROR', 'Internal Error', 'Sắp xếp làm đổi số chương.');
    }
    return this.list(slug, principal);
  }

  async createVolume(principal: Principal, slug: string, title: unknown) {
    const story = await this.loadWritable(principal, slug);
    const name = validateTitle(typeof title === 'string' ? title : '');
    if (name.error) this.fail('Tên tập là bắt buộc, tối đa 150 ký tự.', [{ field: 'title', code: name.error.code, message: 'Tên tập là bắt buộc, tối đa 150 ký tự.' }]);
    const last = await this.prisma.volume.findFirst({ where: { storyId: story.id }, orderBy: { orderIndex: 'desc' } });
    const created = await this.prisma.volume.create({
      data: { id: newId(), storyId: story.id, title: name.value, orderIndex: (last?.orderIndex ?? -1) + 1 },
    });
    return { id: created.id, title: created.title, orderIndex: created.orderIndex };
  }

  async deleteVolume(principal: Principal, slug: string, volumeId: string) {
    const story = await this.loadWritable(principal, slug);
    const volume = await this.prisma.volume.findFirst({ where: { id: volumeId, storyId: story.id } });
    if (!volume) throw problem(404, 'NOT_FOUND', 'Not Found', 'Không tìm thấy tập.');
    await this.prisma.$transaction([
      this.prisma.chapter.updateMany({ where: { volumeId }, data: { volumeId: null } }),
      this.prisma.volume.delete({ where: { id: volumeId } }),
    ]);
    return { deleted: true };
  }

  async saveImage(principal: Principal, chapterId: string, file?: { buffer: Buffer; mimetype?: string }) {
    const chapter = await this.ownedChapter(principal, chapterId);
    if (!file?.buffer?.length) this.fail('Thiếu ảnh.', [{ field: 'image', code: 'REQUIRED', message: 'Thiếu ảnh.' }]);
    if (file.buffer.length > 5 * 1024 * 1024) {
      throw problem(413, 'PAYLOAD_TOO_LARGE', 'Payload Too Large', 'Ảnh trong chương tối đa 5MB.');
    }
    const { fromBuffer } = await import('file-type');
    const kind = await fromBuffer(file.buffer);
    if (!kind || !['png', 'jpg', 'webp', 'gif'].includes(kind.ext)) {
      throw problem(415, 'UNSUPPORTED_MEDIA', 'Unsupported Media', 'Ảnh cần là PNG, JPEG, WEBP hoặc GIF.');
    }
    const { default: sharp } = await import('sharp');
    const fs = await import('fs');
    const path = await import('path');
    const dir = path.join(process.env.UPLOAD_DIR || './uploads', 'chapters', chapter.id);
    fs.mkdirSync(dir, { recursive: true });
    const filename = `${newId()}.webp`;
    await sharp(file.buffer).rotate().webp({ quality: 82 }).toFile(path.join(dir, filename));
    return { url: `/api/v1/uploads/chapters/${chapter.id}/${filename}` };
  }

  hashBody(body: unknown) {
    return createHash('sha256').update(JSON.stringify(body ?? {})).digest('hex');
  }
}
