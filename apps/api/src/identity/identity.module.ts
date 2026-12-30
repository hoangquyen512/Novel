import { Module } from '@nestjs/common';
import { PrismaService } from '../prisma.service';
import { AuditService } from '../common/audit.service';
import { IdentityService } from './identity.service';
import {
  AdminUsersController,
  AuthController,
  AuthorsController,
  MeController,
} from './auth.controller';
import { InternalAdminController } from './internal-admin.controller';
import { SessionAuthGuard, CsrfGuard } from './auth.guards';
import { FileStore, createFileStore } from '../storage/file-store';

@Module({
  controllers: [AuthController, MeController, AdminUsersController, AuthorsController, InternalAdminController],
  providers: [
    PrismaService,
    { provide: FileStore, useFactory: createFileStore, inject: [PrismaService] },
    AuditService,
    IdentityService,
    SessionAuthGuard,
    CsrfGuard,
  ],
  exports: [IdentityService, PrismaService, FileStore, SessionAuthGuard, CsrfGuard],
})
export class IdentityModule {}
