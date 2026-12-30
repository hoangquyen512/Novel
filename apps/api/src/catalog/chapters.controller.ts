import { Body, Controller, Delete, Get, Headers, Param, Patch, Post, Query, Req, Res, UploadedFile, UseGuards, UseInterceptors } from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { memoryStorage } from 'multer';
import { Response } from 'express';
import { problem } from '../common/problem';
import { IdentityService } from '../identity/identity.service';
import { AuthedRequest, CsrfGuard, SessionAuthGuard } from '../identity/auth.guards';
import { ChaptersService } from './chapters.service';
import { ImportsService } from './imports.service';
import { IMPORT_MAX_BYTES } from './chapter-import.rules';

function expectedVersion(ifMatch?: string, bodyVersion?: unknown): number | null {
  const raw = (ifMatch || '').replace(/^W\//, '').replace(/"/g, '').trim();
  const fromHeader = /^\d+$/.test(raw) ? Number(raw) : null;
  const fromBody = typeof bodyVersion === 'number' && Number.isInteger(bodyVersion) ? bodyVersion : null;
  if (fromHeader != null && fromBody != null && fromHeader !== fromBody) {
    throw problem(400, 'VALIDATION_FAILED', 'Validation Failed', 'If-Match và version không khớp.', [
      { field: 'version', code: 'INVALID', message: 'If-Match và version không khớp.' },
    ]);
  }
  return fromHeader ?? fromBody;
}

@Controller()
export class ChaptersController {
  constructor(
    private readonly chapters: ChaptersService,
    private readonly imports: ImportsService,
    private readonly identity: IdentityService,
  ) {}

  private async principal(req: AuthedRequest) {
    if (!req.session?.userId) return null;
    return this.identity.loadPrincipal(req.session.userId);
  }

  @Get('stories/:slug/chapters')
  async list(@Param('slug') slug: string, @Req() req: AuthedRequest) {
    return this.chapters.list(slug, await this.principal(req));
  }

  @Get('stories/:slug/chapters/:number')
  async readNumber(@Param('slug') slug: string, @Param('number') number: string, @Req() req: AuthedRequest) {
    const parsed = Number(number);
    if (!Number.isInteger(parsed)) {
      throw problem(400, 'VALIDATION_FAILED', 'Validation Failed', 'Số chương không hợp lệ.');
    }
    return this.chapters.readByNumber(slug, parsed, await this.principal(req));
  }

  @Post('stories/:slug/chapters')
  @UseGuards(SessionAuthGuard, CsrfGuard)
  create(@Param('slug') slug: string, @Req() req: AuthedRequest, @Body() body: Record<string, unknown>) {
    return this.chapters.create(req.principal!, slug, body || {});
  }

  @Post('stories/:slug/volumes')
  @UseGuards(SessionAuthGuard, CsrfGuard)
  createVolume(@Param('slug') slug: string, @Req() req: AuthedRequest, @Body() body: { title?: string }) {
    return this.chapters.createVolume(req.principal!, slug, body?.title);
  }

  @Delete('stories/:slug/volumes/:volumeId')
  @UseGuards(SessionAuthGuard, CsrfGuard)
  deleteVolume(@Param('slug') slug: string, @Param('volumeId') volumeId: string, @Req() req: AuthedRequest) {
    return this.chapters.deleteVolume(req.principal!, slug, volumeId);
  }

  @Patch('stories/:slug/chapters/reorder')
  @UseGuards(SessionAuthGuard, CsrfGuard)
  reorder(
    @Param('slug') slug: string,
    @Req() req: AuthedRequest,
    @Body() body: { order?: { id: string; displayOrder: number; volumeId?: string | null }[] },
  ) {
    return this.chapters.reorder(req.principal!, slug, body || {});
  }

  @Post('stories/:slug/chapters/publish-drafts')
  @UseGuards(SessionAuthGuard, CsrfGuard)
  publishDrafts(@Param('slug') slug: string, @Req() req: AuthedRequest) {
    return this.chapters.publishDrafts(req.principal!, slug);
  }

  @Post('stories/:slug/imports')
  @UseGuards(SessionAuthGuard, CsrfGuard)
  @UseInterceptors(
    FileInterceptor('file', {
      storage: memoryStorage(),
      limits: { fileSize: IMPORT_MAX_BYTES },
    }),
  )
  async enqueue(
    @Param('slug') slug: string,
    @Req() req: AuthedRequest,
    @UploadedFile() file: Express.Multer.File,
    @Res({ passthrough: true }) res: Response,
  ) {
    const job = await this.imports.enqueue(req.principal!, slug, file);
    res.status(202);
    res.setHeader('Location', `/api/v1/imports/${job.id}`);
    return job;
  }

  @Get('chapters/:id')
  @UseGuards(SessionAuthGuard)
  read(@Param('id') id: string, @Req() req: AuthedRequest) {
    return this.chapters.readById(id, req.principal!);
  }

  @Patch('chapters/:id')
  @UseGuards(SessionAuthGuard, CsrfGuard)
  update(
    @Param('id') id: string,
    @Req() req: AuthedRequest,
    @Body() body: Record<string, unknown>,
    @Headers('if-match') ifMatch?: string,
  ) {
    return this.chapters.update(req.principal!, id, body || {}, expectedVersion(ifMatch, body?.version));
  }

  @Patch('chapters/:id/status')
  @UseGuards(SessionAuthGuard, CsrfGuard)
  status(
    @Param('id') id: string,
    @Req() req: AuthedRequest,
    @Body() body: { status?: string; version?: number },
    @Headers('if-match') ifMatch?: string,
  ) {
    return this.chapters.setStatus(req.principal!, id, body?.status, expectedVersion(ifMatch, body?.version));
  }

  @Delete('chapters/:id')
  @UseGuards(SessionAuthGuard, CsrfGuard)
  remove(@Param('id') id: string, @Req() req: AuthedRequest) {
    return this.chapters.remove(req.principal!, id);
  }

  @Post('chapters/:id/restore')
  @UseGuards(SessionAuthGuard, CsrfGuard)
  restore(@Param('id') id: string, @Req() req: AuthedRequest) {
    return this.chapters.restore(req.principal!, id);
  }

  @Post('chapters/:id/images')
  @UseGuards(SessionAuthGuard, CsrfGuard)
  @UseInterceptors(FileInterceptor('image', { storage: memoryStorage(), limits: { fileSize: 5 * 1024 * 1024 } }))
  image(@Param('id') id: string, @Req() req: AuthedRequest, @UploadedFile() file: Express.Multer.File) {
    return this.chapters.saveImage(req.principal!, id, file);
  }

  @Get('imports/:id')
  @UseGuards(SessionAuthGuard)
  job(@Param('id') id: string, @Req() req: AuthedRequest) {
    return this.imports.get(req.principal!, id);
  }

  @Patch('imports/:id/preview')
  @UseGuards(SessionAuthGuard, CsrfGuard)
  preview(@Param('id') id: string, @Req() req: AuthedRequest, @Body() body: Record<string, unknown>) {
    return this.imports.updatePreview(req.principal!, id, body || {});
  }

  @Post('imports/:id/confirm')
  @UseGuards(SessionAuthGuard, CsrfGuard)
  confirm(@Param('id') id: string, @Req() req: AuthedRequest, @Headers('idempotency-key') idempotencyKey?: string) {
    return this.imports.confirm(req.principal!, id, idempotencyKey);
  }

  @Post('imports/:id/cancel')
  @UseGuards(SessionAuthGuard, CsrfGuard)
  cancel(@Param('id') id: string, @Req() req: AuthedRequest) {
    return this.imports.cancel(req.principal!, id);
  }
}
