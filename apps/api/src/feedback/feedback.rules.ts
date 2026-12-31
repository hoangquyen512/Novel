import { problem } from '../common/problem';

export const MAX_MESSAGE = 5000;
/** Mỗi địa chỉ mạng gửi tối đa 8 góp ý một giờ; cả trang tối đa 100, để không ai làm đầy cơ sở dữ liệu. */
export const MAX_PER_IP = 8;
export const MAX_PER_HOUR = 100;
export const HOUR_MS = 60 * 60 * 1000;

const TYPES = ['bug', 'idea'];
const STATUSES = ['open', 'done'];

const text = (value: unknown, max: number) => (typeof value === 'string' ? value.trim().slice(0, max) : '');

const invalid = (field: string, detail: string) =>
  problem(400, 'VALIDATION_FAILED', 'Validation Failed', detail, [{ field, code: 'INVALID', message: detail }]);

export type NewFeedback = {
  id: string;
  type: string;
  message: string;
  contact: string;
  pageUrl: string;
  userAgent: string;
};

export function parseFeedback(body: Record<string, unknown> | undefined, userAgent: string): NewFeedback {
  const id = text(body?.id, 64);
  const type = text(body?.type, 10);
  const message = typeof body?.message === 'string' ? body.message.trim() : '';
  if (!/^[0-9a-f]{32}$/.test(id)) throw invalid('id', 'Góp ý thiếu mã. Tải lại trang rồi gửi lại.');
  if (!TYPES.includes(type)) throw invalid('type', 'Loại góp ý không hợp lệ.');
  if (!message) throw invalid('message', 'Vui lòng nhập nội dung.');
  if (message.length > MAX_MESSAGE) throw invalid('message', `Nội dung tối đa ${MAX_MESSAGE} ký tự.`);
  const pageUrl = text(body?.pageUrl, 500);
  return {
    id,
    type,
    message,
    contact: text(body?.contact, 200),
    // Trang quản trị biến địa chỉ này thành liên kết: chỉ nhận http(s), không nhận javascript:.
    pageUrl: /^https?:\/\//i.test(pageUrl) ? pageUrl : '',
    userAgent: text(userAgent, 200),
  };
}

export function parseStatus(value: unknown): string {
  if (typeof value !== 'string' || !STATUSES.includes(value)) throw invalid('status', 'Trạng thái không hợp lệ.');
  return value;
}

const DAY = /^\d{4}-\d{2}-\d{2}$/;
/** Ngày chủ trang chọn là ngày Việt Nam, dù máy chủ chạy giờ UTC. */
function vietnamDay(value: unknown): Date | undefined {
  if (typeof value !== 'string' || !DAY.test(value)) return undefined;
  const date = new Date(`${value}T00:00:00+07:00`);
  return Number.isNaN(date.getTime()) ? undefined : date;
}

export function listWhere(query: Record<string, unknown>) {
  const from = vietnamDay(query.from);
  const to = vietnamDay(query.to);
  return {
    ...(STATUSES.includes(query.status as string) ? { status: query.status as string } : {}),
    ...(TYPES.includes(query.type as string) ? { type: query.type as string } : {}),
    ...(from || to
      ? { createdAt: { ...(from ? { gte: from } : {}), ...(to ? { lt: new Date(to.getTime() + 24 * HOUR_MS) } : {}) } }
      : {}),
  };
}

type Searchable = { message: string; contact: string; pageUrl: string; ip: string };

/** Tìm ở đây thay vì trong SQL: SQLite không hiểu chữ hoa, chữ thường có dấu. */
export function matchesSearch(item: Searchable, query: unknown): boolean {
  const needle = typeof query === 'string' ? query.trim().toLowerCase() : '';
  return !needle || [item.message, item.contact, item.pageUrl, item.ip].join('\n').toLowerCase().includes(needle);
}

/** Người gửi thật: trang web đứng trước API ghi địa chỉ của họ ở đầu X-Forwarded-For. */
export function senderIp(forwarded: string | string[] | undefined, fallback = ''): string {
  const first = String(Array.isArray(forwarded) ? forwarded[0] : forwarded || '').split(',')[0].trim();
  return (first || fallback).slice(0, 64);
}
