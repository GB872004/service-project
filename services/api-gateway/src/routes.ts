/**
 * THE routing table. /api/<prefix>/... is forwarded to <service>/<prefix>/... (the /api part is dropped).
 * New service or new prefix = add a line here (and the *_URL env var in docker-compose.yml).
 */
export interface ServiceRoute {
  /** First path segment after /api */
  prefixes: string[];
  /** Env var holding the service base URL */
  urlEnv: string;
  /** Fallback for running outside Docker */
  localUrl: string;
  name: string;
}

export const SERVICES: ServiceRoute[] = [
  { name: 'auth', prefixes: ['auth'], urlEnv: 'AUTH_SERVICE_URL', localUrl: 'http://localhost:3001' },
  { name: 'user', prefixes: ['users'], urlEnv: 'USER_SERVICE_URL', localUrl: 'http://localhost:3002' },
  { name: 'notification', prefixes: ['notifications'], urlEnv: 'NOTIFICATION_SERVICE_URL', localUrl: 'http://localhost:3003' },
  { name: 'project', prefixes: ['projects'], urlEnv: 'PROJECT_SERVICE_URL', localUrl: 'http://localhost:3004' },
  { name: 'milestone', prefixes: ['milestones'], urlEnv: 'MILESTONE_SERVICE_URL', localUrl: 'http://localhost:3005' },
  { name: 'approval', prefixes: ['approvals', 'submissions'], urlEnv: 'APPROVAL_SERVICE_URL', localUrl: 'http://localhost:3006' },
  { name: 'payment', prefixes: ['payments'], urlEnv: 'PAYMENT_SERVICE_URL', localUrl: 'http://localhost:3007' },
];

export const serviceUrl = (s: ServiceRoute) => process.env[s.urlEnv] ?? s.localUrl;

export function findService(path: string): ServiceRoute | undefined {
  const prefix = path.split('?')[0].split('/')[2]; // /api/<prefix>/...
  return SERVICES.find((s) => s.prefixes.includes(prefix));
}
