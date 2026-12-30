import { Body, Controller, Headers, HttpCode, Post, Req, UploadedFile, UploadedFiles, UseGuards, UseInterceptors } from '@nestjs/common';
import { FileFieldsInterceptor, FileInterceptor } from '@nestjs/platform-express';
import { memoryStorage } from 'multer';
import { problem } from '../common/problem';
import { AuthedRequest, CsrfGuard, SessionAuthGuard } from '../identity/auth.guards';
import { IMPORT_MAX_BYTES } from './chapter-import.rules';
import { PublishingService } from './publishing.service';

const UPLOAD = { storage: memoryStorage(), limits: { fileSize: IMPORT_MAX_BYTES } };

function parseMeta(raw: unknown): Record<string, unknown> {
  try {
    const value = JSON.parse(String(raw ?? ''));
    if (value && typeof value === 'object' && !Array.isArray(value)) return value;
  } catch {
    // rơi xuống lỗi bên dưới
  }
  throw problem(400, 'VALIDATION_FAILED', 'Validation Failed', 'Thiếu thông tin truyện.');
}

/** Trình duyệt gửi tên file bằng UTF-8, busboy đọc thành latin1. */
function withUtf8Name(file?: Express.Multer.File) {
  return file && { buffer: file.buffer, size: file.size, originalname: Buffer.from(file.originalname, 'latin1').toString('utf8') };
}

@Controller('publishing')
@UseGuards(SessionAuthGuard, CsrfGuard)
export class PublishingController {
  constructor(private readonly publishing: PublishingService) {}

  @Post('preview')
  @HttpCode(200)
  @UseInterceptors(FileInterceptor('file', UPLOAD))
  preview(@Req() req: AuthedRequest, @UploadedFile() file?: Express.Multer.File) {
    return this.publishing.preview(req.principal!, withUtf8Name(file));
  }

  @Post()
  @UseInterceptors(FileFieldsInterceptor([{ name: 'file', maxCount: 1 }, { name: 'cover', maxCount: 1 }], UPLOAD))
  publish(
    @Req() req: AuthedRequest,
    @UploadedFiles() files: { file?: Express.Multer.File[]; cover?: Express.Multer.File[] } | undefined,
    @Body() body: { meta?: string },
    @Headers('idempotency-key') idempotencyKey?: string,
  ) {
    return this.publishing.publish(
      req.principal!,
      { file: withUtf8Name(files?.file?.[0]), cover: files?.cover?.[0], meta: parseMeta(body?.meta) },
      idempotencyKey,
    );
  }
}
