import { Controller, Get, Param, Query, Req, Res, UseGuards } from '@nestjs/common';
import { Response } from 'express';
import { AuthedRequest, SessionAuthGuard } from '../identity/auth.guards';
import { DiscoveryService } from './discovery.service';

function requestId(req: AuthedRequest): string {
  return (req.headers['x-request-id'] as string) || `req_${Date.now().toString(36)}`;
}

@Controller()
export class DiscoveryController {
  constructor(private readonly discovery: DiscoveryService) {}

  @Get('home')
  async home(@Req() req: AuthedRequest, @Res() res: Response) {
    const result = await this.discovery.home(req.headers['if-none-match']);
    res.setHeader('Cache-Control', 'public, s-maxage=30');
    res.setHeader('ETag', result.etag);
    res.setHeader('X-Request-Id', requestId(req));
    if (result.notModified) {
      res.status(304).end();
      return;
    }
    res.status(200).json(result.body);
  }

  @Get('discovery/search')
  async search(@Query('q') q: string, @Req() req: AuthedRequest, @Res({ passthrough: true }) res: Response) {
    res.setHeader('Cache-Control', 'public, s-maxage=30');
    res.setHeader('X-Request-Id', requestId(req));
    return this.discovery.searchStories(q || '');
  }

  @Get('discovery/sections/:section')
  async section(
    @Param('section') section: string,
    @Req() req: AuthedRequest,
    @Res({ passthrough: true }) res: Response,
  ) {
    res.setHeader('Cache-Control', 'public, s-maxage=30');
    res.setHeader('X-Request-Id', requestId(req));
    return this.discovery.section(section);
  }

  @Get('me/continue-reading')
  @UseGuards(SessionAuthGuard)
  continueReading(@Req() req: AuthedRequest, @Res({ passthrough: true }) res: Response) {
    res.setHeader('Cache-Control', 'private, no-store');
    res.setHeader('X-Request-Id', requestId(req));
    return this.discovery.continueReading(req.session.userId as string);
  }
}
