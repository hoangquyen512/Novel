import {
  CanActivate,
  ExecutionContext,
  Injectable,
  createParamDecorator,
} from '@nestjs/common';
import { Request } from 'express';
import { problem } from '../common/problem';
import { IdentityService } from './identity.service';
import { Principal } from './policy/policy';

export type AuthedRequest = Request & {
  session: Request['session'] & { userId?: string; csrfToken?: string };
  principal?: Principal;
};

export const CurrentUserId = createParamDecorator((_data: unknown, ctx: ExecutionContext) => {
  const req = ctx.switchToHttp().getRequest<AuthedRequest>();
  return req.session?.userId as string | undefined;
});

@Injectable()
export class SessionAuthGuard implements CanActivate {
  constructor(private readonly identity: IdentityService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const req = context.switchToHttp().getRequest<AuthedRequest>();
    const userId = req.session?.userId;
    if (!userId) {
      throw problem(401, 'AUTH_REQUIRED', 'Unauthorized', 'Bạn cần đăng nhập để thực hiện thao tác này.');
    }
    const principal = await this.identity.loadPrincipal(userId);
    if (!principal) {
      throw problem(401, 'AUTH_SESSION_REVOKED', 'Unauthorized', 'Phiên đăng nhập đã hết hạn.');
    }
    if (principal.status === 'locked') {
      throw problem(403, 'AUTH_LOCKED', 'Locked', 'Tài khoản đã bị khóa.');
    }
    req.principal = principal;
    return true;
  }
}

@Injectable()
export class CsrfGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const req = context.switchToHttp().getRequest<AuthedRequest>();
    const method = req.method.toUpperCase();
    if (['GET', 'HEAD', 'OPTIONS'].includes(method)) return true;
    const header = (req.headers['x-csrf-token'] as string) || '';
    const sessionToken = req.session?.csrfToken;
    if (!sessionToken || !header || header !== sessionToken) {
      throw problem(403, 'CSRF_FAILED', 'CSRF Failed', 'CSRF token không hợp lệ. Tải lại trang và thử lại.');
    }
    return true;
  }
}
