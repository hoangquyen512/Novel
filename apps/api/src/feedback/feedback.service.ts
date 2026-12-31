import { Injectable } from '@nestjs/common';
import { problem } from '../common/problem';
import { PrismaService } from '../prisma.service';
import { HOUR_MS, MAX_PER_HOUR, MAX_PER_IP, NewFeedback, listWhere, matchesSearch } from './feedback.rules';

const LIST_LIMIT = 500;

@Injectable()
export class FeedbackService {
  constructor(private readonly prisma: PrismaService) {}

  /** Gửi lại cùng một mã (mạng chập chờn, máy chủ vừa thức dậy) thì vẫn chỉ có một góp ý. */
  async create(input: NewFeedback, ip: string) {
    if (await this.prisma.feedback.findUnique({ where: { id: input.id }, select: { id: true } })) return { id: input.id };
    const recent = { createdAt: { gte: new Date(Date.now() - HOUR_MS) } };
    const [fromIp, total] = await Promise.all([
      ip ? this.prisma.feedback.count({ where: { ip, ...recent } }) : 0,
      this.prisma.feedback.count({ where: recent }),
    ]);
    if (fromIp >= MAX_PER_IP || total >= MAX_PER_HOUR) {
      throw problem(429, 'RATE_LIMITED', 'Too Many Requests', 'Đã có quá nhiều góp ý gửi tới. Thử lại sau khoảng 1 giờ.');
    }
    await this.prisma.feedback.upsert({ where: { id: input.id }, create: { ...input, ip }, update: {} });
    return { id: input.id };
  }

  async list(query: Record<string, unknown>) {
    const items = await this.prisma.feedback.findMany({
      where: listWhere(query),
      orderBy: { createdAt: 'desc' },
      take: LIST_LIMIT,
    });
    return { items: items.filter((item) => matchesSearch(item, query.q)) };
  }

  async setStatus(id: string, status: string) {
    const { count } = await this.prisma.feedback.updateMany({
      where: { id },
      data: { status, resolvedAt: status === 'done' ? new Date() : null },
    });
    if (!count) throw problem(404, 'NOT_FOUND', 'Not Found', 'Không tìm thấy góp ý này.');
    return { id, status };
  }
}
