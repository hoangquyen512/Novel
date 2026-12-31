import { Injectable } from '@nestjs/common';
import { ulid } from 'ulid';
import { PrismaService } from '../prisma.service';

const WINDOW_MS = 15 * 60 * 1000;
const MAX_FAILURES = 10;
/** Phân biệt với đăng nhập bằng email trong cùng bảng. */
const OWNER = '/admin';

/** Chặn dò mật khẩu /admin. Đếm trong cơ sở dữ liệu vì trang trên Vercel chạy nhiều bản, không nhớ chung được. */
@Injectable()
export class LoginLimitService {
  constructor(private readonly prisma: PrismaService) {}

  /** Ghi trước rồi mới kiểm tra mật khẩu, để nhiều yêu cầu gửi cùng lúc không lọt qua giới hạn. */
  async attempt(ip: string): Promise<{ allowed: boolean }> {
    const since = new Date(Date.now() - WINDOW_MS);
    const recent = { emailNormalized: OWNER, ipAddress: ip, attemptedAt: { gte: since } };
    if ((await this.prisma.loginAttempt.count({ where: recent })) >= MAX_FAILURES) return { allowed: false };
    await this.prisma.loginAttempt.deleteMany({ where: { emailNormalized: OWNER, attemptedAt: { lt: since } } });
    await this.prisma.loginAttempt.create({ data: { id: ulid(), emailNormalized: OWNER, ipAddress: ip, success: false } });
    return { allowed: (await this.prisma.loginAttempt.count({ where: recent })) <= MAX_FAILURES };
  }

  /** Đăng nhập đúng thì xóa các lần sai trước đó của địa chỉ này. */
  async clear(ip: string): Promise<void> {
    await this.prisma.loginAttempt.deleteMany({ where: { emailNormalized: OWNER, ipAddress: ip } });
  }
}
