import { NavLink, Outlet } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext';
import { NotificationBell } from '../features/notifications/NotificationBell';
import { ROUTES } from '../routes';

export function Layout() {
  const { user, logout } = useAuth();
  const links = ROUTES.filter((r) => r.nav && (!r.roles || (user && r.roles.includes(user.role))));
  return (
    <>
      <header className="topbar">
        <strong>Freelance Platform</strong>
        <nav aria-label="Main">
          {links.map((r) => (
            <NavLink key={r.path} to={r.path}>{r.nav}</NavLink>
          ))}
        </nav>
        <div className="topbar-right">
          <NotificationBell />
          <span className="muted">{user?.role}</span>
          <button onClick={logout}>Log out</button>
        </div>
      </header>
      <main>
        <Outlet />
      </main>
    </>
  );
}
