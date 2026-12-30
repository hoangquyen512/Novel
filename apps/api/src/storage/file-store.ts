import * as fs from 'fs';
import * as path from 'path';
import type { PrismaClient } from '@prisma/client';

/** Nơi giữ ảnh bìa, ảnh trong chương và file Word đang nhập. Đường dẫn luôn tương đối, dùng dấu "/". */
export abstract class FileStore {
  abstract save(file: string, data: Buffer): Promise<void>;
  abstract read(file: string): Promise<Buffer | null>;
  /** Xóa một file, hoặc mọi file trong thư mục khi đường dẫn kết thúc bằng "/". */
  abstract remove(target: string): Promise<void>;
  /** File Word đã nhập xong. Trên máy thì giữ lại, trong cơ sở dữ liệu thì xóa cho đỡ tốn chỗ. */
  abstract doneWithImport(file: string): Promise<void>;
}

export class DiskFileStore extends FileStore {
  readonly root: string;

  constructor(root: string) {
    super();
    this.root = path.resolve(root);
  }

  private at(file: string) {
    const full = path.resolve(this.root, file);
    if (!full.startsWith(this.root + path.sep)) throw new Error('Đường dẫn file không hợp lệ.');
    return full;
  }

  async save(file: string, data: Buffer) {
    const full = this.at(file);
    await fs.promises.mkdir(path.dirname(full), { recursive: true });
    await fs.promises.writeFile(full, data);
  }

  async read(file: string) {
    return fs.promises.readFile(this.at(file)).catch((error: NodeJS.ErrnoException) => {
      if (error.code === 'ENOENT') return null;
      throw error;
    });
  }

  async remove(target: string) {
    await fs.promises.rm(this.at(target), { recursive: target.endsWith('/'), force: true });
  }

  async doneWithImport() {}
}

export class DatabaseFileStore extends FileStore {
  constructor(private readonly prisma: PrismaClient) {
    super();
  }

  async save(file: string, content: Buffer) {
    const data = new Uint8Array(content);
    await this.prisma.storedFile.upsert({ where: { path: file }, create: { path: file, data }, update: { data } });
  }

  async read(file: string) {
    const row = await this.prisma.storedFile.findUnique({ where: { path: file }, select: { data: true } });
    return row ? Buffer.from(row.data) : null;
  }

  async remove(target: string) {
    await this.prisma.storedFile.deleteMany({ where: target.endsWith('/') ? { path: { startsWith: target } } : { path: target } });
  }

  doneWithImport(file: string) {
    return this.remove(file);
  }
}

export function createFileStore(prisma: PrismaClient): FileStore {
  return process.env.FILE_STORE === 'db'
    ? new DatabaseFileStore(prisma)
    : new DiskFileStore(process.env.UPLOAD_DIR || './uploads');
}
