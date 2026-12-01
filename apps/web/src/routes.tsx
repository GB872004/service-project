import { ReactNode } from 'react';
import { Role } from './auth/AuthContext';
import { NotificationsPage } from './features/notifications/NotificationsPage';
import { AdminUsersPage } from './features/users/AdminUsersPage';
import { ProfilePage } from './features/users/ProfilePage';
import { PublicProfilePage } from './features/users/PublicProfilePage';
import { Placeholder } from './pages/Placeholder';

/**
 * Every page behind login, in one table. `nav` = shown in the menu. `roles` = who may open it.
 * Members: replace your <Placeholder> with your real page component.
 */
export interface AppRoute { path: string; nav?: string; roles?: Role[]; element: ReactNode }

export const ROUTES: AppRoute[] = [
  { path: '/projects', nav: 'Projects', element: <Placeholder title="Projects dashboard" owner="Member 2" /> },
  { path: '/projects/:id', element: <Placeholder title="Project details" owner="Member 2" /> },
  { path: '/milestones', nav: 'Milestones', element: <Placeholder title="Milestone dashboard" owner="Member 3" /> },
  { path: '/submissions', nav: 'Submissions', element: <Placeholder title="Submissions" owner="Member 4" /> },
  { path: '/reviews', nav: 'Reviews', roles: ['client'], element: <Placeholder title="Review submissions" owner="Member 4" /> },
  { path: '/payments', nav: 'Payments', element: <Placeholder title="Payment dashboard" owner="Member 5" /> },
  { path: '/notifications', element: <NotificationsPage /> },
  { path: '/profile', nav: 'Profile', element: <ProfilePage /> },
  { path: '/users/:id', element: <PublicProfilePage /> },
  { path: '/admin/users', nav: 'Users', roles: ['admin'], element: <AdminUsersPage /> },
];
