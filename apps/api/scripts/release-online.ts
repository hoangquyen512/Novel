import { execFileSync } from 'child_process';
import * as path from 'path';
import { PrismaClient } from '@prisma/client';
import { postgresUrl } from '../src/common/database-url';
import { seedBase } from '../prisma/seed-base';

/** Bước cuối khi build trên máy chủ: tạo hoặc cập nhật bảng, rồi thêm quyền và thể loại. */
async function main() {
  const url = postgresUrl(process.env.DATABASE_URL || '');
  const root = path.join(__dirname, '..');
  execFileSync(process.execPath, [require.resolve('prisma/build/index.js'), 'migrate', 'deploy', '--schema', 'prisma/postgres/schema.prisma'], {
    cwd: root,
    env: { ...process.env, DATABASE_URL: url },
    stdio: 'inherit',
  });
  const prisma = new PrismaClient({ datasourceUrl: url });
  try {
    await seedBase(prisma);
  } finally {
    await prisma.$disconnect();
  }
  console.log('Cơ sở dữ liệu online đã sẵn sàng.');
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
