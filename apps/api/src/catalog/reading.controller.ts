import { Body, Controller, Get, Headers, Param, Patch, Post, Put, Query, Req, UseGuards } from '@nestjs/common';
import { AuthedRequest, CsrfGuard, SessionAuthGuard } from '../identity/auth.guards';
import { ReadingService } from './reading.service';

@Controller()
@UseGuards(SessionAuthGuard)
export class ReadingController {
  constructor(private readonly reading: ReadingService) {}

  @Get('me/reading-progress')
  getProgress(@Req() req: AuthedRequest, @Query('story_id') storyId = '') {
    return this.reading.getProgress(req.session.userId as string, storyId);
  }

  @Put('me/reading-progress')
  @UseGuards(CsrfGuard)
  putProgress(
    @Req() req: AuthedRequest,
    @Body() body: Record<string, unknown>,
    @Headers('idempotency-key') idempotencyKey?: string,
  ) {
    return this.reading.putProgress(req.session.userId as string, body || {}, idempotencyKey);
  }

  @Post('me/reading-progress/batch')
  @UseGuards(CsrfGuard)
  putBatch(
    @Req() req: AuthedRequest,
    @Body() body: { items?: Record<string, unknown>[] },
    @Headers('idempotency-key') idempotencyKey?: string,
  ) {
    return this.reading.putBatch(req.session.userId as string, body || {}, idempotencyKey);
  }

  @Get('me/library')
  library(@Req() req: AuthedRequest) {
    return this.reading.listLibrary(req.session.userId as string);
  }

  @Post('me/library')
  @UseGuards(CsrfGuard)
  addLibrary(@Req() req: AuthedRequest, @Body() body: { storyId?: string; group?: string }) {
    return this.reading.addLibrary(req.session.userId as string, body || {});
  }

  @Patch('me/library/:storyId')
  @UseGuards(CsrfGuard)
  patchLibrary(@Req() req: AuthedRequest, @Param('storyId') storyId: string, @Body() body: { group?: string }) {
    return this.reading.patchLibrary(req.session.userId as string, storyId, body || {});
  }

  @Get('me/reader-settings')
  getSettings(@Req() req: AuthedRequest) {
    return this.reading.getSettings(req.session.userId as string);
  }

  @Put('me/reader-settings')
  @UseGuards(CsrfGuard)
  putSettings(@Req() req: AuthedRequest, @Body() body: Record<string, unknown>) {
    return this.reading.putSettings(req.session.userId as string, body || {});
  }
}
