import { Module } from '@nestjs/common';
import { IdentityModule } from '../identity/identity.module';
import { ChaptersController } from './chapters.controller';
import { ChaptersService } from './chapters.service';
import { ImportsService } from './imports.service';
import { PublishingController } from './publishing.controller';
import { PublishingService } from './publishing.service';
import { ReadingController } from './reading.controller';
import { ReadingService } from './reading.service';
import { StoriesController } from './stories.controller';
import { StoriesService } from './stories.service';

@Module({
  imports: [IdentityModule],
  controllers: [StoriesController, ChaptersController, PublishingController, ReadingController],
  providers: [StoriesService, ChaptersService, ImportsService, PublishingService, ReadingService],
  exports: [StoriesService],
})
export class CatalogModule {}
