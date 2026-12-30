import { execFileSync } from 'child_process';
import * as fs from 'fs';
import * as path from 'path';
import * as readline from 'readline/promises';
import { PrismaClient } from '@prisma/client';
import { ulid } from 'ulid';
import { postgresUrl } from '../src/common/database-url';
import { DiskFileStore } from '../src/storage/file-store';
import { OWNER_EMAIL, OWNER_NAME } from '../src/identity/owner';
import { seedBase } from '../prisma/seed-base';
import { postgresSchema } from './postgres-schema';

/**
 * Chép truyện từ máy này lên cơ sở dữ liệu online.
 *   npm run push:online                      truyện đang công khai, chưa có trên mạng
 *   npm run push:online -- --xem             chỉ liệt kê, không chép gì
 *   npm run push:online -- --truyen a,b      chỉ các truyện có slug a, b (kể cả chưa công khai)
 *   npm run push:online -- --dong-y          không hỏi lại
 * Truyện đã có trên mạng luôn được bỏ qua, nên chạy lại nhiều lần không ghi đè gì.
 */
const ROOT = path.join(__dirname, '..');
const GENERATED = path.join(ROOT, 'generated');
const ENV_FILE = path.join(ROOT, '.env.online');

type Db = PrismaClient;

function chunks<T>(rows: T[], size: number): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < rows.length; i += size) out.push(rows.slice(i, i + size));
  return out;
}

function option(name: string): string | undefined {
  const at = process.argv.indexOf(name);
  return at > 0 ? process.argv[at + 1] : undefined;
}

function onlineUrl(): string {
  const text = process.env.ONLINE_DATABASE_URL || (fs.existsSync(ENV_FILE) ? fs.readFileSync(ENV_FILE, 'utf8') : '');
  if (!/postgres(ql)?:\/\//i.test(text)) {
    throw new Error('Chưa có địa chỉ cơ sở dữ liệu online. Tạo file apps/api/.env.online, dán vào đó dòng postgresql://... lấy từ trang Neon.');
  }
  return postgresUrl(text);
}

/** Máy này dùng client SQLite, nên sinh thêm một client PostgreSQL riêng cho phía online. */
function connectOnline(url: string): Db {
  fs.mkdirSync(GENERATED, { recursive: true });
  const schema = path.join(GENERATED, 'online.prisma');
  fs.writeFileSync(schema, postgresSchema().replace('provider = "prisma-client-js"', 'provider = "prisma-client-js"\n  output   = "./online-client"'));
  execFileSync(process.execPath, [require.resolve('prisma/build/index.js'), 'generate', '--schema', schema], { cwd: ROOT, stdio: 'pipe' });
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { PrismaClient: OnlineClient } = require(path.join(GENERATED, 'online-client')) as { PrismaClient: typeof PrismaClient };
  return new OnlineClient({ datasourceUrl: url });
}

async function ownerId(online: Db): Promise<string> {
  const found = await online.user.findUnique({ where: { emailNormalized: OWNER_EMAIL }, select: { id: true } });
  if (found) return found.id;
  const admin = await online.role.findUniqueOrThrow({ where: { code: 'admin' } });
  const created = await online.user.create({
    data: {
      id: ulid(),
      email: OWNER_EMAIL,
      emailNormalized: OWNER_EMAIL,
      status: 'active',
      profile: { create: { displayName: OWNER_NAME, authorEnabledAt: new Date() } },
      roles: { create: { roleId: admin.id } },
    },
  });
  return created.id;
}

async function copyStory(local: Db, online: Db, files: DiskFileStore, storyId: string, owner: string, genreIds: Record<string, string>) {
  const { genre, tags, volumes, chapters, ...story } = await local.story.findUniqueOrThrow({
    where: { id: storyId },
    include: { genre: true, tags: { include: { tag: true } }, volumes: true, chapters: { where: { deletedAt: null }, orderBy: { number: 'asc' } } },
  });
  const chapterIds = chapters.map((chapter) => chapter.id);
  const blocks = (
    await Promise.all(chunks(chapterIds, 200).map((ids) => local.chapterBlock.findMany({ where: { chapterId: { in: ids }, supersededAt: null } })))
  ).flat();

  const paths = new Set([story.coverThumbPath, story.coverCardPath, story.coverHeaderPath].filter((file): file is string => !!file));
  for (const chapter of chapters) {
    for (const match of chapter.contentHtml.matchAll(/\/api\/v1\/uploads\/(chapters\/[\w./-]+)/g)) paths.add(match[1]);
  }
  const stored: { path: string; data: Uint8Array<ArrayBuffer> }[] = [];
  const missing: string[] = [];
  for (const file of paths) {
    const data = await files.read(file);
    if (data) stored.push({ path: file, data: new Uint8Array(data) });
    else missing.push(file);
  }

  const primaryGenreId = genreIds[genre.slug];
  if (!primaryGenreId) throw new Error(`Thể loại "${genre.name}" chưa có trên mạng.`);

  // Một truyện là một giao dịch: đứt mạng giữa chừng thì trên mạng không còn lại truyện dở dang.
  await online.$transaction(
    async (tx) => {
      await tx.story.create({ data: { ...story, ownerId: owner, primaryGenreId } });
      for (const { tag } of tags) {
        const same = await tx.tag.findUnique({ where: { slug: tag.slug } });
        const tagId = same?.id ?? (await tx.tag.create({ data: tag })).id;
        await tx.storyTag.create({ data: { storyId: story.id, tagId } });
      }
      if (volumes.length) await tx.volume.createMany({ data: volumes });
      for (const part of chunks(chapters, 20)) await tx.chapter.createMany({ data: part });
      for (const part of chunks(blocks, 5000)) await tx.chapterBlock.createMany({ data: part });
      for (const file of stored) await tx.storedFile.create({ data: file });
    },
    { maxWait: 30_000, timeout: 15 * 60_000 },
  );
  return { chapters: chapters.length, missing };
}

async function main() {
  const url = onlineUrl();
  const only = option('--truyen')?.split(',').map((slug) => slug.trim()).filter(Boolean);
  const local: Db = new PrismaClient();
  const online = connectOnline(url);
  const files = new DiskFileStore(path.resolve(ROOT, process.env.UPLOAD_DIR || './uploads'));
  try {
    const stories = await local.story.findMany({
      where: { deletedAt: null, ...(only ? { slug: { in: only } } : { visibility: 'public' }) },
      orderBy: { createdAt: 'asc' },
      select: { id: true, slug: true, title: true, _count: { select: { chapters: { where: { deletedAt: null } } } } },
    });
    const unknown = only?.filter((slug) => !stories.some((story) => story.slug === slug)) ?? [];
    if (unknown.length) throw new Error(`Không có truyện: ${unknown.join(', ')}`);
    const there = await online.story
      .findMany({ where: { OR: [{ id: { in: stories.map((s) => s.id) } }, { slug: { in: stories.map((s) => s.slug) } }] }, select: { id: true, slug: true } })
      .catch((error: { code?: string }) => {
        if (error.code === 'P2021') throw new Error('Cơ sở dữ liệu online chưa có bảng. Hãy deploy API lên Render một lần trước, rồi chạy lại.');
        throw error;
      });
    const isThere = (story: { id: string; slug: string }) => there.some((row) => row.id === story.id || row.slug === story.slug);
    const todo = stories.filter((story) => !isThere(story));

    for (const story of stories) console.log(`${isThere(story) ? 'đã có, bỏ qua' : 'sẽ đưa lên    '}  ${story.title} (${story._count.chapters} chương)`);
    if (!todo.length) return console.log('Không có truyện nào cần đưa lên.');
    if (process.argv.includes('--xem')) return;
    if (!process.argv.includes('--dong-y')) {
      const ask = readline.createInterface({ input: process.stdin, output: process.stdout });
      const answer = await ask.question(`\nĐưa ${todo.length} truyện này lên mạng cho mọi người đọc? Gõ "co" rồi Enter: `);
      ask.close();
      if (!/^c[oó]$/i.test(answer.trim())) return console.log('Đã dừng, chưa đưa gì lên.');
    }

    const { genreIds } = await seedBase(online);
    const owner = await ownerId(online);
    for (const [index, story] of todo.entries()) {
      const started = Date.now();
      const done = await copyStory(local, online, files, story.id, owner, genreIds);
      console.log(`[${index + 1}/${todo.length}] ${story.title}: ${done.chapters} chương, ${Math.round((Date.now() - started) / 1000)} giây${done.missing.length ? `, thiếu ảnh: ${done.missing.join(', ')}` : ''}`);
    }
    console.log('Xong.');
  } finally {
    await local.$disconnect();
    await online.$disconnect();
  }
}

main().catch((error) => {
  console.error(`\nLỗi: ${error instanceof Error ? error.message : error}`);
  process.exit(1);
});
