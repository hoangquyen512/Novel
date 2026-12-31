import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ProblemDetailsException } from '../src/common/problem';
import { listWhere, matchesSearch, parseFeedback, parseStatus, senderIp } from '../src/feedback/feedback.rules';
import { FeedbackService } from '../src/feedback/feedback.service';
import type { PrismaService } from '../src/prisma.service';

const id = (n: number) => n.toString(16).padStart(32, '0');
const valid = { id: id(1), type: 'bug', message: '  Chương 2 thiếu đoạn  ', contact: 'Zalo', pageUrl: 'https://qincomic.vercel.app/truyen/a' };
const rejects = (body: Record<string, unknown>, field: string) =>
  assert.throws(
    () => parseFeedback(body, ''),
    (error: unknown) => error instanceof ProblemDetailsException && error.status === 400 && error.errors?.[0].field === field,
  );

test('[TC-FEEDBACK-001] góp ý được dọn khoảng trắng, sai thì nói rõ ô nào', () => {
  assert.deepEqual(parseFeedback(valid, 'Edge'), { ...valid, message: 'Chương 2 thiếu đoạn', userAgent: 'Edge' });
  rejects({ ...valid, message: '   ' }, 'message');
  rejects({ ...valid, message: 'a'.repeat(5001) }, 'message');
  rejects({ ...valid, message: { a: 1 } }, 'message');
  rejects({ ...valid, type: 'spam' }, 'type');
  rejects({ ...valid, id: '../1' }, 'id');
  assert.throws(() => parseFeedback(undefined, ''));
  assert.throws(() => parseStatus('xong'));
});

test('[TC-FEEDBACK-002] địa chỉ trang không bao giờ thành liên kết chạy mã', () => {
  assert.equal(parseFeedback({ ...valid, pageUrl: 'javascript:alert(1)' }, '').pageUrl, '');
  assert.equal(parseFeedback({ ...valid, pageUrl: undefined }, '').pageUrl, '');
});

test('[TC-FEEDBACK-003] lọc theo ngày Việt Nam, loại, trạng thái; giá trị lạ bị bỏ qua', () => {
  assert.deepEqual(listWhere({ from: '2026-12-30', to: '2026-12-31', status: 'open', type: 'idea' }), {
    status: 'open',
    type: 'idea',
    createdAt: { gte: new Date('2026-12-29T17:00:00Z'), lt: new Date('2026-12-31T17:00:00Z') },
  });
  assert.deepEqual(listWhere({ from: 'hôm qua', to: '2026-13-45', status: ['open'], type: '' }), {});
  const item = { message: 'ĐỌC chậm', contact: '', pageUrl: '', ip: '1.2.3.4' };
  assert.ok(matchesSearch(item, ' đọc '));
  assert.ok(matchesSearch(item, undefined));
  assert.ok(!matchesSearch(item, 'nhanh'));
});

test('[TC-FEEDBACK-004] lấy đúng địa chỉ người gửi khi đi qua nhiều máy chủ', () => {
  assert.equal(senderIp('203.0.113.7, 10.0.0.1', '10.0.0.2'), '203.0.113.7');
  assert.equal(senderIp(undefined, '10.0.0.2'), '10.0.0.2');
});

function memoryService() {
  const rows: Array<Record<string, unknown> & { id: string; ip: string; createdAt: Date }> = [];
  const feedback = {
    findUnique: async ({ where }: { where: { id: string } }) => rows.find((row) => row.id === where.id) ?? null,
    count: async ({ where }: { where: { ip?: string; createdAt: { gte: Date } } }) =>
      rows.filter((row) => (!where.ip || row.ip === where.ip) && row.createdAt >= where.createdAt.gte).length,
    upsert: async ({ create }: { create: { id: string; ip: string } }) => void rows.push({ createdAt: new Date(), ...create }),
    updateMany: async ({ where, data }: { where: { id: string }; data: object }) => {
      const found = rows.filter((row) => row.id === where.id);
      found.forEach((row) => Object.assign(row, data));
      return { count: found.length };
    },
  };
  return { rows, service: new FeedbackService({ feedback } as unknown as PrismaService) };
}
const limited = (error: unknown) => error instanceof ProblemDetailsException && error.status === 429;

test('[TC-FEEDBACK-005] gửi lại cùng mã không trùng; quá 8 lần một giờ thì chặn đúng người đó', async () => {
  const { rows, service } = memoryService();
  const send = (n: number, ip = '1.1.1.1') => service.create(parseFeedback({ ...valid, id: id(n) }, ''), ip);
  for (let n = 1; n <= 8; n += 1) await send(n);
  await send(3);
  assert.equal(rows.length, 8);
  await assert.rejects(send(9), limited);
  await send(10, '2.2.2.2');
  rows.forEach((row) => (row.createdAt = new Date(Date.now() - 61 * 60 * 1000)));
  await send(11);
  assert.equal(rows.length, 10);
});

test('[TC-FEEDBACK-006] cả trang nhận tối đa 100 góp ý một giờ', async () => {
  const { service } = memoryService();
  for (let n = 1; n <= 100; n += 1) await service.create(parseFeedback({ ...valid, id: id(n) }, ''), `10.0.0.${n}`);
  await assert.rejects(service.create(parseFeedback({ ...valid, id: id(101) }, ''), '10.0.1.1'), limited);
});

test('[TC-FEEDBACK-007] đánh dấu xử lý ghi giờ, mở lại thì xóa giờ, mã lạ báo không thấy', async () => {
  const { rows, service } = memoryService();
  await service.create(parseFeedback(valid, ''), '');
  await service.setStatus(id(1), 'done');
  assert.ok(rows[0].resolvedAt instanceof Date);
  await service.setStatus(id(1), 'open');
  assert.equal(rows[0].resolvedAt, null);
  await assert.rejects(service.setStatus(id(9), 'done'), (error: unknown) => error instanceof ProblemDetailsException && error.status === 404);
});
