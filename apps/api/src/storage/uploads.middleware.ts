import type { NextFunction, Request, Response } from 'express';
import type { FileStore } from './file-store';

const TYPES: Record<string, string> = { webp: 'image/webp', png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg' };

/** Trả ảnh đã lưu. Chỉ trả ảnh: file Word đang nhập nằm cùng kho nhưng không ai tải được qua đây. */
export function serveUploads(files: FileStore) {
  return async (req: Request, res: Response, next: NextFunction) => {
    if (req.method !== 'GET' && req.method !== 'HEAD') return next();
    let file = '';
    try {
      file = decodeURIComponent(req.path).replace(/^\/+/, '');
    } catch {
      // đường dẫn hỏng: rơi xuống 404
    }
    const type = TYPES[file.split('.').pop()?.toLowerCase() || ''];
    if (!type || !/^[\w./-]+$/.test(file) || file.includes('..')) {
      res.status(404).end();
      return;
    }
    try {
      const data = await files.read(file);
      if (!data) {
        res.status(404).end();
        return;
      }
      res.setHeader('Content-Type', type);
      res.setHeader('Cache-Control', 'public, max-age=300');
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.send(data);
    } catch (error) {
      next(error);
    }
  };
}
