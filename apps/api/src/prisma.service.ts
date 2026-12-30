import { Injectable, OnModuleInit, OnModuleDestroy } from '@nestjs/common';
import { PrismaClient } from '@prisma/client';
import { isPostgresUrl, postgresUrl } from './common/database-url';

@Injectable()
export class PrismaService extends PrismaClient implements OnModuleInit, OnModuleDestroy {
  constructor() {
    const url = process.env.DATABASE_URL;
    super(isPostgresUrl(url) ? { datasourceUrl: postgresUrl(url!) } : {});
  }

  async onModuleInit() {
    await this.$connect();
  }

  async onModuleDestroy() {
    await this.$disconnect();
  }

  /** Tìm chữ không phân biệt hoa thường. SQLite vốn đã vậy, PostgreSQL phải yêu cầu rõ. */
  textContains(value: string): { contains: string } {
    const insensitive = isPostgresUrl(process.env.DATABASE_URL) ? { mode: 'insensitive' } : {};
    return { contains: value, ...insensitive };
  }
}
