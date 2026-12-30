import * as fs from 'fs';
import * as path from 'path';

const SOURCE = path.join(__dirname, '..', 'prisma', 'schema.prisma');
export const TARGET = path.join(__dirname, '..', 'prisma', 'postgres', 'schema.prisma');

/** Bản PostgreSQL chỉ khác bản SQLite ở dòng provider, nên sinh ra từ một nguồn duy nhất. */
export function postgresSchema(): string {
  const source = fs.readFileSync(SOURCE, 'utf8').replace(/\r\n/g, '\n');
  const body = source.slice(source.indexOf('generator client'));
  const converted = body.replace('provider = "sqlite"', 'provider = "postgresql"');
  if (converted === body) throw new Error('Không thấy provider sqlite trong prisma/schema.prisma.');
  return `// Sinh tự động từ prisma/schema.prisma bằng: npm run prisma:postgres. Đừng sửa tay.\n${converted}`;
}

if (require.main === module) {
  fs.writeFileSync(TARGET, postgresSchema());
  console.log('Đã ghi prisma/postgres/schema.prisma');
}
