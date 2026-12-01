import { Role } from '@app/common';
import { ForbiddenException, UnauthorizedException } from '@nestjs/common';
import { sign } from 'jsonwebtoken';
import { JwtAuthGuard, RolesGuard } from './guards';
import { isRateLimited } from './routes';

process.env.JWT_ACCESS_SECRET = 'test-secret';
const ctx = (req: any): any => ({ switchToHttp: () => ({ getRequest: () => req }) });
const req = (method: string, path: string, headers: Record<string, string> = {}) => ({ method, path, headers });
const bearer = (payload: object, secret = 'test-secret', opts = {}) => `Bearer ${sign(payload, secret, opts)}`;

describe('JwtAuthGuard', () => {
  const guard = new JwtAuthGuard();

  it('lets public routes through and strips spoofed identity headers', () => {
    const r = req('POST', '/api/auth/login', { 'x-user-id': 'hacker', 'x-user-role': 'admin', 'x-internal-secret': 'x' });
    expect(guard.canActivate(ctx(r))).toBe(true);
    expect(r.headers).toEqual({});
  });

  it('rejects a missing, forged or expired token', () => {
    expect(() => guard.canActivate(ctx(req('GET', '/api/projects')))).toThrow(UnauthorizedException);
    const forged = req('GET', '/api/projects', { authorization: bearer({ sub: 'u1', role: 'admin' }, 'wrong') });
    expect(() => guard.canActivate(ctx(forged))).toThrow(UnauthorizedException);
    const expired = req('GET', '/api/projects', { authorization: bearer({ sub: 'u1', role: 'client' }, 'test-secret', { expiresIn: -10 }) });
    expect(() => guard.canActivate(ctx(expired))).toThrow(UnauthorizedException);
  });

  it('rejects an unknown role', () => {
    const r = req('GET', '/api/projects', { authorization: bearer({ sub: 'u1', role: 'superuser' }) });
    expect(() => guard.canActivate(ctx(r))).toThrow(UnauthorizedException);
  });

  it('replaces the token with verified identity headers', () => {
    const r: any = req('GET', '/api/projects', { authorization: bearer({ sub: 'u1', role: 'client' }), 'x-user-id': 'fake' });
    expect(guard.canActivate(ctx(r))).toBe(true);
    expect(r.headers).toEqual({ 'x-user-id': 'u1', 'x-user-role': 'client' });
  });
});

describe('RolesGuard', () => {
  const guard = new RolesGuard();
  it('allows admins and blocks others on /api/users/admin', () => {
    expect(guard.canActivate(ctx({ path: '/api/users/admin/users', user: { role: Role.ADMIN } }))).toBe(true);
    expect(() => guard.canActivate(ctx({ path: '/api/users/admin/users', user: { role: Role.CLIENT } }))).toThrow(ForbiddenException);
  });
  it('allows any logged-in role on unlisted paths', () => {
    expect(guard.canActivate(ctx({ path: '/api/projects', user: { role: Role.FREELANCER } }))).toBe(true);
  });
});

describe('isRateLimited', () => {
  it('limits only login and signup', () => {
    expect(isRateLimited('/api/auth/login')).toBe(true);
    expect(isRateLimited('/api/auth/signup')).toBe(true);
    expect(isRateLimited('/api/auth/refresh')).toBe(false);
    expect(isRateLimited('/api/auth/logout')).toBe(false);
    expect(isRateLimited('/api/notifications')).toBe(false);
  });
});
