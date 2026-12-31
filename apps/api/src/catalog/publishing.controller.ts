import { Body, Controller, Headers, HttpCode, Post, Req, UploadedFile, UploadedFiles, UseGuards, UseInterceptors } from '@nestjs/common';
import { FileFieldsInterceptor, FileInterceptor } from '@nestjs/platform-express';
import { memoryStorage } from 'multer';
import { promisify } from 'util';
import { gunzip } from 'zlib';
import { problem } from '../common/problem';
import { AuthedRequest, CsrfGuard, SessionAuthGuard } from '../identity/auth.guards';
import { IMPORT_MAX_BYTES } from './chapter-import.rules';
import { PublishingService } from './publishing.service';

const unzip = promisify(gunzip);
const CONTENT_MAX_BYTES = 80 * 1024 * 1024;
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

/** Các chương gửi từ trang đổi ver: JSON, thường được nén gzip để qua được giới hạn của máy chủ web. */
async function parseContent(file?: Express.Multer.File): Promise<unknown> {
  if (!file?.buffer.length) return null;
  try {
    const zipped = file.buffer[0] === 0x1f && file.buffer[1] === 0x8b;
    const text = zipped ? await unzip(file.buffer, { maxOutputLength: CONTENT_MAX_BYTES }) : file.buffer;
    return JSON.parse(text.toString('utf8'));
  } catch {
    return null;
  }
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

  @Post('text')
  @UseInterceptors(FileFieldsInterceptor([{ name: 'content', maxCount: 1 }, { name: 'cover', maxCount: 1 }], UPLOAD))
  async publishText(
    @Req() req: AuthedRequest,
    @UploadedFiles() files: { content?: Express.Multer.File[]; cover?: Express.Multer.File[] } | undefined,
    @Body() body: { meta?: string },
    @Headers('idempotency-key') idempotencyKey?: string,
  ) {
    return this.publishing.publishText(
      req.principal!,
      { content: await parseContent(files?.content?.[0]), cover: files?.cover?.[0], meta: parseMeta(body?.meta) },
      idempotencyKey,
    );
  }
}
