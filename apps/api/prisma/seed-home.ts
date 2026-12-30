import { PrismaClient } from '@prisma/client';
import * as fs from 'fs';
import * as path from 'path';
import sharp from 'sharp';
import { ulid } from 'ulid';
import { docToHtml, wordCount, type ChapterDoc } from '../src/catalog/chapter.rules';
import { withBlockIds, writeBlockProjection } from '../src/catalog/block.rules';

const hoursAgo = (n: number) => new Date(Date.now() - n * 60 * 60 * 1000);

async function fillChapter(prisma: PrismaClient, chapterId: string, paragraphs: string[]) {
  const incoming: ChapterDoc = {
    type: 'doc',
    content: paragraphs.map((text) => ({ type: 'paragraph', content: [{ type: 'text', text }] })),
  };
  const current = await prisma.chapter.findUnique({ where: { id: chapterId } });
  const prepared = withBlockIds(current?.contentJson, incoming, ulid);
  await prisma.chapter.update({
    where: { id: chapterId },
    data: {
      contentJson: JSON.stringify(prepared.doc),
      contentHtml: docToHtml(prepared.doc),
      wordCount: wordCount(prepared.doc),
    },
  });
  await writeBlockProjection(prisma, chapterId, prepared.projection);
  return prepared.doc;
}
const daysAgo = (n: number) => new Date(Date.now() - n * 24 * 60 * 60 * 1000);

async function writeCover(uploadRoot: string, id: string, rgb: { r: number; g: number; b: number }) {
  const coverDir = path.join(uploadRoot, 'covers', id);
  fs.mkdirSync(coverDir, { recursive: true });
  const png = await sharp({
    create: { width: 600, height: 900, channels: 3, background: rgb },
  })
    .png()
    .toBuffer();
  await sharp(png).resize(120, 180).webp().toFile(path.join(coverDir, 'thumb.webp'));
  await sharp(png).resize(240, 360).webp().toFile(path.join(coverDir, 'card.webp'));
  await sharp(png).resize(480, 720).webp().toFile(path.join(coverDir, 'header.webp'));
  return {
    coverThumbPath: `covers/${id}/thumb.webp`,
    coverCardPath: `covers/${id}/card.webp`,
    coverHeaderPath: `covers/${id}/header.webp`,
  };
}

/** Timing, reads, banners and reading progress for the public home. Safe to run every seed. */
export async function seedHome(prisma: PrismaClient) {
  const uploadRoot = path.resolve(process.env.UPLOAD_DIR || './uploads');
  const author = await prisma.user.findUniqueOrThrow({ where: { emailNormalized: 'author@qincomic.local' } });
  const reader = await prisma.user.findUniqueOrThrow({ where: { emailNormalized: 'reader@qincomic.local' } });
  const genre = await prisma.genre.findUniqueOrThrow({ where: { slug: 'hien-dai' } });

  const old = await prisma.story.findUnique({ where: { slug: 'truyen-cu-hom' } });
  if (!old) {
    const id = ulid();
    const covers = await writeCover(uploadRoot, id, { r: 71, g: 85, b: 105 });
    await prisma.story.create({
      data: {
        id,
        ownerId: author.id,
        title: 'Truyện cũ hôm qua',
        slug: 'truyen-cu-hom',
        summary: 'Đã công khai từ lâu. Lượt đọc nằm ngoài cửa sổ 7 ngày.',
        primaryGenreId: genre.id,
        status: 'ongoing',
        visibility: 'public',
        publishedAt: daysAgo(40),
        createdAt: daysAgo(40),
        ...covers,
        chapters: {
          create: [{ id: ulid(), number: 1, title: 'Hồi trước', status: 'published', publishedAt: daysAgo(20) }],
        },
      },
    });
  }

  const schedule: Record<string, { publishedAt: Date; chapterAt: Date; createdAt?: Date }> = {
    'bong-toi-sau': { publishedAt: hoursAgo(3), chapterAt: hoursAgo(0.5), createdAt: daysAgo(400) },
    'gio-mat-bien': { publishedAt: daysAgo(1), chapterAt: hoursAgo(1) },
    'mua-he-ngung': { publishedAt: daysAgo(5), chapterAt: hoursAgo(0.8) },
    'dem-cuoi-cung': { publishedAt: daysAgo(10), chapterAt: hoursAgo(0.33) },
    'truyen-cu-hom': { publishedAt: daysAgo(40), chapterAt: daysAgo(20) },
  };

  for (const [slug, when] of Object.entries(schedule)) {
    const story = await prisma.story.findUnique({ where: { slug } });
    if (!story) continue;
    await prisma.story.update({
      where: { id: story.id },
      data: {
        publishedAt: when.publishedAt,
        ...(when.createdAt ? { createdAt: when.createdAt } : {}),
      },
    });
    const chapter = await prisma.chapter.findFirst({ where: { storyId: story.id, number: 1 } });
    if (chapter) {
      await prisma.chapter.update({
        where: { id: chapter.id },
        data: { status: 'published', publishedAt: slug === 'gio-mat-bien' ? daysAgo(1) : when.chapterAt },
      });
    }
  }

  const sea = await prisma.story.findUniqueOrThrow({ where: { slug: 'gio-mat-bien' } });
  const chapter2 = await prisma.chapter.findFirst({ where: { storyId: sea.id, number: 2 } });
  if (!chapter2) {
    await prisma.chapter.create({
      data: {
        id: ulid(),
        storyId: sea.id,
        number: 2,
        title: 'Hiên nhà',
        status: 'published',
        publishedAt: hoursAgo(1),
      },
    });
  } else {
    await prisma.chapter.update({
      where: { id: chapter2.id },
      data: { status: 'published', publishedAt: hoursAgo(1), title: 'Hiên nhà' },
    });
  }

  const trackedSlugs = ['bong-toi-sau', 'gio-mat-bien', 'truyen-cu-hom', 'da-xoa-mem'];
  const tracked = await prisma.story.findMany({ where: { slug: { in: trackedSlugs } } });
  const bySlug = new Map(tracked.map((story) => [story.slug, story]));
  await prisma.storyReadEvent.deleteMany({ where: { storyId: { in: tracked.map((story) => story.id) } } });

  const reads: { slug: string; count: number; at: Date }[] = [
    { slug: 'bong-toi-sau', count: 8, at: hoursAgo(5) },
    { slug: 'gio-mat-bien', count: 3, at: hoursAgo(6) },
    { slug: 'truyen-cu-hom', count: 4, at: daysAgo(10) },
  ];
  for (const spec of reads) {
    const story = bySlug.get(spec.slug);
    if (!story) continue;
    await prisma.storyReadEvent.createMany({
      data: Array.from({ length: spec.count }, () => ({
        id: ulid(),
        storyId: story.id,
        readAt: spec.at,
      })),
    });
  }

  const seaChapter1 = await prisma.chapter.findFirst({ where: { storyId: sea.id, number: 1 } });
  const seaChapter2 = await prisma.chapter.findFirst({ where: { storyId: sea.id, number: 2 } });
  const salt = 'Biển nằm phía đông hiên, gió mang vị muối vào từng câu chuyện chiều. ';
  if (seaChapter1) {
    await fillChapter(prisma, seaChapter1.id, [`${salt.repeat(8)} Đây là chương mở đầu của Gió mát biển.`]);
  }
  let marker: { id: string; orderIndex: number } | null = null;
  if (seaChapter2) {
    const doc = await fillChapter(prisma, seaChapter2.id, [
      salt.repeat(10),
      salt.repeat(10),
      salt.repeat(10),
      salt.repeat(8),
      'Câu mốc giữa hiên nhà đứng đúng chỗ này để kiểm tra vị trí đọc của độc giả.',
      salt.repeat(6),
      salt.repeat(6),
    ]);
    const found = doc.content.findIndex(
      (block) => block.type === 'paragraph' && block.content.some((node) => node.text.includes('Câu mốc giữa hiên nhà')),
    );
    const block = doc.content[found];
    if (block?.id) marker = { id: block.id, orderIndex: found };
  }

  const deleted = bySlug.get('da-xoa-mem');
  if (deleted) {
    await prisma.readingProgress.upsert({
      where: { userId_storyId: { userId: reader.id, storyId: deleted.id } },
      create: {
        id: ulid(),
        userId: reader.id,
        storyId: deleted.id,
        chapterNumber: 1,
        position: 0.2,
      },
      update: { chapterNumber: 1, position: 0.2 },
    });
  }
  await prisma.readingProgress.upsert({
    where: { userId_storyId: { userId: reader.id, storyId: sea.id } },
      create: {
        id: ulid(),
        userId: reader.id,
        storyId: sea.id,
        chapterNumber: 2,
        position: 0.42,
        chapterId: seaChapter2?.id || '',
        blockId: marker?.id || '',
        charOffset: 0,
        orderIndex: marker?.orderIndex || 0,
        scrollFallback: 0.42,
        isChapterFinished: false,
        deviceId: 'seed-reader',
        clientUpdatedAt: hoursAgo(1),
      },
      update: {
        chapterNumber: 2,
        position: 0.42,
        chapterId: seaChapter2?.id || '',
        blockId: marker?.id || '',
        charOffset: 0,
        orderIndex: marker?.orderIndex || 0,
        scrollFallback: 0.42,
        isChapterFinished: false,
        deviceId: 'seed-reader',
        clientUpdatedAt: hoursAgo(1),
      },
  });

  const bannerDir = path.join(uploadRoot, 'covers', 'banners');
  fs.mkdirSync(bannerDir, { recursive: true });
  const bannerSvg = Buffer.from(`<svg width="1200" height="450" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <linearGradient id="g" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#FFF6EC"/>
      <stop offset="45%" stop-color="#FFE0C2"/>
      <stop offset="100%" stop-color="#FF7A32"/>
    </linearGradient>
  </defs>
  <rect width="1200" height="450" fill="url(#g)"/>
  <circle cx="980" cy="120" r="160" fill="#FFB088" fill-opacity="0.35"/>
  <circle cx="1080" cy="340" r="120" fill="#E85E25" fill-opacity="0.22"/>
  <text x="72" y="188" font-family="Segoe UI, Be Vietnam Pro, sans-serif" font-size="54" font-weight="700" fill="#5A3026">Tuần lễ truyện biển</text>
  <text x="72" y="250" font-family="Segoe UI, Be Vietnam Pro, sans-serif" font-size="28" fill="#7A5348">Đề cử Gió mát biển trên QinComic</text>
  <rect x="72" y="290" width="220" height="48" rx="24" fill="#FF7A32"/>
  <text x="182" y="322" text-anchor="middle" font-family="Segoe UI, Be Vietnam Pro, sans-serif" font-size="20" font-weight="700" fill="#1C1410">Đọc ngay</text>
</svg>`);
  await sharp(bannerSvg).webp({ quality: 86 }).toFile(path.join(bannerDir, 'tuan-le.webp'));

  const banners = [
    {
      title: 'Tuần lễ truyện biển',
      imageUrl: 'covers/banners/tuan-le.webp',
      href: '/truyen/gio-mat-bien',
      alt: 'Đề cử Gió mát biển',
      sortOrder: 1,
      active: true,
      startsAt: daysAgo(1),
      endsAt: null as Date | null,
    },
    {
      title: 'Banner đã tắt',
      imageUrl: 'covers/banners/tuan-le.webp',
      href: '/truyen/gio-mat-bien',
      alt: 'Banner không được hiện',
      sortOrder: 2,
      active: false,
      startsAt: null as Date | null,
      endsAt: null as Date | null,
    },
  ];
  for (const banner of banners) {
    const found = await prisma.featuredBanner.findFirst({ where: { title: banner.title } });
    if (!found) {
      await prisma.featuredBanner.create({ data: { id: ulid(), ...banner } });
    } else {
      await prisma.featuredBanner.update({ where: { id: found.id }, data: banner });
    }
  }
}
