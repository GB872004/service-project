import { api, request } from '../../api/client';

export interface Notification {
  id: string;
  type: string;
  title: string;
  message: string;
  data: Record<string, unknown> | null;
  readAt: string | null;
  createdAt: string;
}

/** Fired after anything changes read state, so the bell refreshes immediately. */
export const notifyChanged = () => window.dispatchEvent(new Event('notifications:changed'));

export const notificationsApi = {
  list: (page: number, unreadOnly: boolean) =>
    request<Notification[]>(`/notifications?page=${page}&limit=20${unreadOnly ? '&unread=true' : ''}`),
  unreadCount: () => api<{ count: number }>('/notifications/unread-count'),
  markRead: (id: string) => api(`/notifications/${id}/read`, { method: 'PATCH' }),
  markAllRead: () => api('/notifications/read-all', { method: 'PATCH' }),
};
