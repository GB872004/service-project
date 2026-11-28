import { NotificationEventType as T } from '@app/common';

type Data = Record<string, any>;
const m = (d: Data) => (d.milestoneTitle ? `"${d.milestoneTitle}"` : 'a milestone');
const p = (d: Data) => (d.projectTitle ? `"${d.projectTitle}"` : 'a project');

/** Message text per event type. `data` comes from the sending service; every field is optional. */
export const TEMPLATES: Record<T, (d: Data) => { title: string; message: string }> = {
  [T.USER_REGISTERED]: () => ({ title: 'Welcome!', message: 'Your account has been created.' }),
  [T.PROJECT_CREATED]: (d) => ({ title: 'Project created', message: `Project ${p(d)} was created.` }),
  [T.FREELANCER_ASSIGNED]: (d) => ({ title: 'New project assignment', message: `You were assigned to project ${p(d)}.` }),
  [T.MILESTONE_CREATED]: (d) => ({ title: 'New milestone', message: `Milestone ${m(d)} was added to project ${p(d)}.` }),
  [T.MILESTONE_DEADLINE_NEAR]: (d) => ({
    title: 'Deadline approaching',
    message: `Milestone ${m(d)} is due ${d.deadline ? new Date(d.deadline).toUTCString() : 'soon'}.`,
  }),
  [T.SUBMISSION_SENT]: (d) => ({ title: 'New submission', message: `A deliverable was submitted for ${m(d)}.` }),
  [T.SUBMISSION_APPROVED]: (d) => ({ title: 'Submission approved', message: `Your submission for ${m(d)} was approved.` }),
  [T.SUBMISSION_REJECTED]: (d) => ({ title: 'Submission rejected', message: `Your submission for ${m(d)} was rejected.` }),
  [T.REVISION_REQUESTED]: (d) => ({ title: 'Revision requested', message: `The client requested changes for ${m(d)}.` }),
  [T.PAYMENT_COMPLETED]: (d) => ({
    title: 'Payment completed',
    message: `Payment${d.amount != null ? ` of ${d.amount}` : ''} for ${m(d)} was completed.`,
  }),
  [T.PAYMENT_FAILED]: (d) => ({ title: 'Payment failed', message: `Payment for ${m(d)} failed.` }),
};
