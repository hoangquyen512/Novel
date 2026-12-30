import {
  Body,
  Controller,
  Delete,
  Get,
  Headers,
  Param,
  Patch,
  Post,
  Query,
  Req,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { memoryStorage } from 'multer';
import { problem } from '../common/problem';
import { IdentityService } from '../identity/identity.service';
import { AuthedRequest, CsrfGuard, SessionAuthGuard } from '../identity/auth.guards';
import { Principal } from '../identity/policy/policy';
import { COVER_MAX_BYTES } from './story.rules';
import { StoriesService } from './stories.service';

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
export class StoriesController {
  constructor(
    private readonly stories: StoriesService,
    private readonly identity: IdentityService,
  ) {}

  private async principal(req: AuthedRequest): Promise<Principal | null> {
    if (!req.session?.userId) return null;
    return this.identity.loadPrincipal(req.session.userId);
  }

  @Get('genres')
  genres() {
    return this.stories.listGenres();
  }

  @Get('tags')
  tags(@Query('query') query?: string) {
    return this.stories.searchTags(query);
  }

  @Get('stories')
  list(
    @Req() req: AuthedRequest,
    @Query('page') page?: string,
    @Query('pageSize') pageSize?: string,
    @Query('genre') genre?: string,
    @Query('status') status?: string,
    @Query('tag') tag?: string,
  ) {
    const filter = (req.query.filter || {}) as { genre?: string; status?: string; tag?: string };
    return this.stories.listPublic({
      page: Number(page),
      pageSize: Number(pageSize),
      genre: genre || filter.genre,
      status: status || filter.status,
      tag: tag || filter.tag,
    });
  }

  @Get('stories/mine')
  @UseGuards(SessionAuthGuard)
  mine(
    @Req() req: AuthedRequest,
    @Query('page') page?: string,
    @Query('pageSize') pageSize?: string,
  ) {
    return this.stories.listMine(req.principal!, Number(page), Number(pageSize));
  }

  @Get('stories/:slug')
  async detail(@Param('slug') slug: string, @Req() req: AuthedRequest) {
    return this.stories.getBySlug(slug, await this.principal(req));
  }

  @Post('stories')
  @UseGuards(SessionAuthGuard, CsrfGuard)
  create(
    @Req() req: AuthedRequest,
    @Body() body: Record<string, unknown>,
    @Headers('idempotency-key') idempotencyKey?: string,
  ) {
    return this.stories.create(req.principal!, body, idempotencyKey);
  }

  @Patch('stories/:slug')
  @UseGuards(SessionAuthGuard, CsrfGuard)
  patch(
    @Param('slug') slug: string,
    @Req() req: AuthedRequest,
    @Body() body: Record<string, unknown>,
    @Headers('if-match') ifMatch?: string,
  ) {
    return this.stories.update(req.principal!, slug, body || {}, expectedVersion(ifMatch, body?.version));
  }

  @Delete('stories/:slug')
  @UseGuards(SessionAuthGuard, CsrfGuard)
  remove(@Param('slug') slug: string, @Req() req: AuthedRequest) {
    return this.stories.softDelete(req.principal!, slug);
  }

  @Post('stories/:slug/restore')
  @UseGuards(SessionAuthGuard, CsrfGuard)
  restore(@Param('slug') slug: string, @Req() req: AuthedRequest) {
    return this.stories.restore(req.principal!, slug);
  }

  @Post('stories/:slug/takedown')
  @UseGuards(SessionAuthGuard, CsrfGuard)
  takedown(@Param('slug') slug: string, @Req() req: AuthedRequest) {
    return this.stories.takedown(req.principal!, slug);
  }

  @Post('stories/:slug/cover')
  @UseGuards(SessionAuthGuard, CsrfGuard)
  @UseInterceptors(
    FileInterceptor('cover', {
      storage: memoryStorage(),
      limits: { fileSize: COVER_MAX_BYTES },
    }),
  )
  cover(
    @Param('slug') slug: string,
    @Req() req: AuthedRequest,
    @UploadedFile() file: Express.Multer.File,
  ) {
    return this.stories.saveCover(req.principal!, slug, file);
  }
}
