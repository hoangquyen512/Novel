import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import { NestExpressApplication } from '@nestjs/platform-express';
import session from 'express-session';
import cookieParser from 'cookie-parser';
import * as fs from 'fs';
import * as path from 'path';
import { AppModule } from './app.module';
import { ProblemDetailsFilter } from './common/problem.filter';
import { PrismaService } from './prisma.service';
import { PrismaSessionStore } from './identity/session.store';
import { FileStore } from './storage/file-store';
import { serveUploads } from './storage/uploads.middleware';

function loadEnv() {
  const envPath = path.join(__dirname, '..', '.env');
  if (!fs.existsSync(envPath)) return;
  for (const raw of fs.readFileSync(envPath, 'utf8').split(/\r?\n/)) {
    const line = raw.trim();
    if (!line || line.startsWith('#')) continue;
    const eq = line.indexOf('=');
    if (eq <= 0) continue;
    const key = line.slice(0, eq).trim();
    if (!key || process.env[key] != null) continue;
    let val = line.slice(eq + 1).trim();
    if (
      (val.startsWith('"') && val.endsWith('"')) ||
      (val.startsWith("'") && val.endsWith("'"))
    ) {
      val = val.slice(1, -1);
    }
    process.env[key] = val;
  }
}

async function bootstrap() {
  loadEnv();
  if (process.env.NODE_ENV === 'production' && (process.env.SESSION_SECRET || '').length < 32) {
    throw new Error('Thiếu SESSION_SECRET (ít nhất 32 ký tự).');
  }
  const app = await NestFactory.create<NestExpressApplication>(AppModule, {
    logger: ['error', 'warn', 'log'],
    bodyParser: false,
  });
  // Render và Vercel đứng trước API: thiếu dòng này thì cookie phiên "secure" không được gửi.
  app.set('trust proxy', 1);
  app.useBodyParser('json', { limit: '5mb' });
  app.useBodyParser('urlencoded', { extended: true, limit: '5mb' });

  const prisma = app.get(PrismaService);
  app.use('/api/v1/uploads', serveUploads(app.get(FileStore)));

  app.setGlobalPrefix('api/v1');
  app.useGlobalFilters(new ProblemDetailsFilter());
  app.use(cookieParser());

  const origins = (process.env.CORS_ORIGIN || 'http://localhost:3456,http://127.0.0.1:3456')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  app.enableCors({
    origin: origins.length === 1 ? origins[0] : origins,
    credentials: true,
  });

  app.use(
    session({
      name: 'qc.sid',
      secret: process.env.SESSION_SECRET || 'dev-insecure-secret-change-me',
      resave: false,
      saveUninitialized: false,
      store: new PrismaSessionStore(prisma),
      cookie: {
        httpOnly: true,
        secure: process.env.COOKIE_SECURE === 'true',
        sameSite: 'lax',
        maxAge: 1000 * 60 * 60 * 24 * 7,
      },
    }),
  );

  // Ensure session.userId is available to PrismaSessionStore.set
  app.use((req: any, _res: any, next: any) => {
    const s = req.session as session.Session & { userId?: string };
    if (s?.userId) {
      (s as any).userId = s.userId;
    }
    next();
  });

  const port = Number(process.env.API_PORT || process.env.PORT || 4000);
  await app.listen(port, '0.0.0.0');
  console.log(`QinComic API listening on http://localhost:${port}/api/v1`);
}

bootstrap();
