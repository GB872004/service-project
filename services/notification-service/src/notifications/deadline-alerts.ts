import { internalRequest, NotificationEventType } from '@app/common';
import { Injectable, Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { NotificationsService } from './notifications.service';

/** Contract with Member 3: GET /internal/milestones/due-soon?hours=24 on milestone-service returns these
 *  (only milestones not yet approved/paid). */
export interface DueMilestone {
  id: string;
  title: string;
  deadline: string;
  projectId: string;
  clientId: string;
  freelancerId: string;
}

@Injectable()
export class MilestoneClient {
  async dueSoon(hours: number): Promise<DueMilestone[]> {
    if (process.env.MILESTONE_STUB === 'true') {
      // shortcut: fake data until milestone-service exists; set MILESTONE_STUB=false when Member 3 ships due-soon.
      return [{
        id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
        title: 'Stub milestone (fake data)',
        deadline: new Date(Date.now() + (hours / 2) * 3600_000).toISOString(),
        projectId: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
        clientId: '22222222-2222-4222-8222-222222222222',
        freelancerId: '11111111-1111-4111-8111-111111111111', // = default user of scripts/dev-token.js
      }];
    }
    const base = process.env.MILESTONE_SERVICE_URL ?? 'http://localhost:3005';
    return internalRequest<DueMilestone[]>('GET', `${base}/internal/milestones/due-soon?hours=${hours}`);
  }
}

@Injectable()
export class DeadlineAlertsJob {
  private readonly log = new Logger(DeadlineAlertsJob.name);
  constructor(private readonly milestones: MilestoneClient, private readonly notifications: NotificationsService) {}

  @Cron(CronExpression.EVERY_HOUR)
  async scheduled() {
    await this.run().catch((e) => this.log.error(`deadline alerts failed: ${e.message}`));
  }

  /** Alerts the client and freelancer of each milestone due soon, at most once per day each. */
  async run() {
    const hours = Number(process.env.DEADLINE_ALERT_HOURS ?? 24);
    const due = await this.milestones.dueSoon(hours);
    const today = new Date().toISOString().slice(0, 10);
    let created = 0;
    for (const m of due) {
      const r = await this.notifications.createFromEvent(
        {
          type: NotificationEventType.MILESTONE_DEADLINE_NEAR,
          userIds: [m.clientId, m.freelancerId],
          data: { milestoneId: m.id, milestoneTitle: m.title, deadline: m.deadline, projectId: m.projectId },
        },
        `deadline:${m.id}:${today}`,
      );
      created += r.created;
    }
    this.log.log(`deadline check: ${due.length} milestone(s) due within ${hours}h, ${created} alert(s) created`);
    return { milestones: due.length, created };
  }
}
