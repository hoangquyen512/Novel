import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as fs from 'node:fs';
import * as http from 'node:http';
import * as os from 'node:os';
import * as path from 'node:path';
import type { Express } from 'express';
import type { PrismaClient } from '@prisma/client';
import { isPostgresUrl, postgresUrl } from '../src/common/database-url';
import { DatabaseFileStore, DiskFileStore, FileStore } from '../src/storage/file-store';
import { serveUploads } from '../src/storage/uploads.middleware';
import { TARGET, postgresSchema } from '../scripts/postgres-schema';

// express chỉ có bên trong @nestjs/platform-express, không phải thư viện trực tiếp của API.
// eslint-disable-next-line @typescript-eslint/no-require-imports
const express = require(require.resolve('express', { paths: [require.resolve('@nestjs/platform-express')] })) as () => Express;

test('Bản PostgreSQL luôn khớp với schema.prisma', () => {
  const saved = fs.readFileSync(TARGET, 'utf8').replace(/\r\n/g, '\n');
  assert.equal(saved, postgresSchema(), 'Chạy: npm run prisma:postgres, rồi tạo migration trong prisma/postgres/migrations');
});

test('Migration PostgreSQL có đủ bảng và cột của schema', () => {
  const dir = path.join(path.dirname(TARGET), 'migrations');
  const sql = fs.readdirSync(dir).filter((name) => !name.includes('.')).map((name) => fs.readFileSync(path.join(dir, name, 'migration.sql'), 'utf8')).join('\n');
  const models = [...postgresSchema().matchAll(/^model (\w+) \{\n([\s\S]*?)^\}/gm)];
  const names = new Set(models.map((match) => match[1]));
  assert.ok(names.size > 25);
  for (const [, model, body] of models) {
    assert.ok(sql.includes(`"${model}"`), `thiếu bảng ${model}`);
    for (const [, field, type] of body.matchAll(/^\s+(\w+)\s+(\w+)/gm)) {
      if (!names.has(type)) assert.ok(sql.includes(`"${field}"`), `thiếu cột ${model}.${field}`);
    }
  }
});

test('Chuỗi kết nối dán từ Neon được chuẩn hóa', () => {
  const url = new URL(postgresUrl(`psql 'postgresql://u:p%40ss@ep-a-1-pooler.ap-southeast-1.aws.neon.tech/db?sslmode=require'`));
  assert.equal(url.hostname, 'ep-a-1.ap-southeast-1.aws.neon.tech');
  assert.equal(url.password, 'p%40ss');
  assert.equal(url.searchParams.get('sslmode'), 'require');
  assert.equal(url.searchParams.get('connection_limit'), '5');
  assert.equal(new URL(postgresUrl('postgres://u:p@h/db?connection_limit=1')).searchParams.get('connection_limit'), '1');
  assert.throws(() => postgresUrl('file:./dev.db'), /PostgreSQL/);
  assert.equal(isPostgresUrl('file:./dev.db'), false);
  assert.equal(isPostgresUrl(undefined), false);
});

function memoryPrisma() {
  const rows = new Map<string, Uint8Array>();
  type Where = { path: string | { startsWith: string } };
  const storedFile = {
    upsert: async ({ where, create }: { where: { path: string }; create: { data: Uint8Array } }) => void rows.set(where.path, create.data),
    findUnique: async ({ where }: { where: { path: string } }) => (rows.has(where.path) ? { data: rows.get(where.path) } : null),
    deleteMany: async ({ where }: { where: Where }) => {
      for (const key of [...rows.keys()]) if (typeof where.path === 'string' ? key === where.path : key.startsWith(where.path.startsWith)) rows.delete(key);
    },
  };
  return { storedFile } as unknown as PrismaClient;
}

const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'qc-files-'));
test.after(() => fs.rmSync(temp, { recursive: true, force: true }));

const stores: [string, () => FileStore][] = [
  ['ổ đĩa', () => new DiskFileStore(temp)],
  ['cơ sở dữ liệu', () => new DatabaseFileStore(memoryPrisma())],
];
for (const [name, make] of stores) {
  test(`Kho file trên ${name}: lưu, đọc, xóa một file và xóa cả thư mục`, async () => {
    const files = make();
    await files.save('covers/a/card.webp', Buffer.from('1'));
    await files.save('covers/a/thumb.webp', Buffer.from('2'));
    await files.save('covers/ab/card.webp', Buffer.from('3'));
    assert.equal(String(await files.read('covers/a/card.webp')), '1');
    await files.remove('covers/a/card.webp');
    assert.equal(await files.read('covers/a/card.webp'), null);
    await files.remove('covers/a/');
    assert.equal(await files.read('covers/a/thumb.webp'), null);
    assert.equal(String(await files.read('covers/ab/card.webp')), '3', 'không được xóa nhầm truyện khác');
  });
}

test('Kho file trên ổ đĩa không đi ra ngoài thư mục uploads', async () => {
  await assert.rejects(new DiskFileStore(temp).read('../bi-mat.txt'), /không hợp lệ/);
});

test('Đường dẫn /uploads chỉ trả ảnh, không trả file Word đang nhập', async () => {
  const files = new DiskFileStore(temp);
  await files.save('covers/s/card.webp', Buffer.from('anh'));
  await files.save('imports/s/x.docx', Buffer.from('word'));
  const server = express().use('/u', serveUploads(files)).listen(0, '127.0.0.1');
  await new Promise((resolve) => server.once('listening', resolve));
  const base = `http://127.0.0.1:${(server.address() as { port: number }).port}/u`;
  try {
    const ok = await fetch(`${base}/covers/s/card.webp`);
    assert.equal(ok.status, 200);
    assert.equal(ok.headers.get('content-type'), 'image/webp');
    assert.equal(await ok.text(), 'anh');
    // Dùng http.get: fetch của Node tự thêm "cache-control: no-cache" nên không bao giờ nhận 304.
    const again = await new Promise<number>((resolve, reject) => {
      http.get(`${base}/covers/s/card.webp`, { headers: { 'if-none-match': ok.headers.get('etag')! } }, (res) => resolve(res.resume().statusCode!)).on('error', reject);
    });
    assert.equal(again, 304);
    for (const bad of ['/imports/s/x.docx', '/imports%2Fs%2Fx.docx', '/covers/s/none.webp', '/..%2f..%2fx.png', '/%E0%A4%A.png', '/']) {
      assert.equal((await fetch(base + bad)).status, 404, bad);
    }
  } finally {
    server.close();
  }
});
