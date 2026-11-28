import { INTERNAL_SECRET_HEADER } from './roles';

export enum NotificationEventType {
  USER_REGISTERED = 'user.registered',
  PROJECT_CREATED = 'project.created',
  FREELANCER_ASSIGNED = 'project.freelancer_assigned',
  MILESTONE_CREATED = 'milestone.created',
  MILESTONE_DEADLINE_NEAR = 'milestone.deadline_near',
  SUBMISSION_SENT = 'submission.sent',
  SUBMISSION_APPROVED = 'submission.approved',
  SUBMISSION_REJECTED = 'submission.rejected',
  REVISION_REQUESTED = 'submission.revision_requested',
  PAYMENT_COMPLETED = 'payment.completed',
  PAYMENT_FAILED = 'payment.failed',
}

/** Body of POST /internal/events on notification-service. One event notifies the listed users. */
export interface NotificationEvent {
  type: NotificationEventType;
  /** Users to notify. */
  userIds: string[];
  /** Free-form context: projectId, milestoneId, amount ... used to fill the message text. */
  data?: Record<string, unknown>;
}

/**
 * Fire-and-forget: a notification failure must never break the caller's request.
 * Needs NOTIFICATION_SERVICE_URL and INTERNAL_SECRET in the environment.
 */
export async function sendNotificationEvent(event: NotificationEvent): Promise<void> {
  try {
    await fetch(`${process.env.NOTIFICATION_SERVICE_URL}/internal/events`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', [INTERNAL_SECRET_HEADER]: process.env.INTERNAL_SECRET ?? '' },
      body: JSON.stringify(event),
      signal: AbortSignal.timeout(3000),
    });
  } catch (e) {
    console.warn(`[notify] could not send ${event.type}: ${(e as Error).message}`);
  }
}
