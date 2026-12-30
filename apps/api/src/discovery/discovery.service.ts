import { createHash } from 'crypto';
import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma.service';
import { cardSummary } from '../catalog/story.rules';
import { problem } from '../common/problem';
import {
  HOME_SECTION_LIMIT,
  TRENDING_WINDOW_MS,
  HomeCandidate,
  lastPublishedAt,
  pickNewStories,
  pickRecentlyUpdated,
  pickTrending,
} from './home.rules';

type ChapterRow = { id?: string; status: string; publishedAt: Date | null; number: number; deletedAt?: Date | null };

type StoryRow = HomeCandidate & {
  slug: string;
  title: string;
  summary: string;
  coverCardPath: string | null;
  coverHeaderPath: string | null;
  coverThumbPath: string | null;
  updatedAt: Date;
  genre: { name: string; slug: string };
  owner: { profile: { displayName: string } | null };
  chapters: ChapterRow[];
};

export type PublicStoryCard = ReturnType<DiscoveryService['toPublicCard']>;

type HomeBody = {
  newStories: PublicStoryCard[];
  trendingStories: PublicStoryCard[];
  recentlyUpdated: PublicStoryCard[];
  genres: { slug: string; name: string }[];
  featuredBanners: { id: string; title: string; imageUrl: string; href: string; alt: string }[];
};

type CacheEntry = { body: HomeBody; etag: string; expires: number };

const PUBLIC_STATUSES = ['ongoing', 'completed', 'hiatus'];

@Injectable()
export class DiscoveryService {
  private cache: CacheEntry | null = null;

  constructor(private readonly prisma: PrismaService) {}

  clearCache() {
    this.cache = null;
  }

  private coverUrl(rel: string | null) {
    return rel ? `/api/v1/uploads/${rel}` : null;
  }

  toPublicCard(story: StoryRow) {
    const card = this.coverUrl(story.coverCardPath || story.coverThumbPath);
    const thumb = this.coverUrl(story.coverThumbPath);
    const header = this.coverUrl(story.coverHeaderPath);
    const sources = [thumb, card, header].filter((url, index, all): url is string => {
      return !!url && all.indexOf(url) === index;
    });
    const published = story.chapters
      .filter((chapter) => chapter.status === 'published' && chapter.publishedAt)
      .sort((a, b) => (b.publishedAt as Date).getTime() - (a.publishedAt as Date).getTime());
    return {
      id: story.id,
      slug: story.slug,
      title: story.title,
      description: cardSummary(story.summary),
      coverUrl: card,
      coverSrcSet: sources.length ? sources.map((url, index) => `${url} ${(index + 1) * 240}w`).join(', ') : null,
      status: story.status,
      authorDisplayName: story.owner.profile?.displayName || 'Tác giả',
      genre: { slug: story.genre.slug, name: story.genre.name },
      updatedAt: story.updatedAt.toISOString(),
      publishedAt: story.publishedAt ? story.publishedAt.toISOString() : null,
      lastChapterPublishedAt: story.lastChapterPublishedAt
        ? story.lastChapterPublishedAt.toISOString()
        : null,
      publishedChapterCount: published.length,
      lastChapterNumber: published[0]?.number ?? null,
    };
  }

  private async loadCandidates(): Promise<StoryRow[]> {
    const rows = await this.prisma.story.findMany({
      where: {
        deletedAt: null,
        visibility: 'public',
        publishedAt: { not: null },
        status: { in: PUBLIC_STATUSES },
      },
      include: {
        genre: true,
        owner: { include: { profile: true } },
        chapters: { select: { status: true, publishedAt: true, number: true } },
      },
    });
    return rows.map((row) => ({
      id: row.id,
      slug: row.slug,
      title: row.title,
      summary: row.summary,
      coverCardPath: row.coverCardPath,
      coverHeaderPath: row.coverHeaderPath,
      coverThumbPath: row.coverThumbPath,
      updatedAt: row.updatedAt,
      publishedAt: row.publishedAt,
      status: row.status,
      visibility: row.visibility,
      deletedAt: row.deletedAt,
      genre: row.genre,
      owner: row.owner,
      chapters: row.chapters,
      lastChapterPublishedAt: lastPublishedAt(row.chapters),
    }));
  }

  private async readCounts(now: Date): Promise<Map<string, number>> {
    const since = new Date(now.getTime() - TRENDING_WINDOW_MS);
    const grouped = await this.prisma.storyReadEvent.groupBy({
      by: ['storyId'],
      where: { readAt: { gte: since } },
      _count: { _all: true },
    });
    return new Map(grouped.map((row) => [row.storyId, row._count._all]));
  }

  async buildHome(now = new Date()): Promise<HomeBody> {
    const [candidates, counts, genres, banners] = await Promise.all([
      this.loadCandidates(),
      this.readCounts(now),
      this.prisma.genre.findMany({ orderBy: { name: 'asc' } }),
      this.prisma.featuredBanner.findMany({
        where: {
          active: true,
          AND: [
            { OR: [{ startsAt: null }, { startsAt: { lte: now } }] },
            { OR: [{ endsAt: null }, { endsAt: { gte: now } }] },
          ],
        },
        orderBy: { sortOrder: 'asc' },
      }),
    ]);
    const newStories = pickNewStories(candidates);
    const trendingStories = pickTrending(candidates, counts);
    const recentlyUpdated = pickRecentlyUpdated(candidates);
    return {
      newStories: newStories.map((story) => this.toPublicCard(story)),
      trendingStories: trendingStories.map((story) => this.toPublicCard(story)),
      recentlyUpdated: recentlyUpdated.map((story) => this.toPublicCard(story)),
      genres: candidates.length ? genres.map((genre) => ({ slug: genre.slug, name: genre.name })) : [],
      featuredBanners: banners.map((banner) => ({
        id: banner.id,
        title: banner.title,
        imageUrl: banner.imageUrl.startsWith('/') ? banner.imageUrl : `/api/v1/uploads/${banner.imageUrl}`,
        href: banner.href,
        alt: banner.alt,
      })),
    };
  }

  async home(ifNoneMatch?: string, now = new Date()) {
    const hit = this.cache;
    if (hit && hit.expires > now.getTime()) {
      return { etag: hit.etag, notModified: ifNoneMatch === hit.etag, body: hit.body };
    }
    const body = await this.buildHome(now);
    const etag = `"${createHash('sha1').update(JSON.stringify(body)).digest('hex')}"`;
    this.cache = { body, etag, expires: now.getTime() + 30_000 };
    return { etag, notModified: ifNoneMatch === etag, body };
  }

  async section(name: string) {
    if (name !== 'new' && name !== 'trending' && name !== 'recent') {
      throw problem(400, 'VALIDATION_FAILED', 'Validation Failed', 'Khối danh sách không hợp lệ.', [
        { field: 'section', code: 'INVALID', message: 'Chỉ nhận new, trending hoặc recent.' },
      ]);
    }
    const payload = await this.home();
    const items = {
      new: payload.body.newStories,
      trending: payload.body.trendingStories,
      recent: payload.body.recentlyUpdated,
    }[name];
    return { section: name, items, limit: HOME_SECTION_LIMIT };
  }

  async searchStories(rawQuery: string) {
    const query = foldText(rawQuery).trim();
    if (!query) {
      throw problem(400, 'VALIDATION_FAILED', 'Validation Failed', 'Nhập từ khóa để tìm.', [
        { field: 'q', code: 'REQUIRED', message: 'Từ khóa là bắt buộc.' },
      ]);
    }
    const candidates = await this.loadCandidates();
    const visible = candidates.filter((story) =>
      foldText(
        `${story.title} ${story.summary} ${story.owner.profile?.displayName || ''} ${story.genre.name}`,
      ).includes(query),
    );
    return {
      items: visible.slice(0, 24).map((story) => this.toPublicCard(story)),
      nextCursor: null,
    };
  }

  async continueReading(userId: string) {
    const rows = await this.prisma.readingProgress.findMany({
      where: { userId },
      orderBy: { updatedAt: 'desc' },
      include: {
        story: {
          include: {
            genre: true,
            owner: { include: { profile: true } },
            chapters: { select: { id: true, status: true, publishedAt: true, number: true, deletedAt: true } },
          },
        },
      },
    });
    const items = [];
    for (const row of rows) {
      const story = row.story;
      const candidate: StoryRow = {
        id: story.id,
        slug: story.slug,
        title: story.title,
        summary: story.summary,
        coverCardPath: story.coverCardPath,
        coverHeaderPath: story.coverHeaderPath,
        coverThumbPath: story.coverThumbPath,
        updatedAt: story.updatedAt,
        publishedAt: story.publishedAt,
        status: story.status,
        visibility: story.visibility,
        deletedAt: story.deletedAt,
        genre: story.genre,
        owner: story.owner,
        chapters: story.chapters,
        lastChapterPublishedAt: lastPublishedAt(story.chapters),
      };
      if (story.deletedAt || story.visibility !== 'public' || !story.publishedAt) continue;
      if (!['ongoing', 'completed', 'hiatus'].includes(story.status)) continue;
      const chapterLive = story.chapters.some((chapter) => {
        if (chapter.status !== 'published' || chapter.deletedAt) return false;
        if (row.chapterId) return chapter.id === row.chapterId;
        return chapter.number === row.chapterNumber;
      });
      if (!chapterLive) continue;
      const matched = story.chapters.find((chapter) => (row.chapterId ? chapter.id === row.chapterId : chapter.number === row.chapterNumber));
      items.push({
        story: this.toPublicCard(candidate),
        chapterNumber: matched?.number || row.chapterNumber,
        blockId: row.blockId || null,
        position: row.scrollFallback || row.position,
        updatedAt: (row.clientUpdatedAt || row.updatedAt).toISOString(),
      });
    }
    return { items: items.slice(0, HOME_SECTION_LIMIT) };
  }
}

function foldText(value: string): string {
  return value
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .replace(/đ/gi, 'd')
    .toLowerCase();
}
