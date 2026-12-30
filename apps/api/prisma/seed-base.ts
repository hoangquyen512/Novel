import type { PrismaClient } from '@prisma/client';
import { ulid } from 'ulid';

/** Permission codes aligned with docs/api/permission-matrix.md */
const PERMISSIONS: { code: string; description: string }[] = [
  { code: 'auth.register', description: 'Register account' },
  { code: 'auth.login', description: 'Login' },
  { code: 'me.read', description: 'Read own profile' },
  { code: 'me.update', description: 'Update own profile' },
  { code: 'story.create', description: 'Create story' },
  { code: 'story.read_public', description: 'Read public stories' },
  { code: 'story.update', description: 'Update story (ownership applied)' },
  { code: 'story.delete', description: 'Delete story (ownership applied)' },
  { code: 'chapter.read_public', description: 'Read public chapters' },
  { code: 'chapter.draft.write', description: 'Write chapter draft' },
  { code: 'chapter.publish', description: 'Publish chapter' },
  { code: 'library.write', description: 'Library shelf' },
  { code: 'progress.write', description: 'Reading progress' },
  { code: 'search.public', description: 'Public search' },
  { code: 'comment.create', description: 'Create comment' },
  { code: 'vote.cast', description: 'Cast vote' },
  { code: 'follow.write', description: 'Follow' },
  { code: 'report.create', description: 'Create report' },
  { code: 'report.moderate', description: 'Moderate reports' },
  { code: 'job.create', description: 'Create conversion job' },
  { code: 'job.read_own', description: 'Read own jobs' },
  { code: 'admin.users.manage', description: 'Manage users' },
  { code: 'audit.read', description: 'Read audit logs' },
  { code: 'feature_flags.read', description: 'Read feature flags' },
  { code: 'admin.catalog.manage', description: 'Manage genres/tags/banners' },
  { code: 'author.dashboard', description: 'Author dashboard' },
];

const ROLE_PERMS: Record<string, string[]> = {
  reader: [
    'auth.login',
    'me.read',
    'me.update',
    'story.read_public',
    'chapter.read_public',
    'library.write',
    'progress.write',
    'search.public',
    'comment.create',
    'vote.cast',
    'follow.write',
    'report.create',
    'job.create',
    'job.read_own',
    'feature_flags.read',
  ],
  author: [
    'auth.login',
    'me.read',
    'me.update',
    'story.create',
    'story.read_public',
    'story.update',
    'story.delete',
    'chapter.read_public',
    'chapter.draft.write',
    'chapter.publish',
    'library.write',
    'progress.write',
    'search.public',
    'comment.create',
    'vote.cast',
    'follow.write',
    'report.create',
    'job.create',
    'job.read_own',
    'feature_flags.read',
    'author.dashboard',
  ],
  moderator: [
    'auth.login',
    'me.read',
    'me.update',
    'story.create',
    'story.read_public',
    'story.update',
    'story.delete',
    'chapter.read_public',
    'library.write',
    'progress.write',
    'search.public',
    'comment.create',
    'vote.cast',
    'follow.write',
    'report.create',
    'report.moderate',
    'job.create',
    'job.read_own',
    'audit.read',
    'feature_flags.read',
  ],
  admin: PERMISSIONS.map((p) => p.code).filter((c) => c !== 'auth.register'),
};

async function upsertRole(prisma: PrismaClient, code: string, name: string) {
  const existing = await prisma.role.findUnique({ where: { code } });
  if (existing) return existing;
  return prisma.role.create({ data: { id: ulid(), code, name } });
}

/** Dữ liệu API không chạy được nếu thiếu: quyền, vai trò, thể loại. Chạy lại nhiều lần không sao. */
export async function seedBase(prisma: PrismaClient) {
  for (const p of PERMISSIONS) {
    const found = await prisma.permission.findUnique({ where: { code: p.code } });
    if (!found) {
      await prisma.permission.create({
        data: { id: ulid(), code: p.code, description: p.description },
      });
    }
  }

  const roles = {
    reader: await upsertRole(prisma, 'reader', 'Reader'),
    author: await upsertRole(prisma, 'author', 'Author'),
    moderator: await upsertRole(prisma, 'moderator', 'Moderator'),
    admin: await upsertRole(prisma, 'admin', 'Admin'),
  };

  for (const [roleCode, permCodes] of Object.entries(ROLE_PERMS)) {
    const role = roles[roleCode as keyof typeof roles];
    for (const code of permCodes) {
      const perm = await prisma.permission.findUnique({ where: { code } });
      if (!perm) continue;
      await prisma.rolePermission.upsert({
        where: {
          roleId_permissionId: { roleId: role.id, permissionId: perm.id },
        },
        create: { roleId: role.id, permissionId: perm.id },
        update: {},
      });
    }
  }

  const genreSeeds = [
    ['Cổ trang', 'co-trang'],
    ['Hiện đại', 'hien-dai'],
  ] as const;
  const genreIds: Record<string, string> = {};
  for (const [name, slug] of genreSeeds) {
    const found = await prisma.genre.findUnique({ where: { slug } });
    if (found) genreIds[slug] = found.id;
    else {
      const id = ulid();
      await prisma.genre.create({ data: { id, name, slug } });
      genreIds[slug] = id;
    }
  }

  return { roles, genreIds };
}
