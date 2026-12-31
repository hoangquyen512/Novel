import { Body, Controller, Get, Headers, HttpCode, Param, Patch, Post, Query, Req } from '@nestjs/common';
import { Request } from 'express';
import { assertInternalAdmin } from '../identity/internal-admin.controller';
import { parseFeedback, parseStatus, senderIp } from './feedback.rules';
import { FeedbackService } from './feedback.service';

/** Ai cũng gửi được, không cần đăng nhập và không dùng phiên nên không cần mã CSRF. */
@Controller('feedback')
export class FeedbackController {
  constructor(private readonly feedback: FeedbackService) {}

  @Post()
  @HttpCode(201)
  create(@Body() body: Record<string, unknown>, @Req() req: Request) {
    return this.feedback.create(parseFeedback(body, req.headers['user-agent'] || ''), senderIp(req.headers['x-forwarded-for'], req.ip));
  }
}

/** Trang quản trị gọi sau khi đã kiểm tra mật khẩu /admin. */
@Controller('internal/admin/feedback')
export class InternalFeedbackController {
  constructor(private readonly feedback: FeedbackService) {}

  @Get()
  list(@Headers('x-internal-admin') header: string | undefined, @Query() query: Record<string, unknown>) {
    assertInternalAdmin(header);
    return this.feedback.list(query);
  }

  @Patch(':id')
  setStatus(@Headers('x-internal-admin') header: string | undefined, @Param('id') id: string, @Body() body: { status?: unknown }) {
    assertInternalAdmin(header);
    return this.feedback.setStatus(id, parseStatus(body?.status));
  }
}
