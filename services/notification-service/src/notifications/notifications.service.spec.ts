import { NotificationEventType } from '@app/common';
import { NotificationsService } from './notifications.service';
import { TEMPLATES } from './templates';

describe('NotificationsService.createFromEvent', () => {
  const createMany = jest.fn().mockResolvedValue({ count: 2 });
  const service = new NotificationsService({ notification: { createMany } } as any);
  const a = '11111111-1111-4111-8111-111111111111';
  const b = '22222222-2222-4222-8222-222222222222';

  it('creates one row per unique user with rendered text and per-user dedupe keys', async () => {
    await service.createFromEvent(
      { type: NotificationEventType.PAYMENT_COMPLETED, userIds: [a, b, a], data: { amount: 200, milestoneTitle: 'Logo' } },
      'k',
    );
    const rows = createMany.mock.calls[0][0].data;
    expect(rows).toHaveLength(2);
    expect(rows[0]).toMatchObject({ userId: a, title: 'Payment completed', message: 'Payment of 200 for "Logo" was completed.', dedupeKey: `k:${a}` });
    expect(createMany.mock.calls[0][0].skipDuplicates).toBe(true);
  });
});

it('has a template for every event type', () => {
  for (const t of Object.values(NotificationEventType)) expect(TEMPLATES[t]({}).title).toBeTruthy();
});
