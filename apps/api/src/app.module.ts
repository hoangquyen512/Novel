import { Module } from '@nestjs/common';
import { IdentityModule } from './identity/identity.module';
import { CatalogModule } from './catalog/catalog.module';
import { DiscoveryModule } from './discovery/discovery.module';

@Module({
  imports: [IdentityModule, CatalogModule, DiscoveryModule],
})
export class AppModule {}
