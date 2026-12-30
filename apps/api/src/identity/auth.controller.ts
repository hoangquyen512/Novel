import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Post,
  Put,
  Query,
  Req,
  Res,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { memoryStorage } from 'multer';
import { Response } from 'express';
import { randomBytes } from 'crypto';
import * as fs from 'fs';
import * as path from 'path';
import { fromBuffer } from 'file-type';
// eslint-disable-next-line @typescript-eslint/no-require-imports
const sharp = require('sharp') as typeof import('sharp');
import { IdentityService } from './identity.service';
import { AuthedRequest, CsrfGuard, CurrentUserId, SessionAuthGuard } from './auth.guards';
import { problem } from '../common/problem';
import { Policy } from './policy/policy';
import { newId } from './crypto.util';

function issueCsrf(req: AuthedRequest) {
  const token = randomBytes(24).toString('base64url');
  req.session.csrfToken = token;
  return token;
}

@Controller()
export class AuthController {
  constructor(private readonly identity: IdentityService) {}

  @Get('auth/csrf')
  getCsrf(@Req() req: AuthedRequest) {
    return { csrfToken: issueCsrf(req) };
  }

  @Get('health')
  health() {
    return { status: 'ok' };
  }

  @Get('feature-flags')
  flags() {
    return {
      monetization: false,
      pushNotifications: false,
      inlineComments: true,
      nextPublicRoutes: true,
    };
  }

  @Post('auth/logout')
  @UseGuards(SessionAuthGuard, CsrfGuard)
  async logout(@Req() req: AuthedRequest, @Res({ passthrough: true }) res: Response) {
    await new Promise<void>((resolve, reject) => {
      req.session.destroy((err) => (err ? reject(err) : resolve()));
    });
    res.clearCookie('qc.sid');
    res.status(204);
    return;
  }
}

@Controller('me')
export class MeController {
  constructor(private readonly identity: IdentityService) {}

  @Get()
  @UseGuards(SessionAuthGuard)
  async me(@CurrentUserId() userId: string) {
    return this.identity.toSessionUser(userId!);
  }

  @Patch()
  @UseGuards(SessionAuthGuard, CsrfGuard)
  async patch(@CurrentUserId() userId: string, @Body() body: any) {
    return this.identity.updateProfile(userId!, {
      displayName: body?.displayName,
      bio: body?.bio,
      socialFacebook: body?.socialFacebook,
      socialTwitter: body?.socialTwitter,
      socialWebsite: body?.socialWebsite,
    });
  }

  @Get('capabilities')
  @UseGuards(SessionAuthGuard)
  async caps(
    @CurrentUserId() userId: string,
    @Query('resourceType') resourceType?: string,
    @Query('resourceId') resourceId?: string,
  ) {
    return this.identity.capabilities(userId!, resourceType, resourceId);
  }

  @Post('avatar')
  @UseGuards(SessionAuthGuard, CsrfGuard)
  @UseInterceptors(FileInterceptor('avatar', { storage: memoryStorage(), limits: { fileSize: 2 * 1024 * 1024 } }))
  async avatar(
    @CurrentUserId() userId: string,
    @UploadedFile() file: Express.Multer.File,
  ) {
    if (!file?.buffer?.length) {
      throw problem(400, 'VALIDATION_FAILED', 'Validation Failed', 'Thiếu file avatar.');
    }
    const max = Number(process.env.AVATAR_MAX_BYTES || 2 * 1024 * 1024);
    if (file.size > max) {
      throw problem(413, 'PAYLOAD_TOO_LARGE', 'Payload Too Large', 'Avatar tối đa 2MB.');
    }
    const detected = await fromBuffer(file.buffer);
    const ok = detected && ['image/jpeg', 'image/png', 'image/webp'].includes(detected.mime);
    if (!ok) {
      throw problem(
        415,
        'UNSUPPORTED_MEDIA',
        'Unsupported Media',
        'Avatar chỉ chấp nhận JPEG, PNG hoặc WebP (kiểm tra nội dung file thật).',
      );
    }
    const uploadDir = path.resolve(process.env.UPLOAD_DIR || './uploads');
    fs.mkdirSync(uploadDir, { recursive: true });
    const filename = `${newId()}.webp`;
    await sharp(file.buffer).rotate().resize(512, 512, { fit: 'cover' }).webp({ quality: 85 }).toFile(path.join(uploadDir, filename));
    return this.identity.setAvatarPath(userId!, filename);
  }
}

@Controller('admin/users')
@UseGuards(SessionAuthGuard, CsrfGuard)
export class AdminUsersController {
  constructor(private readonly identity: IdentityService) {}

  @Get()
  async list(
    @Req() req: AuthedRequest,
    @Query('q') q?: string,
    @Query('status') status?: string,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
  ) {
    Policy.assert(req.principal, 'admin.users.manage');
    return this.identity.listUsers(
      req.session.userId!,
      q,
      status,
      Number(page || 1),
      Number(limit || 20),
    );
  }

  @Post(':id/lock')
  async lock(
    @Req() req: AuthedRequest,
    @Param('id') id: string,
    @Body() body: { reason?: string },
  ) {
    Policy.assert(req.principal, 'admin.users.manage');
    return this.identity.lockUser(req.session.userId!, id, body?.reason || '', req.ip);
  }

  @Post(':id/unlock')
  async unlock(@Req() req: AuthedRequest, @Param('id') id: string) {
    Policy.assert(req.principal, 'admin.users.manage');
    return this.identity.unlockUser(req.session.userId!, id, req.ip);
  }

  @Put(':id/roles')
  async roles(
    @Req() req: AuthedRequest,
    @Param('id') id: string,
    @Body() body: { roleCodes?: string[] },
  ) {
    Policy.assert(req.principal, 'admin.users.manage');
    if (!Array.isArray(body?.roleCodes)) {
      throw problem(400, 'VALIDATION_FAILED', 'Validation Failed', 'roleCodes phải là mảng.');
    }
    return this.identity.setRoles(req.session.userId!, id, body.roleCodes, req.ip);
  }
}

@Controller('authors')
export class AuthorsController {
  constructor(private readonly identity: IdentityService) {}

  @Get(':penName')
  async publicPage(@Param('penName') penName: string) {
    return this.identity.getPublicAuthor(penName);
  }
}
