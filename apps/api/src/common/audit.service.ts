import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma.service';
import { ulid } from 'ulid';

@Injectable()
export class AuditService {
  constructor(private readonly prisma: PrismaService) {}

  async log(input: {
    actorId?: string | null;
    action: string;
    targetType?: string;
    targetId?: string;
    meta?: Record<string, unknown>;
    ipAddress?: string | null;
  }) {
    await this.prisma.auditLog.create({
      data: {
        id: ulid(),
        actorId: input.actorId ?? null,
        action: input.action,
        targetType: input.targetType,
        targetId: input.targetId,
        metaJson: JSON.stringify(input.meta ?? {}),
        ipAddress: input.ipAddress ?? null,
      },
    });
  }
}
