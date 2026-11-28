import { Module } from '@nestjs/common';
import { DeadlineAlertsJob, MilestoneClient } from './deadline-alerts';
import { InternalController, NotificationsController } from './notifications.controller';
import { NotificationsService } from './notifications.service';

@Module({
  controllers: [NotificationsController, InternalController],
  providers: [NotificationsService, MilestoneClient, DeadlineAlertsJob],
})
export class NotificationsModule {}
