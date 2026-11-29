import { useCallback, useEffect, useState } from 'react';
import { PageMeta } from '../../api/client';
import { Notification, notificationsApi, notifyChanged } from './api';

export function NotificationsPage() {
  const [items, setItems] = useState<Notification[]>([]);
  const [meta, setMeta] = useState<PageMeta | undefined>();
  const [page, setPage] = useState(1);
  const [unreadOnly, setUnreadOnly] = useState(false);
  const [error, setError] = useState('');

  const load = useCallback(() => {
    notificationsApi
      .list(page, unreadOnly)
      .then((r) => {
        // Marking items read can remove the current page (unread filter): jump back to the last real page.
        if (r.meta && page > r.meta.totalPages) return setPage(r.meta.totalPages);
        setItems(r.data); setMeta(r.meta); setError('');
      })
      .catch((e) => setError(e.message));
  }, [page, unreadOnly]);

  useEffect(load, [load]);

  const act = (p: Promise<unknown>) => p.then(() => { load(); notifyChanged(); }).catch((e) => setError(e.message));

  return (
    <section>
      <h1>Notification Center</h1>
      <div className="toolbar">
        <label>
          <input type="checkbox" checked={unreadOnly} onChange={(e) => { setUnreadOnly(e.target.checked); setPage(1); }} /> Unread only
        </label>
        <button onClick={() => act(notificationsApi.markAllRead())}>Mark all as read</button>
      </div>
      {error && <p role="alert" className="error">{error}</p>}
      {items.length === 0 && !error && <p className="muted">No notifications.</p>}
      <ul className="notifications">
        {items.map((n) => (
          <li key={n.id} className={n.readAt ? 'read' : 'unread'}>
            <div>
              <strong>{n.title}</strong>
              <p>{n.message}</p>
              <small className="muted">{new Date(n.createdAt).toLocaleString()}</small>
            </div>
            {!n.readAt && <button onClick={() => act(notificationsApi.markRead(n.id))}>Mark read</button>}
          </li>
        ))}
      </ul>
      {meta && meta.totalPages > 1 && (
        <nav className="pager" aria-label="Pages">
          <button disabled={page <= 1} onClick={() => setPage(page - 1)}>Previous</button>
          <span>Page {meta.page} of {meta.totalPages}</span>
          <button disabled={page >= meta.totalPages} onClick={() => setPage(page + 1)}>Next</button>
        </nav>
      )}
    </section>
  );
}
