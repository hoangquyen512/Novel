import { Injectable, OnModuleInit } from '@nestjs/common';
import { createHash } from 'crypto';
import * as fs from 'fs';
import * as path from 'path';
import { fromBuffer } from 'file-type';
import { PrismaService } from '../prisma.service';
import { problem } from '../common/problem';
import { Principal, Policy } from '../identity/policy/policy';
import { newId } from '../identity/crypto.util';
import {
  AUTHOR_STATUSES,
  COVER_MAX_BYTES,
  DOWNLOAD_POLICIES,
  FieldError,
  LANGUAGES,
  LICENSES,
  RESTORE_DAYS,
  VISIBILITIES,
  cardSummary,
  coverRatioOk,
  isValidSlug,
  isWithinRestoreWindow,
  publishBlockers,
  slugifyTitle,
  storyHasCover,
  validateSummary,
  validateTags,
  validateTitle,
} from './story.rules';

// eslint-disable-next-line @typescript-eslint/no-require-imports
const sharp = require('sharp') as typeof import('sharp');

const STORY_INCLUDE = {
  genre: true,
  tags: { include: { tag: true } },
  owner: { include: { profile: true } },
  chapters: {
    select: {
      status: true,
      number: true,
      title: true,
      publishedAt: true,
      displayOrder: true,
      wordCount: true,
      deletedAt: true,
    },
  },
} as const;

type StoryRow = {
  id: string;
  ownerId: string;
  title: string;
  slug: string;
  summary: string;
  language: string;
  primaryGenreId: string;
  status: string;
  visibility: string;
  licenseType: string;
  downloadPolicy: string;
  version: number;
  coverCardPath: string | null;
  coverHeaderPath: string | null;
  coverThumbPath: string | null;
  publishedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
  deletedAt: Date | null;
  genre: { id: string; name: string; slug: string };
  tags: { tag: { id: string; name: string; slug: string } }[];
  owner: { profile: { displayName: string } | null };
  chapters: { status: string; number?: number; title?: string; publishedAt?: Date | null; displayOrder?: number; wordCount?: number; deletedAt?: Date | null }[];
};

@Injectable()
export class StoriesService implements OnModuleInit {
  constructor(private readonly prisma: PrismaService) {}

  async onModuleInit() {
    await this.purgeExpired().catch(() => undefined);
  }

  private uploadRoot() {
    return path.resolve(process.env.UPLOAD_DIR || './uploads');
  }

  private fail(detail: string, errors: FieldError[]): never {
    throw problem(400, 'VALIDATION_FAILED', 'Validation Failed', detail, errors);
  }

  private async purgeExpired(now = new Date()) {
    const cutoff = new Date(now.getTime() - RESTORE_DAYS * 24 * 60 * 60 * 1000);
    const expired = await this.prisma.story.findMany({
      where: { deletedAt: { lt: cutoff } },
      select: { id: true },
    });
    if (!expired.length) return;
    const ids = expired.map((s) => s.id);
    await this.prisma.story.deleteMany({ where: { id: { in: ids } } });
  }

  async allocateSlug(title: string, requested?: string, ignoreId?: string): Promise<string> {
    const base = requested?.trim() ? requested.trim().toLowerCase() : slugifyTitle(title);
    if (!isValidSlug(base)) {
      this.fail('Slug không hợp lệ.', [
        { field: 'slug', code: 'INVALID_FORMAT', message: 'Slug chỉ gồm chữ thường, số và dấu gạch.' },
      ]);
    }
    let candidate = base;
    let n = 2;
    for (;;) {
      const found = await this.prisma.story.findUnique({ where: { slug: candidate } });
      if (!found || found.id === ignoreId) return candidate;
      candidate = `${base}-${n}`;
      n += 1;
      if (n > 200) {
        this.fail('Không tạo được slug duy nhất.', [
          { field: 'slug', code: 'NOT_UNIQUE', message: 'Slug đã tồn tại.' },
        ]);
      }
    }
  }

  private publishedCount(story: { chapters: { status: string; deletedAt?: Date | null }[] }) {
    return story.chapters.filter((c) => c.status === 'published' && !c.deletedAt).length;
  }

  private draftCount(story: { chapters: { status: string; deletedAt?: Date | null }[] }) {
    return story.chapters.filter((c) => c.status === 'draft' && !c.deletedAt).length;
  }

  private totalChapterCount(story: { chapters: { deletedAt?: Date | null }[] }) {
    return story.chapters.filter((c) => !c.deletedAt).length;
  }

  private coverUrl(rel: string | null) {
    return rel ? `/api/v1/uploads/${rel}` : null;
  }

  toCard(story: StoryRow) {
    return {
      id: story.id,
      slug: story.slug,
      title: story.title,
      description: cardSummary(story.summary),
      summary: story.summary,
      coverUrl: this.coverUrl(story.coverCardPath || story.coverThumbPath),
      hasCover: storyHasCover(story),
      status: story.status,
      visibility: story.visibility,
      authorDisplayName: story.owner.profile?.displayName || 'Tác giả',
      genreName: story.genre.name,
      tags: story.tags.map((t) => t.tag.name),
      chapterCount: this.publishedCount(story),
      updatedAt: story.updatedAt.toISOString(),
      deletedAt: story.deletedAt ? story.deletedAt.toISOString() : null,
    };
  }

  toDetail(story: StoryRow) {
    return {
      ...this.toCard(story),
      description: story.summary,
      version: story.version,
      downloadPolicy: story.downloadPolicy,
      chapterCount: this.publishedCount(story),
      draftChapterCount: this.draftCount(story),
      totalChapterCount: this.totalChapterCount(story),
      language: story.language,
      licenseType: story.licenseType,
      primaryGenreId: story.primaryGenreId,
      genres: [story.genre.name],
      coverHeaderUrl: this.coverUrl(story.coverHeaderPath),
      coverThumbUrl: this.coverUrl(story.coverThumbPath),
      publishedAt: story.publishedAt ? story.publishedAt.toISOString() : null,
      createdAt: story.createdAt.toISOString(),
      publishedChapters: story.chapters
        .filter((chapter) => chapter.status === 'published' && !chapter.deletedAt && chapter.number != null)
        .sort((a, b) => (a.displayOrder || 0) - (b.displayOrder || 0) || (a.number || 0) - (b.number || 0))
        .map((chapter) => ({
          number: chapter.number,
          title: chapter.title || '',
          wordCount: chapter.wordCount || 0,
          publishedAt: chapter.publishedAt ? chapter.publishedAt.toISOString() : null,
        })),
      wordCount: story.chapters
        .filter((chapter) => chapter.status === 'published' && !chapter.deletedAt)
        .reduce((sum, chapter) => sum + (chapter.wordCount || 0), 0),
    };
  }

  private isStaff(principal: Principal) {
    return principal.permissions.has('admin.users.manage') || principal.permissions.has('report.moderate');
  }

  private canRead(principal: Principal | null, story: StoryRow) {
    if (story.deletedAt) {
      if (!isWithinRestoreWindow(story.deletedAt)) return 'gone';
      if (principal && (principal.id === story.ownerId || this.isStaff(principal))) return 'ok';
      return 'missing';
    }
    if (story.status === 'taken_down') {
      if (principal && (principal.id === story.ownerId || this.isStaff(principal))) return 'ok';
      return 'missing';
    }
    if (story.visibility === 'private' || story.visibility === 'hidden') {
      if (principal && (principal.id === story.ownerId || this.isStaff(principal))) return 'ok';
      return 'missing';
    }
    return 'ok';
  }

  async getBySlug(slug: string, principal: Principal | null) {
    const story = await this.prisma.story.findUnique({
      where: { slug },
      include: STORY_INCLUDE,
    });
    if (!story) {
      throw problem(404, 'NOT_FOUND', 'Not Found', 'Không tìm thấy truyện.');
    }
    const access = this.canRead(principal, story as StoryRow);
    if (access === 'missing' || access === 'gone') {
      throw problem(404, 'NOT_FOUND', 'Not Found', 'Không tìm thấy truyện.');
    }
    return this.toDetail(story as StoryRow);
  }

  async listPublic(query: {
    page?: number;
    pageSize?: number;
    genre?: string;
    status?: string;
    tag?: string;
  }) {
    const pageNum = Number(query.page);
    const sizeNum = Number(query.pageSize);
    const page = Math.max(1, Number.isFinite(pageNum) ? Math.floor(pageNum) : 1);
    const pageSize = Math.min(50, Math.max(1, Number.isFinite(sizeNum) ? Math.floor(sizeNum) : 20));
    const where: Record<string, unknown> = {
      deletedAt: null,
      visibility: 'public',
      status: { in: ['ongoing', 'completed', 'hiatus'] },
    };
    if (query.status && ['ongoing', 'completed', 'hiatus'].includes(query.status)) {
      where.status = query.status;
    }
    if (query.genre) where.genre = { slug: query.genre };
    if (query.tag) where.tags = { some: { tag: { slug: query.tag } } };

    const [total, rows] = await Promise.all([
      this.prisma.story.count({ where: where as never }),
      this.prisma.story.findMany({
        where: where as never,
        include: STORY_INCLUDE,
        orderBy: { updatedAt: 'desc' },
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
    ]);
    return {
      items: rows.map((row) => this.toCard(row as StoryRow)),
      page,
      pageSize,
      total,
    };
  }

  async listMine(principal: Principal, page = 1, pageSize = 20) {
    Policy.assert(principal, 'story.create');
    const pageNum = Number(page);
    const sizeNum = Number(pageSize);
    const safePage = Math.max(1, Number.isFinite(pageNum) ? Math.floor(pageNum) : 1);
    const take = Math.min(50, Math.max(1, Number.isFinite(sizeNum) ? Math.floor(sizeNum) : 20));
    const skip = (safePage - 1) * take;
    const cutoff = new Date(Date.now() - RESTORE_DAYS * 24 * 60 * 60 * 1000);
    const where = {
      // Chủ trang quản lý mọi truyện, kể cả truyện do tài khoản cũ đăng.
      ...(principal.permissions.has('admin.users.manage') ? {} : { ownerId: principal.id }),
      OR: [{ deletedAt: null }, { deletedAt: { gte: cutoff } }],
    };
    const [total, rows] = await Promise.all([
      this.prisma.story.count({ where }),
      this.prisma.story.findMany({
        where,
        include: STORY_INCLUDE,
        orderBy: { updatedAt: 'desc' },
        skip,
        take,
      }),
    ]);
    return {
      items: rows.map((row) => this.toDetail(row as StoryRow)),
      page: safePage,
      pageSize: take,
      total,
    };
  }

  async listGenres() {
    const rows = await this.prisma.genre.findMany({ orderBy: { name: 'asc' } });
    return { items: rows.map((g) => ({ id: g.id, name: g.name, slug: g.slug })) };
  }

  async searchTags(q?: string) {
    const query = (q || '').trim();
    const rows = await this.prisma.tag.findMany({
      where: {
        status: 'active',
        ...(query ? { name: { contains: query } } : {}),
      },
      orderBy: { name: 'asc' },
      take: 20,
    });
    return { items: rows.map((t) => ({ id: t.id, name: t.name, slug: t.slug })) };
  }

  private assertEnum<T extends string>(value: unknown, allowed: readonly T[], field: string, label: string): T | undefined {
    if (value == null) return undefined;
    if (typeof value !== 'string' || !allowed.includes(value as T)) {
      this.fail(`${label} không hợp lệ.`, [{ field, code: 'INVALID', message: `${label} không hợp lệ.` }]);
    }
    return value as T;
  }

  async create(
    principal: Principal,
    body: Record<string, unknown>,
    idempotencyKey?: string,
  ) {
    Policy.assert(principal, 'story.create');
    const hash = createHash('sha256').update(JSON.stringify(body ?? {})).digest('hex');
    if (idempotencyKey) {
      const existing = await this.prisma.idempotencyRecord.findUnique({
        where: { userId_key: { userId: principal.id, key: idempotencyKey } },
      });
      if (existing) {
        if (existing.requestHash !== hash) {
          throw problem(
            409,
            'CONFLICT_IDEMPOTENCY',
            'Idempotency Conflict',
            'Khóa Idempotency-Key đã dùng cho nội dung khác.',
          );
        }
        return JSON.parse(existing.responseJson);
      }
    }

    const title = validateTitle(body?.title);
    if (title.error) this.fail(title.error.message, [title.error]);
    const summary = validateSummary(body?.summary ?? body?.description);
    if (summary.error) this.fail(summary.error.message, [summary.error]);
    const tags = validateTags(body?.tags);
    if (tags.error) this.fail(tags.error.message, [tags.error]);
    const genreId = typeof body?.primaryGenreId === 'string' ? body.primaryGenreId : '';
    if (!genreId) {
      this.fail('Cần chọn một thể loại chính.', [
        { field: 'primaryGenreId', code: 'REQUIRED', message: 'Cần chọn một thể loại chính.' },
      ]);
    }
    const genre = await this.prisma.genre.findUnique({ where: { id: genreId } });
    if (!genre) {
      this.fail('Thể loại không có trong danh mục.', [
        { field: 'primaryGenreId', code: 'INVALID', message: 'Thể loại không có trong danh mục.' },
      ]);
    }
    const language = this.assertEnum(body?.language ?? 'vi', LANGUAGES, 'language', 'Ngôn ngữ')!;
    const downloadPolicy = this.assertEnum(body?.downloadPolicy ?? 'none', DOWNLOAD_POLICIES, 'downloadPolicy', 'Quyền tải')!;
    const slug = await this.allocateSlug(title.value!, typeof body?.slug === 'string' ? body.slug : undefined);
    const tagIds = await this.ensureTags(tags.value);

    const created = await this.prisma.story.create({
      data: {
        id: newId(),
        ownerId: principal.id,
        title: title.value!,
        slug,
        summary: summary.value,
        language,
        primaryGenreId: genreId,
        status: 'draft',
        visibility: 'private',
        downloadPolicy,
        tags: { create: tagIds.map((tagId) => ({ tagId })) },
      },
      include: STORY_INCLUDE,
    });
    const dto = this.toDetail(created as StoryRow);
    if (idempotencyKey) {
      await this.prisma.idempotencyRecord.create({
        data: {
          id: newId(),
          userId: principal.id,
          key: idempotencyKey,
          requestHash: hash,
          statusCode: 201,
          responseJson: JSON.stringify(dto),
        },
      });
    }
    return dto;
  }

  private async ensureTags(names: string[]) {
    const ids: string[] = [];
    for (const name of names) {
      const slug = slugifyTitle(name);
      const existing = await this.prisma.tag.findFirst({
        where: { OR: [{ slug }, { name }] },
      });
      if (existing) {
        if (existing.status !== 'active') {
          this.fail(`Tag "${name}" chưa được duyệt.`, [
            { field: 'tags', code: 'INVALID', message: `Tag "${name}" chưa được duyệt.` },
          ]);
        }
        ids.push(existing.id);
        continue;
      }
      const created = await this.prisma.tag.create({
        data: { id: newId(), name, slug },
      });
      ids.push(created.id);
    }
    return ids;
  }

  private async loadWritable(principal: Principal, slug: string) {
    const story = await this.prisma.story.findUnique({ where: { slug }, include: STORY_INCLUDE });
    if (!story || (story.deletedAt && !isWithinRestoreWindow(story.deletedAt))) {
      throw problem(404, 'NOT_FOUND', 'Not Found', 'Không tìm thấy truyện.');
    }
    Policy.assert(principal, 'story.update', {
      type: 'story',
      id: story.id,
      ownerId: story.ownerId,
    });
    return story as StoryRow;
  }

  async update(principal: Principal, slug: string, body: Record<string, unknown>, expectedVersion: number | null) {
    if (expectedVersion == null) {
      this.fail('Thiếu phiên bản truyện (If-Match hoặc version).', [
        { field: 'version', code: 'REQUIRED', message: 'Thiếu phiên bản truyện.' },
      ]);
    }
    const story = await this.loadWritable(principal, slug);
    if (story.deletedAt) {
      this.fail('Truyện đã xóa mềm. Hãy khôi phục trước khi sửa.', [
        { field: 'slug', code: 'INVALID', message: 'Truyện đã xóa mềm.' },
      ]);
    }
    if (story.version !== expectedVersion) {
      throw problem(409, 'CONFLICT_VERSION', 'Conflict', 'Truyện vừa được người khác sửa. Hãy tải lại.', undefined, {
        current: this.toDetail(story),
      });
    }

    const data: Record<string, unknown> = {};
    if (body.title !== undefined) {
      const title = validateTitle(body.title);
      if (title.error) this.fail(title.error.message, [title.error]);
      data.title = title.value;
    }
    if (body.summary !== undefined || body.description !== undefined) {
      const summary = validateSummary(body.summary ?? body.description);
      if (summary.error) this.fail(summary.error.message, [summary.error]);
      data.summary = summary.value;
    }
    if (body.slug !== undefined) {
      if (typeof body.slug !== 'string') {
        this.fail('Slug không hợp lệ.', [{ field: 'slug', code: 'INVALID', message: 'Slug không hợp lệ.' }]);
      }
      data.slug = await this.allocateSlug(String(data.title || story.title), body.slug, story.id);
    }
    if (body.primaryGenreId !== undefined) {
      const genre = await this.prisma.genre.findUnique({ where: { id: String(body.primaryGenreId) } });
      if (!genre) {
        this.fail('Thể loại không có trong danh mục.', [
          { field: 'primaryGenreId', code: 'INVALID', message: 'Thể loại không có trong danh mục.' },
        ]);
      }
      data.primaryGenreId = genre.id;
    }
    if (body.language !== undefined) {
      data.language = this.assertEnum(body.language, LANGUAGES, 'language', 'Ngôn ngữ');
    }
    if (body.downloadPolicy !== undefined) {
      data.downloadPolicy = this.assertEnum(body.downloadPolicy, DOWNLOAD_POLICIES, 'downloadPolicy', 'Quyền tải');
    }
    if (body.licenseType !== undefined) {
      data.licenseType = this.assertEnum(body.licenseType, LICENSES, 'licenseType', 'Giấy phép');
    }
    if (body.status !== undefined) {
      const next = this.assertEnum(body.status, AUTHOR_STATUSES, 'status', 'Trạng thái');
      if (next === 'completed' && story.status !== 'completed' && body.confirmCompleted !== true) {
        this.fail('Chuyển sang Hoàn thành cần xác nhận.', [
          { field: 'status', code: 'INVALID', message: 'Chuyển sang Hoàn thành cần xác nhận.' },
        ]);
      }
      data.status = next;
    }
    if (body.visibility !== undefined) {
      data.visibility = this.assertEnum(body.visibility, VISIBILITIES, 'visibility', 'Hiển thị');
    }

    const nextVisibility = (data.visibility as string) || story.visibility;
    const nextStatus = (data.status as string) || story.status;
    // Reload cover paths from DB — cover is uploaded on a separate endpoint and
    // must not rely on the PATCH body (which never carries coverCardPath).
    const coverFresh = await this.prisma.story.findUnique({
      where: { id: story.id },
      select: { coverCardPath: true, coverThumbPath: true, coverHeaderPath: true },
    });
    const blocker = publishBlockers({
      visibility: nextVisibility,
      hasCover: storyHasCover(coverFresh || story),
      publishedChapters: this.publishedCount(story),
      status: nextStatus,
    });
    if (blocker) this.fail(blocker.message, [blocker]);

    if (nextVisibility === 'public' && !story.publishedAt) {
      data.publishedAt = new Date();
    }

    let tagIds: string[] | null = null;
    if (body.tags !== undefined) {
      const tags = validateTags(body.tags);
      if (tags.error) this.fail(tags.error.message, [tags.error]);
      tagIds = await this.ensureTags(tags.value);
    }

    const changed = await this.prisma.$transaction(async (tx) => {
      const result = await tx.story.updateMany({
        where: { id: story.id, version: expectedVersion!, deletedAt: null },
        data: { ...(data as object), version: { increment: 1 } },
      });
      if (result.count !== 1) return null;
      if (tagIds) {
        await tx.storyTag.deleteMany({ where: { storyId: story.id } });
        if (tagIds.length) {
          await tx.storyTag.createMany({ data: tagIds.map((tagId) => ({ storyId: story.id, tagId })) });
        }
      }
      return tx.story.findUnique({ where: { id: story.id }, include: STORY_INCLUDE });
    });

    if (!changed) {
      const current = await this.prisma.story.findUnique({ where: { id: story.id }, include: STORY_INCLUDE });
      throw problem(409, 'CONFLICT_VERSION', 'Conflict', 'Truyện vừa được người khác sửa. Hãy tải lại.', undefined, {
        current: current ? this.toDetail(current as StoryRow) : null,
      });
    }
    return this.toDetail(changed as StoryRow);
  }

  async takedown(principal: Principal, slug: string) {
    const story = await this.prisma.story.findUnique({ where: { slug }, include: STORY_INCLUDE });
    if (!story || story.deletedAt) {
      throw problem(404, 'NOT_FOUND', 'Not Found', 'Không tìm thấy truyện.');
    }
    if (!this.isStaff(principal)) {
      throw problem(403, 'FORBIDDEN', 'Forbidden', 'Bạn không có quyền gỡ truyện.');
    }
    Policy.assert(principal, 'story.update', { type: 'story', id: story.id, ownerId: story.ownerId });
    await this.prisma.story.update({
      where: { id: story.id },
      data: { status: 'taken_down', visibility: 'hidden', version: { increment: 1 } },
    });
    const fresh = await this.prisma.story.findUnique({ where: { id: story.id }, include: STORY_INCLUDE });
    return this.toDetail(fresh as StoryRow);
  }

  async softDelete(principal: Principal, slug: string) {
    const story = await this.prisma.story.findUnique({ where: { slug } });
    if (!story || story.deletedAt) {
      throw problem(404, 'NOT_FOUND', 'Not Found', 'Không tìm thấy truyện.');
    }
    Policy.assert(principal, 'story.delete', { type: 'story', id: story.id, ownerId: story.ownerId });
    await this.prisma.story.update({
      where: { id: story.id },
      data: { deletedAt: new Date(), visibility: 'hidden', version: { increment: 1 } },
    });
    return { ok: true, restoreDays: RESTORE_DAYS };
  }

  async restore(principal: Principal, slug: string) {
    await this.purgeExpired();
    const story = await this.prisma.story.findUnique({ where: { slug }, include: STORY_INCLUDE });
    if (!story || !story.deletedAt) {
      throw problem(404, 'NOT_FOUND', 'Not Found', 'Không có truyện đã xóa để khôi phục.');
    }
    Policy.assert(principal, 'story.delete', { type: 'story', id: story.id, ownerId: story.ownerId });
    if (!isWithinRestoreWindow(story.deletedAt)) {
      throw problem(409, 'CONFLICT_VERSION', 'Conflict', `Đã quá ${RESTORE_DAYS} ngày, không khôi phục được.`);
    }
    await this.prisma.story.update({
      where: { id: story.id },
      data: { deletedAt: null, visibility: 'private', version: { increment: 1 } },
    });
    const fresh = await this.prisma.story.findUnique({ where: { id: story.id }, include: STORY_INCLUDE });
    return this.toDetail(fresh as StoryRow);
  }

  async saveCover(principal: Principal, slug: string, file: { buffer: Buffer; size: number } | undefined) {
    const story = await this.loadWritable(principal, slug);
    if (story.deletedAt) {
      this.fail('Truyện đã xóa, không tải ảnh bìa.', [
        { field: 'cover', code: 'INVALID', message: 'Truyện đã xóa.' },
      ]);
    }
    if (!file?.buffer?.length) {
      this.fail('Thiếu ảnh bìa.', [{ field: 'cover', code: 'REQUIRED', message: 'Thiếu ảnh bìa.' }]);
    }
    if (file!.size > COVER_MAX_BYTES) {
      throw problem(413, 'PAYLOAD_TOO_LARGE', 'Payload Too Large', 'Ảnh bìa tối đa 10MB.');
    }
    const detected = await fromBuffer(file!.buffer);
    let meta: { width?: number; height?: number; format?: string };
    try {
      meta = await sharp(file!.buffer, { failOn: 'error' }).metadata();
    } catch {
      throw problem(415, 'UNSUPPORTED_MEDIA', 'Unsupported Media', 'Không đọc được ảnh bìa. Chỉ nhận JPEG, PNG hoặc WebP.');
    }
    const format = (meta.format || detected?.mime || '').toString().replace('image/', '');
    const okFormat =
      ['jpeg', 'jpg', 'png', 'webp'].includes(format) ||
      !!(detected && ['image/jpeg', 'image/png', 'image/webp'].includes(detected.mime));
    if (!okFormat) {
      throw problem(415, 'UNSUPPORTED_MEDIA', 'Unsupported Media', 'Chỉ nhận ảnh JPEG, PNG hoặc WebP.');
    }
    if (!(meta.width && meta.height)) {
      this.fail('Không đọc được kích thước ảnh bìa.', [
        { field: 'cover', code: 'INVALID', message: 'Không đọc được kích thước ảnh bìa.' },
      ]);
    }
    // Always normalize to 2:3 master, then derive variants — do not reject off-ratio uploads.
    const master = await sharp(file!.buffer, { failOn: 'error' })
      .rotate()
      .resize(600, 900, { fit: 'cover', position: 'centre' })
      .jpeg({ quality: 90 })
      .toBuffer();
    if (!coverRatioOk(600, 900)) {
      this.fail('Không chuẩn hóa được ảnh bìa 2:3.', [
        { field: 'cover', code: 'INVALID', message: 'Không chuẩn hóa được ảnh bìa 2:3.' },
      ]);
    }
    const dir = path.join(this.uploadRoot(), 'covers', story.id);
    fs.mkdirSync(dir, { recursive: true });
    const variants = [
      { name: 'thumb.webp', w: 120, h: 180, field: 'coverThumbPath' },
      { name: 'card.webp', w: 240, h: 360, field: 'coverCardPath' },
      { name: 'header.webp', w: 480, h: 720, field: 'coverHeaderPath' },
    ] as const;
    const data: Record<string, string | number> = { version: story.version + 1 };
    for (const variant of variants) {
      const abs = path.join(dir, variant.name);
      await sharp(master).resize(variant.w, variant.h, { fit: 'cover' }).webp({ quality: 80 }).toFile(abs);
      data[variant.field] = `covers/${story.id}/${variant.name}`;
    }
    await this.prisma.story.update({ where: { id: story.id }, data: data as never });
    const fresh = await this.prisma.story.findUnique({ where: { id: story.id }, include: STORY_INCLUDE });
    if (!fresh || !storyHasCover(fresh)) {
      this.fail('Ảnh bìa chưa lưu được vào cơ sở dữ liệu. Thử lại.', [
        { field: 'cover', code: 'INVALID', message: 'Ảnh bìa chưa lưu được.' },
      ]);
    }
    return this.toDetail(fresh as StoryRow);
  }
}
