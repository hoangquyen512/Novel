import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma.service';
import { AuditService } from '../common/audit.service';
import { problem } from '../common/problem';
import { Principal, Policy } from './policy/policy';
import { isValidDisplayName, newId } from './crypto.util';

const OWNER_EMAIL = 'chu-trang@qincomic.local';
const OWNER_NAME = 'QinComic';

export type SessionUserDto = {
  id: string;
  email: string;
  displayName: string;
  roles: string[];
  emailVerified: boolean;
  authorTosVersion: string | null;
  bio?: string;
  avatarUrl?: string | null;
  socialFacebook?: string | null;
  socialTwitter?: string | null;
  socialWebsite?: string | null;
  status: string;
};

@Injectable()
export class IdentityService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  async loadPrincipal(userId: string): Promise<Principal | null> {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      include: {
        roles: { include: { role: { include: { permissions: { include: { permission: true } } } } } },
      },
    });
    if (!user || user.deletedAt) return null;
    const roles = user.roles.map((r) => r.role.code);
    const permissions = new Set<string>();
    for (const ur of user.roles) {
      for (const rp of ur.role.permissions) {
        permissions.add(rp.permission.code);
      }
    }
    return { id: user.id, roles, permissions, status: user.status };
  }

  async toSessionUser(userId: string): Promise<SessionUserDto> {
    const user = await this.prisma.user.findUniqueOrThrow({
      where: { id: userId },
      include: {
        profile: true,
        roles: { include: { role: true } },
      },
    });
    return {
      id: user.id,
      email: user.email,
      displayName: user.profile?.displayName || '',
      roles: user.roles.map((r) => r.role.code),
      emailVerified: !!user.emailVerifiedAt,
      authorTosVersion: user.profile?.authorTosVersion ?? null,
      bio: user.profile?.bio,
      avatarUrl: user.profile?.avatarPath
        ? `/api/v1/uploads/${user.profile.avatarPath}`
        : null,
      socialFacebook: user.profile?.socialFacebook,
      socialTwitter: user.profile?.socialTwitter,
      socialWebsite: user.profile?.socialWebsite,
      status: user.status,
    };
  }

  /**
   * Tài khoản đứng tên mọi truyện chủ trang đăng. Đăng nhập ở /admin mở phiên cho tài khoản này,
   * nên nó không có mật khẩu và không ai đăng nhập thẳng vào được.
   */
  async ownerAccountId(): Promise<string> {
    const existing = await this.prisma.user.findUnique({
      where: { emailNormalized: OWNER_EMAIL },
      select: { id: true },
    });
    if (existing) return existing.id;
    const admin = await this.prisma.role.findUniqueOrThrow({ where: { code: 'admin' } });
    const id = newId();
    const nameTaken = await this.prisma.userProfile.findUnique({ where: { displayName: OWNER_NAME } });
    await this.prisma.user.create({
      data: {
        id,
        email: OWNER_EMAIL,
        emailNormalized: OWNER_EMAIL,
        status: 'active',
        profile: {
          create: { displayName: nameTaken ? `${OWNER_NAME}-${id.slice(-6)}` : OWNER_NAME, authorEnabledAt: new Date() },
        },
        roles: { create: { roleId: admin.id } },
      },
    });
    return id;
  }

  async updateProfile(
    userId: string,
    input: {
      displayName?: string;
      bio?: string;
      socialFacebook?: string | null;
      socialTwitter?: string | null;
      socialWebsite?: string | null;
    },
  ) {
    Policy.assert(await this.loadPrincipal(userId), 'me.update');
    if (input.displayName !== undefined && !isValidDisplayName(input.displayName)) {
      throw problem(400, 'VALIDATION_FAILED', 'Validation Failed', 'Bút danh không hợp lệ.');
    }
    if (input.displayName) {
      const clash = await this.prisma.userProfile.findFirst({
        where: { displayName: input.displayName, userId: { not: userId } },
      });
      if (clash) {
        throw problem(400, 'VALIDATION_FAILED', 'Validation Failed', 'Bút danh đã được sử dụng.', [
          { field: 'displayName', code: 'NOT_UNIQUE', message: 'Bút danh đã được sử dụng.' },
        ]);
      }
    }
    await this.prisma.userProfile.update({
      where: { userId },
      data: {
        ...(input.displayName !== undefined ? { displayName: input.displayName } : {}),
        ...(input.bio !== undefined ? { bio: input.bio.slice(0, 2000) } : {}),
        ...(input.socialFacebook !== undefined ? { socialFacebook: input.socialFacebook } : {}),
        ...(input.socialTwitter !== undefined ? { socialTwitter: input.socialTwitter } : {}),
        ...(input.socialWebsite !== undefined ? { socialWebsite: input.socialWebsite } : {}),
      },
    });
    return this.toSessionUser(userId);
  }

  async setAvatarPath(userId: string, relativePath: string) {
    Policy.assert(await this.loadPrincipal(userId), 'me.update');
    await this.prisma.userProfile.update({
      where: { userId },
      data: { avatarPath: relativePath },
    });
    return this.toSessionUser(userId);
  }

  async capabilities(userId: string, resourceType?: string, resourceId?: string) {
    const principal = await this.loadPrincipal(userId);
    if (!principal) {
      throw problem(401, 'AUTH_REQUIRED', 'Unauthorized', 'Bạn cần đăng nhập.');
    }
    const global = [...principal.permissions];
    let resource: Record<string, string[]> | undefined;
    if (resourceType === 'story' && resourceId) {
      const story = await this.prisma.story.findFirst({
        where: { OR: [{ id: resourceId }, { slug: resourceId }] },
        select: { id: true, ownerId: true },
      });
      const ref = {
        type: 'story' as const,
        id: story?.id || resourceId,
        ownerId: story?.ownerId || 'missing',
      };
      const actions = ['story.update', 'story.delete', 'chapter.draft.write', 'chapter.publish', 'story.create'];
      resource = {
        [story?.id || resourceId]: actions.filter((a) => Policy.can(principal, a, ref)),
      };
    } else if (resourceType && resourceId) {
      const ref = {
        type: resourceType as 'chapter',
        id: resourceId,
        ownerId: 'missing',
      };
      const actions = ['chapter.draft.write', 'chapter.publish'];
      resource = {
        [resourceId]: actions.filter((a) => Policy.can(principal, a, ref)),
      };
    }
    return { roles: principal.roles, global, resource };
  }

  async listUsers(actorId: string, q?: string, status?: string, page = 1, limit = 20) {
    Policy.assert(await this.loadPrincipal(actorId), 'admin.users.manage');
    return this.queryUsers(q, status, page, limit);
  }

  private async queryUsers(q?: string, status?: string, page = 1, limit = 20) {
    const where: Record<string, unknown> = { deletedAt: null };
    if (status) where.status = status;
    if (q) {
      where.OR = [
        { email: { contains: q } },
        { profile: { displayName: { contains: q } } },
      ];
    }
    const skip = (Math.max(1, page) - 1) * Math.min(100, Math.max(1, limit));
    const take = Math.min(100, Math.max(1, limit));
    const [total, rows] = await Promise.all([
      this.prisma.user.count({ where: where as any }),
      this.prisma.user.findMany({
        where: where as any,
        include: { profile: true, roles: { include: { role: true } } },
        orderBy: { createdAt: 'desc' },
        skip,
        take,
      }),
    ]);
    return {
      total,
      page,
      limit: take,
      items: rows.map((u) => ({
        id: u.id,
        email: u.email,
        displayName: u.profile?.displayName,
        status: u.status,
        lockReason: u.lockReason,
        roles: u.roles.map((r) => r.role.code),
        emailVerified: !!u.emailVerifiedAt,
        createdAt: u.createdAt.toISOString(),
      })),
    };
  }

  async lockUser(actorId: string, targetId: string, reason: string, ip?: string) {
    Policy.assert(await this.loadPrincipal(actorId), 'admin.users.manage');
    if (!reason?.trim()) {
      throw problem(400, 'VALIDATION_FAILED', 'Validation Failed', 'Cần nhập lý do khóa.');
    }
    await this.prisma.user.update({
      where: { id: targetId },
      data: { status: 'locked', lockReason: reason.trim(), lockedUntil: null },
    });
    await this.prisma.session.deleteMany({ where: { userId: targetId } });
    await this.audit.log({
      actorId,
      action: 'user.lock',
      targetType: 'user',
      targetId,
      meta: { reason },
      ipAddress: ip,
    });
    return this.toSessionUser(targetId);
  }

  async unlockUser(actorId: string, targetId: string, ip?: string) {
    Policy.assert(await this.loadPrincipal(actorId), 'admin.users.manage');
    await this.prisma.user.update({
      where: { id: targetId },
      data: { status: 'active', lockReason: null, lockedUntil: null, failedLoginCount: 0 },
    });
    await this.audit.log({
      actorId,
      action: 'user.unlock',
      targetType: 'user',
      targetId,
      ipAddress: ip,
    });
    return this.toSessionUser(targetId);
  }

  async setRoles(actorId: string, targetId: string, roleCodes: string[], ip?: string) {
    Policy.assert(await this.loadPrincipal(actorId), 'admin.users.manage');
    const allowed = ['reader', 'author', 'moderator', 'admin'];
    for (const c of roleCodes) {
      if (!allowed.includes(c)) {
        throw problem(400, 'VALIDATION_FAILED', 'Validation Failed', `Vai trò không hợp lệ: ${c}`);
      }
    }
    if (!roleCodes.includes('reader')) roleCodes = ['reader', ...roleCodes];
    const roles = await this.prisma.role.findMany({ where: { code: { in: roleCodes } } });
    await this.prisma.$transaction([
      this.prisma.userRole.deleteMany({ where: { userId: targetId } }),
      this.prisma.userRole.createMany({
        data: roles.map((r) => ({ userId: targetId, roleId: r.id, assignedBy: actorId })),
      }),
    ]);
    await this.audit.log({
      actorId,
      action: 'role.change',
      targetType: 'user',
      targetId,
      meta: { roleCodes },
      ipAddress: ip,
    });
    return this.toSessionUser(targetId);
  }

  /** Public author page stub (ACC-05) — data ready, route exists */
  async getPublicAuthor(penName: string) {
    const profile = await this.prisma.userProfile.findUnique({
      where: { displayName: penName },
      include: {
        user: {
          include: { roles: { include: { role: true } } },
        },
      },
    });
    if (!profile || profile.user.deletedAt || profile.user.status === 'deleted') {
      throw problem(404, 'NOT_FOUND', 'Not Found', 'Không tìm thấy trang tác giả.');
    }
    const isAuthor = profile.user.roles.some((r) => r.role.code === 'author' || r.role.code === 'admin');
    if (!isAuthor) {
      throw problem(404, 'NOT_FOUND', 'Not Found', 'Không tìm thấy trang tác giả.');
    }
    return {
      displayName: profile.displayName,
      bio: profile.bio,
      avatarUrl: profile.avatarPath ? `/api/v1/uploads/${profile.avatarPath}` : null,
      social: {
        facebook: profile.socialFacebook,
        twitter: profile.socialTwitter,
        website: profile.socialWebsite,
      },
      authorSince: profile.authorEnabledAt?.toISOString() ?? null,
      stories: [], // Catalog module will fill later
    };
  }
}
