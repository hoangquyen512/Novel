import { test } from 'node:test';
import assert from 'node:assert/strict';
import { LoginLimitService } from '../src/identity/login-limit.service';
import type { PrismaService } from '../src/prisma.service';

type Row = { emailNormalized: string; ipAddress: string; attemptedAt: Date };
type Where = { emailNormalized: string; ipAddress?: string; attemptedAt?: { gte?: Date; lt?: Date } };

function memoryLimit() {
  let rows: Row[] = [];
  const matches = (where: Where) => (row: Row) =>
    row.emailNormalized === where.emailNormalized &&
    (!where.ipAddress || row.ipAddress === where.ipAddress) &&
    (!where.attemptedAt?.gte || row.attemptedAt >= where.attemptedAt.gte) &&
    (!where.attemptedAt?.lt || row.attemptedAt < where.attemptedAt.lt);
  const loginAttempt = {
    count: async ({ where }: { where: Where }) => rows.filter(matches(where)).length,
    create: async ({ data }: { data: Row }) => void rows.push({ ...data, attemptedAt: new Date() }),
    deleteMany: async ({ where }: { where: Where }) => void (rows = rows.filter((row) => !matches(where)(row))),
  };
  return { all: () => rows, add: (row: Row) => rows.push(row), limit: new LoginLimitService({ loginAttempt } as unknown as PrismaService) };
}

test('[TC-ADM-LIMIT-001] sai 10 lần trong 15 phút thì chặn đúng địa chỉ đó, hết giờ thì mở lại', async () => {
  const { all, limit } = memoryLimit();
  for (let n = 0; n < 10; n += 1) assert.deepEqual(await limit.attempt('1.1.1.1'), { allowed: true });
  assert.deepEqual(await limit.attempt('1.1.1.1'), { allowed: false });
  assert.equal(all().length, 10, 'đang bị chặn thì không ghi thêm dòng');
  assert.deepEqual(await limit.attempt('2.2.2.2'), { allowed: true });
  all().forEach((row) => (row.attemptedAt = new Date(Date.now() - 16 * 60 * 1000)));
  assert.deepEqual(await limit.attempt('1.1.1.1'), { allowed: true });
  assert.equal(all().length, 1, 'dòng cũ được dọn');
});

test('[TC-ADM-LIMIT-002] nhiều yêu cầu gửi cùng lúc không lọt quá 10 lần thử', async () => {
  const { limit } = memoryLimit();
  const results = await Promise.all(Array.from({ length: 50 }, () => limit.attempt('1.1.1.1')));
  assert.ok(results.filter((result) => result.allowed).length <= 10);
});

test('[TC-ADM-LIMIT-003] đăng nhập đúng xóa các lần sai của địa chỉ đó, không đụng đăng nhập khác trong bảng', async () => {
  const { all, add, limit } = memoryLimit();
  add({ emailNormalized: 'reader@example.com', ipAddress: '1.1.1.1', attemptedAt: new Date(0) });
  await limit.attempt('1.1.1.1');
  await limit.attempt('2.2.2.2');
  await limit.clear('1.1.1.1');
  assert.deepEqual(all().map((row) => row.emailNormalized + row.ipAddress), ['reader@example.com1.1.1.1', '/admin2.2.2.2']);
});
