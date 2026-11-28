import { Paginated } from '@app/common';
import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateEventDto, ListNotificationsQuery } from './dto';
import { TEMPLATES } from './templates';

@Injectable()
export class NotificationsService {
  constructor(private readonly prisma: PrismaService) {}

  /** One notification row per user. `dedupeKey` makes repeats (same key + user) a silent no-op. */
  async createFromEvent(event: CreateEventDto, dedupeKey?: string) {
    const { title, message } = TEMPLATES[event.type](event.data ?? {});
    const { count } = await this.prisma.notification.createMany({
      data: [...new Set(event.userIds)].map((userId) => ({
        userId,
        type: event.type,
        title,
        message,
        data: (event.data ?? undefined) as any,
        dedupeKey: dedupeKey ? `${dedupeKey}:${userId}` : null,
      })),
      skipDuplicates: true,
    });
    return { created: count };
  }

  async list(userId: string, q: ListNotificationsQuery) {
    const where = { userId, ...(q.unread === 'true' && { readAt: null }) };
    const [items, total] = await this.prisma.$transaction([
      this.prisma.notification.findMany({ where, orderBy: { createdAt: 'desc' }, skip: q.skip, take: q.limit }),
      this.prisma.notification.count({ where }),
    ]);
    return Paginated.of(items, total, q);
  }

  async unreadCount(userId: string) {
    return { count: await this.prisma.notification.count({ where: { userId, readAt: null } }) };
  }

  async markRead(userId: string, id: string) {
    const n = await this.prisma.notification.findFirst({ where: { id, userId } });
    if (!n) throw new NotFoundException('Notification not found');
    if (n.readAt) return n;
    return this.prisma.notification.update({ where: { id }, data: { readAt: new Date() } });
  }

  async markAllRead(userId: string) {
    const { count } = await this.prisma.notification.updateMany({ where: { userId, readAt: null }, data: { readAt: new Date() } });
    return { updated: count };
  }
}
