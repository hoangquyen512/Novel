import { Module } from '@nestjs/common';
import { IdentityModule } from './identity/identity.module';
import { CatalogModule } from './catalog/catalog.module';
import { DiscoveryModule } from './discovery/discovery.module';
import { FeedbackModule } from './feedback/feedback.module';

@Module({
  imports: [IdentityModule, CatalogModule, DiscoveryModule, FeedbackModule],
})
export class AppModule {}
