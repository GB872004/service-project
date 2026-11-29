import { ReactNode } from 'react';
import { Role } from './auth/AuthContext';
import { NotificationsPage } from './features/notifications/NotificationsPage';
import { ProjectDetailsPage } from './features/projects/ProjectDetailsPage';
import { ProjectsPage } from './features/projects/ProjectsPage';
import { Placeholder } from './pages/Placeholder';

/**
 * Every page behind login, in one table. `nav` = shown in the menu. `roles` = who may open it.
 * Members: replace your <Placeholder> with your real page component.
 */
export interface AppRoute { path: string; nav?: string; roles?: Role[]; element: ReactNode }

export const ROUTES: AppRoute[] = [
  { path: '/projects', nav: 'Projects', element: <ProjectsPage /> },
  { path: '/projects/:id', element: <ProjectDetailsPage /> },
  { path: '/milestones', nav: 'Milestones', element: <Placeholder title="Milestone dashboard" owner="Member 3" /> },
  { path: '/submissions', nav: 'Submissions', element: <Placeholder title="Submissions" owner="Member 4" /> },
  { path: '/reviews', nav: 'Reviews', roles: ['client'], element: <Placeholder title="Review submissions" owner="Member 4" /> },
  { path: '/payments', nav: 'Payments', element: <Placeholder title="Payment dashboard" owner="Member 5" /> },
  { path: '/notifications', element: <NotificationsPage /> },
  { path: '/profile', nav: 'Profile', element: <Placeholder title="My profile" owner="Member 1" /> },
  { path: '/admin/users', nav: 'Users', roles: ['admin'], element: <Placeholder title="Admin: users" owner="Member 1" /> },
];
