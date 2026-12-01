import { useEffect, useState } from 'react';
import { Link, NavLink, Outlet } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext';
import { NotificationBell } from '../features/notifications/NotificationBell';
import { usersApi } from '../features/users/api';
import { Avatar } from '../features/users/Avatar';
import { ROUTES } from '../routes';
import { useTheme } from '../theme/ThemeContext';
import { IconLayers, IconLogOut, IconMoon, IconSun } from '../ui/Icons';

export function Layout() {
  const { user, logout } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const [displayName, setDisplayName] = useState('');
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);

  useEffect(() => {
    if (!user) return;
    usersApi
      .getMe()
      .then((me) => {
        setDisplayName(me.name);
        setAvatarUrl(me.avatarUrl);
      })
      .catch(() => undefined);
  }, [user]);

  const navLinks = ROUTES.filter(
    (r) => r.nav && r.path !== '/profile' && (!r.roles || (user && r.roles.includes(user.role))),
  );

  const label = displayName || user?.role || 'Account';

  return (
    <>
      <header className="topbar">
        <div className="topbar-inner">
          <Link to="/projects" className="brand-link">
            <span className="brand-logo">
              <IconLayers size={18} />
            </span>
            <span className="brand-name">MilestoneFlow</span>
          </Link>

          <nav className="main-nav" aria-label="Main navigation">
            {navLinks.map((r) => (
              <NavLink
                key={r.path}
                to={r.path}
                className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}
              >
                {r.nav}
              </NavLink>
            ))}
          </nav>

          <div className="topbar-right">
            <button
              type="button"
              className="icon-btn"
              onClick={toggleTheme}
              title={theme === 'light' ? 'Switch to dark mode' : 'Switch to light mode'}
              aria-label="Toggle theme"
            >
              {theme === 'light' ? <IconMoon size={17} /> : <IconSun size={17} />}
            </button>

            <NotificationBell />

            <Link to="/profile" className="user-menu-chip" title="My profile">
              <Avatar name={label} avatarUrl={avatarUrl} size="sm" />
              <span>{label}</span>
            </Link>

            <button
              type="button"
              className="icon-btn"
              onClick={logout}
              title="Sign out"
              aria-label="Sign out"
            >
              <IconLogOut size={17} />
            </button>
          </div>
        </div>
      </header>

      <main>
        <Outlet />
      </main>
    </>
  );
}
