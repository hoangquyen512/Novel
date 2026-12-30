import { PrismaClient } from '@prisma/client';
import * as fs from 'fs';
import * as path from 'path';
import sharp from 'sharp';
import { ulid } from 'ulid';
import { seedBase } from './seed-base';
import { seedHome } from './seed-home';

const prisma = new PrismaClient();

async function main() {
  const { roles, genreIds } = await seedBase(prisma);

  // Tài khoản mẫu chỉ để đứng tên truyện mẫu, không đăng nhập được.
  const demos = [
    {
      email: 'reader@qincomic.local',
      displayName: 'DocGiaDemo',
      roles: ['reader'] as const,
      verified: true,
    },
    {
      email: 'author@qincomic.local',
      displayName: 'TacGiaDemo',
      roles: ['reader', 'author'] as const,
      verified: true,
      author: true,
    },
    {
      email: 'mod@qincomic.local',
      displayName: 'KiemDuyetDemo',
      roles: ['reader', 'moderator'] as const,
      verified: true,
    },
    {
      email: 'admin@qincomic.local',
      displayName: 'QuanTriDemo',
      roles: ['reader', 'admin'] as const,
      verified: true,
    },
  ];

  for (const d of demos) {
    const emailNormalized = d.email.toLowerCase();
    let user = await prisma.user.findUnique({ where: { emailNormalized } });
    if (!user) {
      const id = ulid();
      user = await prisma.user.create({
        data: {
          id,
          email: d.email,
          emailNormalized,
          emailVerifiedAt: d.verified ? new Date() : null,
          status: 'active',
          profile: {
            create: {
              displayName: d.displayName,
              bio: `Hồ sơ seed ${d.displayName}`,
              authorEnabledAt: d.author ? new Date() : null,
              authorTosVersion: d.author ? '2026-09-24' : null,
            },
          },
        },
      });
    }

    for (const roleCode of d.roles) {
      const role = roles[roleCode];
      await prisma.userRole.upsert({
        where: { userId_roleId: { userId: user.id, roleId: role.id } },
        create: { userId: user.id, roleId: role.id },
        update: {},
      });
    }

    if (d.author) {
      const existing = await prisma.authorAgreement.findFirst({
        where: { userId: user.id, termsVersion: '2026-09-24' },
      });
      if (!existing) {
        await prisma.authorAgreement.create({
          data: {
            id: ulid(),
            userId: user.id,
            termsVersion: '2026-09-24',
            ipAddress: '127.0.0.1',
          },
        });
      }
    }
  }

  const author2Email = 'author2@qincomic.local';
  let author2 = await prisma.user.findUnique({ where: { emailNormalized: author2Email } });
  if (!author2) {
    author2 = await prisma.user.create({
      data: {
        id: ulid(),
        email: author2Email,
        emailNormalized: author2Email,
        emailVerifiedAt: new Date(),
        status: 'active',
        profile: {
          create: {
            displayName: 'TacGiaKhac',
            bio: 'Tác giả khác, dùng để kiểm tra quyền sở hữu',
            authorEnabledAt: new Date(),
            authorTosVersion: '2026-09-24',
          },
        },
      },
    });
  }
  for (const roleCode of ['reader', 'author'] as const) {
    const role = roles[roleCode];
    await prisma.userRole.upsert({
      where: { userId_roleId: { userId: author2.id, roleId: role.id } },
      create: { userId: author2.id, roleId: role.id },
      update: {},
    });
  }

  const tagSeeds = [
    ['tu tiên', 'tu-tien'],
    ['học đường', 'hoc-duong'],
    ['hài hước', 'hai-huoc'],
  ] as const;
  for (const [name, slug] of tagSeeds) {
    const found = await prisma.tag.findUnique({ where: { slug } });
    if (!found) await prisma.tag.create({ data: { id: ulid(), name, slug, status: 'active' } });
  }

  const author = await prisma.user.findUniqueOrThrow({ where: { emailNormalized: 'author@qincomic.local' } });
  const daysAgo = (n: number) => new Date(Date.now() - n * 24 * 60 * 60 * 1000);
  const storySeeds: {
    slug: string;
    title: string;
    summary: string;
    genre: string;
    status: string;
    visibility: string;
    downloadPolicy?: string;
    published?: boolean;
    deletedDays?: number;
  }[] = [
    {
      slug: 'gio-mat-bien',
      title: 'Gió mát biển',
      summary: 'Một câu chuyện đời thường bên bờ biển.',
      genre: 'hien-dai',
      status: 'ongoing',
      visibility: 'public',
      published: true,
    },
    {
      slug: 'dem-cuoi-cung',
      title: 'Đêm cuối cùng',
      summary: 'Ngôn tình đã hoàn thành. Kết thúc được tác giả xác nhận, không tự động theo số chương.',
      genre: 'hien-dai',
      status: 'completed',
      visibility: 'public',
      published: true,
    },
    {
      slug: 'mua-he-ngung',
      title: 'Mùa hè ngưng',
      summary: 'Bộ truyện tạm ngưng. Vẫn đọc được và mang nhãn cảnh báo.',
      genre: 'hien-dai',
      status: 'hiatus',
      visibility: 'public',
      published: true,
    },
    {
      slug: 'nhat-ky-rieng',
      title: 'Nhật ký riêng',
      summary: 'Chỉ chủ truyện xem được.',
      genre: 'hien-dai',
      status: 'ongoing',
      visibility: 'private',
      published: true,
    },
    {
      slug: 'duong-chi-link',
      title: 'Đường chỉ link',
      summary: 'Không xuất hiện ở khám phá. Ai có đường dẫn đều đọc được.',
      genre: 'co-trang',
      status: 'ongoing',
      visibility: 'unlisted',
      published: true,
    },
    {
      slug: 'bong-toi-sau',
      title: 'Bóng tối sâu',
      summary: 'Truyện kinh dị trong một ngôi nhà không có cửa sổ.',
      genre: 'hien-dai',
      status: 'ongoing',
      visibility: 'public',
      published: true,
    },
    {
      slug: 'truyen-da-an',
      title: 'Truyện đã ẩn',
      summary: 'Tác giả chủ động ẩn. Không xuất hiện công khai, tác giả vẫn xem được.',
      genre: 'hien-dai',
      status: 'ongoing',
      visibility: 'hidden',
      published: true,
    },
    {
      slug: 'ban-nhap-moi',
      title: 'Bản nháp mới',
      summary: 'Chưa có chương đã đăng và chưa ảnh bìa, không thể công khai.',
      genre: 'co-trang',
      status: 'draft',
      visibility: 'private',
      downloadPolicy: 'none',
    },
    {
      slug: 'da-xoa-mem',
      title: 'Đã xóa mềm',
      summary: 'Xóa mềm còn trong hạn 30 ngày.',
      genre: 'hien-dai',
      status: 'ongoing',
      visibility: 'hidden',
      published: true,
      deletedDays: 5,
    },
  ];

  const uploadRoot = path.resolve(process.env.UPLOAD_DIR || './uploads');

  for (const spec of storySeeds) {
    const existing = await prisma.story.findUnique({ where: { slug: spec.slug } });
    if (existing) continue;
    const id = ulid();
    const coverDir = path.join(uploadRoot, 'covers', id);
    fs.mkdirSync(coverDir, { recursive: true });
    const png = await sharp({
      create: { width: 600, height: 900, channels: 3, background: { r: 14, g: 116, b: 144 } },
    })
      .png()
      .toBuffer();
    await sharp(png).resize(120, 180).webp().toFile(path.join(coverDir, 'thumb.webp'));
    await sharp(png).resize(240, 360).webp().toFile(path.join(coverDir, 'card.webp'));
    await sharp(png).resize(480, 720).webp().toFile(path.join(coverDir, 'header.webp'));
    const tag = await prisma.tag.findUnique({ where: { slug: 'hoc-duong' } });
    await prisma.story.create({
      data: {
        id,
        ownerId: author.id,
        title: spec.title,
        slug: spec.slug,
        summary: spec.summary,
        language: 'vi',
        primaryGenreId: genreIds[spec.genre],
        status: spec.status,
        visibility: spec.visibility,
        downloadPolicy: spec.downloadPolicy || 'none',
        coverThumbPath: `covers/${id}/thumb.webp`,
        coverCardPath: `covers/${id}/card.webp`,
        coverHeaderPath: `covers/${id}/header.webp`,
        publishedAt: spec.visibility === 'public' ? daysAgo(2) : null,
        deletedAt: spec.deletedDays ? daysAgo(spec.deletedDays) : null,
        tags: tag ? { create: [{ tagId: tag.id }] } : undefined,
        chapters: spec.published
          ? {
              create: [
                {
                  id: ulid(),
                  number: 1,
                  title: 'Chương 1',
                  status: 'published',
                  publishedAt: daysAgo(2),
                },
              ],
            }
          : undefined,
      },
    });
  }

  await seedHome(prisma);

  console.log('Seed OK: roles, permissions, demo users, genres, stories');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
