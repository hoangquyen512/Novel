import {
  ExceptionFilter,
  Catch,
  ArgumentsHost,
  HttpException,
  HttpStatus,
  PayloadTooLargeException,
} from '@nestjs/common';
import { Request, Response } from 'express';
import { MulterError } from 'multer';
import { Prisma } from '@prisma/client';
import { ProblemDetailsException } from './problem';

@Catch()
export class ProblemDetailsFilter implements ExceptionFilter {
  catch(exception: unknown, host: ArgumentsHost) {
    const ctx = host.switchToHttp();
    const res = ctx.getResponse<Response>();
    const req = ctx.getRequest<Request>();
    const requestId =
      (req.headers['x-request-id'] as string) ||
      `req_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;

    if (exception instanceof ProblemDetailsException) {
      res.status(exception.status).type('application/problem+json').json({
        type: `https://api.qincomic.local/problems/${exception.code.toLowerCase().replace(/_/g, '-')}`,
        title: exception.title,
        status: exception.status,
        detail: exception.detail,
        code: exception.code,
        instance: req.originalUrl,
        requestId,
        ...(exception.errors ? { errors: exception.errors } : {}),
        ...(exception.extra || {}),
      });
      return;
    }

    // Interceptor của Nest đổi LIMIT_FILE_SIZE thành PayloadTooLargeException trước khi tới đây.
    const nestTooBig = exception instanceof PayloadTooLargeException;
    if (nestTooBig || exception instanceof MulterError) {
      const tooBig = nestTooBig || exception.code === 'LIMIT_FILE_SIZE';
      res.status(tooBig ? 413 : 400).type('application/problem+json').json({
        type: `https://api.qincomic.local/problems/${tooBig ? 'payload-too-large' : 'validation-failed'}`,
        title: tooBig ? 'Payload Too Large' : 'Validation Failed',
        status: tooBig ? 413 : 400,
        detail: tooBig
          ? /\/(imports|publishing)/.test(req.originalUrl)
            ? 'File tải lên tối đa 20MB.'
            : req.originalUrl.includes('/images')
              ? 'Ảnh trong chương tối đa 5MB.'
              : req.originalUrl.includes('/avatar')
                ? 'Avatar tối đa 2MB.'
              : 'Ảnh bìa tối đa 10MB.'
          : 'Tệp tải lên không hợp lệ.',
        code: tooBig ? 'PAYLOAD_TOO_LARGE' : 'VALIDATION_FAILED',
        instance: req.originalUrl,
        requestId,
      });
      return;
    }

    if (exception instanceof Prisma.PrismaClientKnownRequestError && exception.code === 'P2028') {
      res.status(503).type('application/problem+json').json({
        type: 'https://api.qincomic.local/problems/transaction-timeout',
        title: 'Service Unavailable',
        status: 503,
        detail: 'Thao tác quá lâu và bị hủy. Hãy thử lại; với nhập Word nhiều chương hãy đợi thêm hoặc tách file nhỏ hơn.',
        code: 'TRANSACTION_TIMEOUT',
        instance: req.originalUrl,
        requestId,
      });
      return;
    }

    if (exception instanceof Prisma.PrismaClientKnownRequestError && exception.code === 'P2002') {
      res.status(400).type('application/problem+json').json({
        type: 'https://api.qincomic.local/problems/validation-failed',
        title: 'Validation Failed',
        status: 400,
        detail: 'Dữ liệu bị trùng (slug hoặc tag).',
        code: 'VALIDATION_FAILED',
        instance: req.originalUrl,
        requestId,
        errors: [{ field: 'slug', code: 'NOT_UNIQUE', message: 'Giá trị đã tồn tại.' }],
      });
      return;
    }

    if (exception instanceof HttpException) {
      const status = exception.getStatus();
      const body = exception.getResponse();
      const detail =
        typeof body === 'string'
          ? body
          : ((body as { message?: string | string[] }).message &&
              (Array.isArray((body as { message: string[] }).message)
                ? (body as { message: string[] }).message.join('; ')
                : String((body as { message: string }).message))) ||
            exception.message;
      res.status(status).type('application/problem+json').json({
        type: 'https://api.qincomic.local/problems/http-exception',
        title: HttpStatus[status] || 'Error',
        status,
        detail: typeof detail === 'string' ? detail : 'Yêu cầu không hợp lệ.',
        code: status === 401 ? 'AUTH_REQUIRED' : status === 403 ? 'FORBIDDEN' : 'VALIDATION_FAILED',
        instance: req.originalUrl,
        requestId,
      });
      return;
    }

    console.error('[INTERNAL_ERROR]', exception);
    res.status(500).type('application/problem+json').json({
      type: 'https://api.qincomic.local/problems/internal-error',
      title: 'Internal Error',
      status: 500,
      detail: 'Đã xảy ra lỗi hệ thống. Vui lòng thử lại sau.',
      code: 'INTERNAL_ERROR',
      instance: req.originalUrl,
      requestId,
    });
  }
}
