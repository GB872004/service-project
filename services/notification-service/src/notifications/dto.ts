import { NotificationEventType, PaginationQueryDto } from '@app/common';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { ArrayMaxSize, ArrayNotEmpty, IsArray, IsEnum, IsIn, IsObject, IsOptional, IsUUID } from 'class-validator';

export class CreateEventDto {
  @ApiProperty({ enum: NotificationEventType })
  @IsEnum(NotificationEventType)
  type: NotificationEventType;

  @ApiProperty({ type: [String], description: 'User ids to notify' })
  @IsArray() @ArrayNotEmpty() @ArrayMaxSize(1000) @IsUUID('all', { each: true })
  userIds: string[];

  @ApiPropertyOptional({ example: { milestoneId: 'uuid', milestoneTitle: 'Design', amount: 200 } })
  @IsOptional() @IsObject()
  data?: Record<string, unknown>;
}

export class ListNotificationsQuery extends PaginationQueryDto {
  @ApiPropertyOptional({ enum: ['true', 'false'], description: 'true = only unread' })
  @IsOptional() @IsIn(['true', 'false'])
  unread?: 'true' | 'false';
}
