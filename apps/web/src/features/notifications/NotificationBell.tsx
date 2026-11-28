import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { notificationsApi } from './api';

const POLL_MS = 30_000; // shortcut: polling; switch to SSE/WebSocket if near-instant alerts are ever needed.

export function NotificationBell() {
  const [count, setCount] = useState(0);

  useEffect(() => {
    const load = () => notificationsApi.unreadCount().then((r) => setCount(r.count)).catch(() => {});
    load();
    const timer = setInterval(load, POLL_MS);
    window.addEventListener('notifications:changed', load);
    return () => {
      clearInterval(timer);
      window.removeEventListener('notifications:changed', load);
    };
  }, []);

  return (
    <Link to="/notifications" className="bell" aria-label={`Notifications, ${count} unread`}>
      <span aria-hidden="true">🔔</span>
      {count > 0 && <span className="badge" aria-hidden="true">{count > 99 ? '99+' : count}</span>}
    </Link>
  );
}
