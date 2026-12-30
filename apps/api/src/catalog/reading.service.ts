import { Injectable } from '@nestjs/common';
import { createHash } from 'crypto';
import { PrismaService } from '../prisma.service';
import { problem } from '../common/problem';
import { newId } from '../identity/crypto.util';
import { parseContentJson } from './chapter.rules';
import { characterRatio, preferProgress, readerBlocks, resolveReadingPoint } from './block.rules';

const SHELVES = ['reading', 'later', 'finished'] as const;
type Shelf = (typeof SHELVES)[number];
const THEMES = ['light', 'dark', 'sepia'] as const;
const SIZES = ['sm', 'md', 'lg', 'xl', '2xl'] as const;
const FONTS = ['literata', 'crimson', 'system'] as const;
const LEADING = ['snug', 'reader', 'loose'] as const;

type ProgressInput = {
  storyId: string;
  chapterId: string;
  blockId: string;
  charOffset: number;
  orderIndex: number;
  isChapterFinished: boolean;
  deviceId: string;
  clientUpdatedAt: Date;
};

@Injectable()
export class ReadingService {
  constructor(private readonly prisma: PrismaService) {}

  async getProgress(userId: string, storyId: string) {
    if (!storyId) {
      throw problem(400, 'VALIDATION_FAILED', 'Validation Failed', 'Thiếu truyện.', [
        { field: 'story_id', code: 'REQUIRED', message: 'Thiếu truyện.' },
      ]);
    }
    const row = await this.prisma.readingProgress.findUnique({ where: { userId_storyId: { userId, storyId } } });
    if (!row || !row.blockId) return { progress: null };
    const resolved = await this.resolveStored(row.chapterId, row.blockId, row.charOffset, row.orderIndex);
    return {
      progress: this.toProgress(row, resolved.blockId !== row.blockId ? resolved.blockId : null),
    };
  }

  async putProgress(userId: string, body: Record<string, unknown>, idempotencyKey?: string) {
    const parsed = this.parseProgress(body);
    return this.applyOne(userId, parsed, idempotencyKey);
  }

  async putBatch(userId: string, body: { items?: Record<string, unknown>[] }, idempotencyKey?: string) {
    const items = Array.isArray(body?.items) ? body.items : null;
    if (!items) {
      throw problem(400, 'VALIDATION_FAILED', 'Validation Failed', 'Thiếu danh sách tiến độ.', [
        { field: 'items', code: 'REQUIRED', message: 'Thiếu danh sách tiến độ.' },
      ]);
    }
    const hash = createHash('sha256').update(JSON.stringify(items)).digest('hex');
    if (idempotencyKey) {
      const existing = await this.replay(userId, idempotencyKey, hash);
      if (existing) return existing;
    }
    const latest = new Map<string, Record<string, unknown>>();
    for (const item of items) {
      const storyId = typeof item?.storyId === 'string' ? item.storyId : '';
      if (storyId) latest.set(storyId, item);
    }
    const results = [];
    for (const item of latest.values()) {
      try {
        const parsed = this.parseProgress(item);
        const saved = await this.applyOne(userId, parsed);
        results.push({ storyId: parsed.storyId, status: 'applied', progress: saved.progress });
      } catch (error) {
        const storyId = typeof item?.storyId === 'string' ? item.storyId : '';
        const coded = error as { code?: string; status?: number };
        results.push({ storyId, status: 'rejected', code: coded.code || 'VALIDATION_FAILED' });
      }
    }
    const response = { results };
    if (idempotencyKey) await this.remember(userId, idempotencyKey, hash, response);
    return response;
  }

  async listLibrary(userId: string) {
    const rows = await this.prisma.libraryEntry.findMany({
      where: { userId },
      orderBy: { updatedAt: 'desc' },
      include: { story: { include: { owner: { include: { profile: true } }, genre: true } } },
    });
    return {
      items: rows
        .filter((row) => !row.story.deletedAt && row.story.visibility === 'public')
        .map((row) => ({
          storyId: row.storyId,
          group: row.shelf,
          addedAt: row.addedAt.toISOString(),
          updatedAt: row.updatedAt.toISOString(),
          story: {
            id: row.story.id,
            slug: row.story.slug,
            title: row.story.title,
            authorDisplayName: row.story.owner.profile?.displayName || '',
          },
        })),
      nextCursor: null,
    };
  }

  async addLibrary(userId: string, body: { storyId?: string; group?: string }) {
    const shelf = this.shelfOf(body.group || 'reading');
    const story = await this.readableStory(body.storyId || '');
    const saved = await this.prisma.libraryEntry.upsert({
      where: { userId_storyId: { userId, storyId: story.id } },
      create: { id: newId(), userId, storyId: story.id, shelf },
      update: { shelf },
    });
    return { storyId: saved.storyId, group: saved.shelf };
  }

  async patchLibrary(userId: string, storyId: string, body: { group?: string }) {
    const shelf = this.shelfOf(body.group || '');
    const existing = await this.prisma.libraryEntry.findUnique({ where: { userId_storyId: { userId, storyId } } });
    if (!existing) throw problem(404, 'NOT_FOUND', 'Not Found', 'Truyện chưa có trong tủ.');
    const saved = await this.prisma.libraryEntry.update({ where: { id: existing.id }, data: { shelf } });
    return { storyId: saved.storyId, group: saved.shelf };
  }

  async getSettings(userId: string) {
    const row = await this.prisma.readerSettings.findUnique({ where: { userId } });
    if (!row) return { settings: null };
    return {
      settings: {
        theme: row.theme,
        fontSize: row.fontSize,
        fontFamily: row.fontFamily,
        lineHeight: row.lineHeight,
        updatedAt: row.updatedAt.toISOString(),
      },
    };
  }

  async putSettings(userId: string, body: Record<string, unknown>) {
    const theme = this.oneOf(body.theme, THEMES, 'theme');
    const fontSize = this.oneOf(body.fontSize, SIZES, 'fontSize');
    const fontFamily = this.oneOf(body.fontFamily, FONTS, 'fontFamily');
    const lineHeight = this.oneOf(body.lineHeight, LEADING, 'lineHeight');
    const saved = await this.prisma.readerSettings.upsert({
      where: { userId },
      create: { userId, theme, fontSize, fontFamily, lineHeight },
      update: { theme, fontSize, fontFamily, lineHeight },
    });
    return {
      settings: {
        theme: saved.theme,
        fontSize: saved.fontSize,
        fontFamily: saved.fontFamily,
        lineHeight: saved.lineHeight,
        updatedAt: saved.updatedAt.toISOString(),
      },
    };
  }

  private async applyOne(userId: string, input: ProgressInput, idempotencyKey?: string) {
    const hash = createHash('sha256').update(JSON.stringify(input)).digest('hex');
    if (idempotencyKey) {
      const existing = await this.replay(userId, idempotencyKey, hash);
      if (existing) return existing;
    }
    const story = await this.readableStory(input.storyId);
    const chapter = await this.prisma.chapter.findFirst({
      where: { id: input.chapterId, storyId: story.id, deletedAt: null },
    });
    if (!chapter) throw problem(404, 'NOT_FOUND', 'Not Found', 'Không tìm thấy chương.');
    const doc = parseContentJson(chapter.contentJson);
    const blocks = 'field' in doc ? [] : readerBlocks(doc);
    const live = blocks.find((block) => block.id === input.blockId);
    const charOffset = live ? Math.min(input.charOffset, [...live.text].length) : input.charOffset;
    const last = blocks[blocks.length - 1];
    const isChapterFinished = Boolean(input.isChapterFinished && last && last.id === input.blockId);
    const scrollFallback = characterRatio(blocks, input.blockId, charOffset);
    const current = await this.prisma.readingProgress.findUnique({
      where: { userId_storyId: { userId, storyId: story.id } },
    });
    const orders = new Map<string, number>();
    if (chapter.status === 'published' && !chapter.deletedAt) orders.set(chapter.id, chapter.displayOrder);
    if (current?.chapterId && current.chapterId !== chapter.id) {
      const other = await this.prisma.chapter.findFirst({
        where: { id: current.chapterId, storyId: story.id, status: 'published', deletedAt: null },
        select: { displayOrder: true },
      });
      orders.set(current.chapterId, other?.displayOrder ?? -1);
    }
    const incoming = {
      chapterId: chapter.id,
      blockId: input.blockId,
      charOffset,
      orderIndex: input.orderIndex,
      clientUpdatedAt: input.clientUpdatedAt.getTime(),
    };
    const winner =
      current?.blockId && current.clientUpdatedAt
        ? preferProgress(
            incoming,
            {
              chapterId: current.chapterId,
              blockId: current.blockId,
              charOffset: current.charOffset,
              orderIndex: current.orderIndex,
              clientUpdatedAt: current.clientUpdatedAt.getTime(),
            },
            (chapterId) => orders.get(chapterId) ?? -1,
          )
        : incoming;
    const useIncoming = winner.chapterId === incoming.chapterId && winner.blockId === incoming.blockId && winner.clientUpdatedAt === incoming.clientUpdatedAt;
    const data = useIncoming
      ? {
          chapterNumber: chapter.number,
          position: scrollFallback,
          chapterId: chapter.id,
          blockId: input.blockId,
          charOffset,
          orderIndex: input.orderIndex,
          contentHash: live ? createHash('sha256').update(live.text).digest('hex') : '',
          scrollFallback,
          isChapterFinished,
          deviceId: input.deviceId,
          clientUpdatedAt: input.clientUpdatedAt,
        }
      : null;
    const saved = data
      ? await this.prisma.readingProgress.upsert({
          where: { userId_storyId: { userId, storyId: story.id } },
          create: { id: newId(), userId, storyId: story.id, ...data },
          update: data,
        })
      : current!;
    if (data) await this.syncShelf(userId, story.id, chapter.id, isChapterFinished);
    const response = { progress: this.toProgress(saved, null) };
    if (idempotencyKey) await this.remember(userId, idempotencyKey, hash, response);
    return response;
  }

  private async syncShelf(userId: string, storyId: string, chapterId: string, finished: boolean) {
    const entry = await this.prisma.libraryEntry.findUnique({ where: { userId_storyId: { userId, storyId } } });
    if (!entry) {
      await this.prisma.libraryEntry.create({ data: { id: newId(), userId, storyId, shelf: 'reading' } });
      return;
    }
    if (entry.shelf !== 'reading' || !finished) return;
    const last = await this.prisma.chapter.findFirst({
      where: { storyId, status: 'published', deletedAt: null },
      orderBy: [{ displayOrder: 'desc' }, { number: 'desc' }],
    });
    if (last?.id === chapterId) {
      await this.prisma.libraryEntry.update({ where: { id: entry.id }, data: { shelf: 'finished' } });
    }
  }

  private async resolveStored(chapterId: string, blockId: string, charOffset: number, orderIndex: number) {
    const chapter = chapterId ? await this.prisma.chapter.findUnique({ where: { id: chapterId } }) : null;
    if (!chapter) return { blockId, charOffset: 0 };
    const doc = parseContentJson(chapter.contentJson);
    const blocks = 'field' in doc ? [] : readerBlocks(doc);
    return resolveReadingPoint(
      blocks.map((block) => ({ id: block.id, orderIndex: block.orderIndex, text: block.text })),
      { blockId, charOffset, orderIndex },
    );
  }

  private toProgress(
    row: {
      storyId: string;
      chapterId: string;
      blockId: string;
      charOffset: number;
      orderIndex: number;
      contentHash: string;
      scrollFallback: number;
      isChapterFinished: boolean;
      deviceId: string;
      clientUpdatedAt: Date | null;
      updatedAt: Date;
      chapterNumber: number;
    },
    resolvedBlockId: string | null,
  ) {
    return {
      storyId: row.storyId,
      chapterId: row.chapterId,
      chapterNumber: row.chapterNumber,
      blockId: row.blockId,
      resolvedBlockId,
      charOffset: row.charOffset,
      orderIndex: row.orderIndex,
      contentHash: row.contentHash,
      scrollFallback: row.scrollFallback,
      isChapterFinished: row.isChapterFinished,
      deviceId: row.deviceId,
      clientUpdatedAt: row.clientUpdatedAt ? row.clientUpdatedAt.toISOString() : row.updatedAt.toISOString(),
    };
  }

  private parseProgress(body: Record<string, unknown>): ProgressInput {
    const storyId = this.requiredString(body.storyId, 'storyId');
    const chapterId = this.requiredString(body.chapterId, 'chapterId');
    const blockId = this.requiredString(body.blockId, 'blockId');
    const deviceId = this.requiredString(body.deviceId, 'deviceId');
    if (deviceId.length > 40) {
      throw problem(400, 'VALIDATION_FAILED', 'Validation Failed', 'Mã thiết bị không hợp lệ.', [
        { field: 'deviceId', code: 'INVALID', message: 'Mã thiết bị không hợp lệ.' },
      ]);
    }
    const charOffset = this.whole(body.charOffset, 'charOffset');
    const orderIndex = this.whole(body.orderIndex, 'orderIndex');
    if (typeof body.isChapterFinished !== 'boolean') {
      throw problem(400, 'VALIDATION_FAILED', 'Validation Failed', 'Thiếu cờ đọc xong chương.', [
        { field: 'isChapterFinished', code: 'REQUIRED', message: 'Thiếu cờ đọc xong chương.' },
      ]);
    }
    const clientUpdatedAt = new Date(String(body.clientUpdatedAt || ''));
    if (Number.isNaN(clientUpdatedAt.getTime())) {
      throw problem(400, 'VALIDATION_FAILED', 'Validation Failed', 'Thiếu thời điểm ghi trên máy.', [
        { field: 'clientUpdatedAt', code: 'INVALID', message: 'Thiếu thời điểm ghi trên máy.' },
      ]);
    }
    return {
      storyId,
      chapterId,
      blockId,
      charOffset,
      orderIndex,
      isChapterFinished: body.isChapterFinished,
      deviceId,
      clientUpdatedAt,
    };
  }

  private async readableStory(storyId: string) {
    const story = await this.prisma.story.findUnique({ where: { id: storyId } });
    if (!story || story.deletedAt) throw problem(404, 'NOT_FOUND', 'Not Found', 'Không tìm thấy truyện.');
    return story;
  }

  private shelfOf(value: string): Shelf {
    if (!SHELVES.includes(value as Shelf)) {
      throw problem(400, 'VALIDATION_FAILED', 'Validation Failed', 'Nhóm tủ truyện không hợp lệ.', [
        { field: 'group', code: 'INVALID', message: 'Nhóm tủ truyện không hợp lệ.' },
      ]);
    }
    return value as Shelf;
  }

  private oneOf<T extends string>(value: unknown, allowed: readonly T[], field: string): T {
    if (typeof value !== 'string' || !allowed.includes(value as T)) {
      throw problem(400, 'VALIDATION_FAILED', 'Validation Failed', 'Cài đặt đọc không hợp lệ.', [
        { field, code: 'INVALID', message: 'Cài đặt đọc không hợp lệ.' },
      ]);
    }
    return value as T;
  }

  private requiredString(value: unknown, field: string): string {
    if (typeof value !== 'string' || !value.trim()) {
      throw problem(400, 'VALIDATION_FAILED', 'Validation Failed', 'Thiếu dữ liệu tiến độ.', [
        { field, code: 'REQUIRED', message: 'Thiếu dữ liệu tiến độ.' },
      ]);
    }
    return value.trim();
  }

  private whole(value: unknown, field: string): number {
    if (typeof value !== 'number' || !Number.isInteger(value) || value < 0) {
      throw problem(400, 'VALIDATION_FAILED', 'Validation Failed', 'Vị trí đọc không hợp lệ.', [
        { field, code: 'INVALID', message: 'Vị trí đọc không hợp lệ.' },
      ]);
    }
    return value;
  }

  private async replay(userId: string, key: string, hash: string) {
    const existing = await this.prisma.idempotencyRecord.findUnique({ where: { userId_key: { userId, key } } });
    if (!existing) return null;
    if (existing.requestHash !== hash) {
      throw problem(409, 'CONFLICT_IDEMPOTENCY', 'Idempotency Conflict', 'Khóa Idempotency-Key đã dùng cho nội dung khác.');
    }
    return JSON.parse(existing.responseJson);
  }

  private async remember(userId: string, key: string, hash: string, response: unknown) {
    await this.prisma.idempotencyRecord.create({
      data: { id: newId(), userId, key, requestHash: hash, statusCode: 200, responseJson: JSON.stringify(response) },
    });
  }
}
