import { CurrentUser } from '@app/common';
import { Body, Controller, Get, Param, ParseUUIDPipe, Patch, Post, Query } from '@nestjs/common';
import { ApiSecurity, ApiTags } from '@nestjs/swagger';
import { DeadlineAlertsJob } from './deadline-alerts';
import { CreateEventDto, ListNotificationsQuery } from './dto';
import { NotificationsService } from './notifications.service';

/** For the logged-in user, through the gateway: /api/notifications/... */
@ApiTags('notifications')
@ApiSecurity('internal') @ApiSecurity('user-id') @ApiSecurity('user-role')
@Controller('notifications')
export class NotificationsController {
  constructor(private readonly service: NotificationsService) {}

  @Get()
  list(@CurrentUser('userId') userId: string, @Query() q: ListNotificationsQuery) {
    return this.service.list(userId, q);
  }

  @Get('unread-count')
  unreadCount(@CurrentUser('userId') userId: string) {
    return this.service.unreadCount(userId);
  }

  @Patch('read-all')
  markAllRead(@CurrentUser('userId') userId: string) {
    return this.service.markAllRead(userId);
  }

  @Patch(':id/read')
  markRead(@CurrentUser('userId') userId: string, @Param('id', ParseUUIDPipe) id: string) {
    return this.service.markRead(userId, id);
  }
}

/** Service-to-service only. Not reachable through the gateway (it only forwards /notifications/...). */
@ApiTags('internal')
@ApiSecurity('internal')
@Controller('internal')
export class InternalController {
  constructor(private readonly service: NotificationsService, private readonly deadlines: DeadlineAlertsJob) {}

  @Post('events')
  receive(@Body() event: CreateEventDto) {
    return this.service.createFromEvent(event);
  }

  /** Runs the hourly deadline check now (for testing and demos). */
  @Post('jobs/deadline-alerts')
  runDeadlineAlerts() {
    return this.deadlines.run();
  }
}
