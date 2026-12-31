import { Module } from '@nestjs/common';
import { IdentityModule } from '../identity/identity.module';
import { FeedbackController, InternalFeedbackController } from './feedback.controller';
import { FeedbackService } from './feedback.service';

@Module({
  imports: [IdentityModule],
  controllers: [FeedbackController, InternalFeedbackController],
  providers: [FeedbackService],
})
export class FeedbackModule {}
