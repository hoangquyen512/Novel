import { Controller, Delete, Headers, HttpCode, Post, Req } from '@nestjs/common';
import { timingSafeEqual } from 'crypto';
import { problem } from '../common/problem';
import { AuthedRequest } from './auth.guards';
import { IdentityService } from './identity.service';

export function assertInternalAdmin(header?: string) {
  const secret = process.env.INTERNAL_ADMIN_SECRET || '';
  if (!secret) {
    throw problem(500, 'ADMIN_GATEWAY_UNCONFIGURED', 'Internal Error', 'Cổng admin chưa được cấu hình.');
  }
  const provided = header || '';
  const left = Buffer.from(provided);
  const right = Buffer.from(secret);
  if (left.length !== right.length || !timingSafeEqual(left, right)) {
    throw problem(403, 'FORBIDDEN', 'Forbidden', 'Không có quyền nội bộ.');
  }
}

/** Trang web gọi sau khi mật khẩu /admin đúng, để trình duyệt của chủ trang dùng được API đăng truyện. */
@Controller('internal/admin/session')
export class InternalAdminController {
  constructor(private readonly identity: IdentityService) {}

  @Post()
  @HttpCode(200)
  async open(@Headers('x-internal-admin') header: string | undefined, @Req() req: AuthedRequest) {
    assertInternalAdmin(header);
    const ownerId = await this.identity.ownerAccountId();
    if (req.session.userId !== ownerId) {
      await new Promise<void>((resolve, reject) => req.session.regenerate((err) => (err ? reject(err) : resolve())));
      req.session.userId = ownerId;
    }
    const { displayName } = await this.identity.toSessionUser(ownerId);
    return { displayName };
  }

  @Delete()
  @HttpCode(204)
  async close(@Headers('x-internal-admin') header: string | undefined, @Req() req: AuthedRequest) {
    assertInternalAdmin(header);
    await new Promise<void>((resolve, reject) => req.session.destroy((err) => (err ? reject(err) : resolve())));
  }
}
