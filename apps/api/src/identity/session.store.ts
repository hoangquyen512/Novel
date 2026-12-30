import { SessionData, Store } from 'express-session';
import { PrismaClient } from '@prisma/client';

/** Prisma-backed session store — supports revoke-all without Redis locally. */
export class PrismaSessionStore extends Store {
  constructor(private readonly prisma: PrismaClient) {
    super();
  }

  get(sid: string, callback: (err: any, session?: SessionData | null) => void) {
    this.prisma.session
      .findUnique({ where: { sid } })
      .then((row) => {
        if (!row || row.expiresAt.getTime() < Date.now()) {
          callback(null, null);
          return;
        }
        callback(null, JSON.parse(row.data) as SessionData);
      })
      .catch((err) => callback(err));
  }

  set(sid: string, session: SessionData, callback?: (err?: any) => void) {
    const maxAge = session.cookie?.maxAge ?? 1000 * 60 * 60 * 24 * 7;
    const expiresAt = new Date(Date.now() + maxAge);
    const userId = (session as SessionData & { userId?: string }).userId ?? null;
    const data = JSON.stringify(session);
    this.prisma.session
      .upsert({
        where: { sid },
        create: { sid, userId, data, expiresAt },
        update: { userId, data, expiresAt },
      })
      .then(() => callback?.())
      .catch((err) => callback?.(err));
  }

  destroy(sid: string, callback?: (err?: any) => void) {
    this.prisma.session
      .delete({ where: { sid } })
      .catch(() => undefined)
      .then(() => callback?.())
      .catch((err) => callback?.(err));
  }

  async destroyAllForUser(userId: string, exceptSid?: string) {
    await this.prisma.session.deleteMany({
      where: {
        userId,
        ...(exceptSid ? { sid: { not: exceptSid } } : {}),
      },
    });
  }
}
