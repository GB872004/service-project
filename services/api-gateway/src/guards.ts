import { INTERNAL_SECRET_HEADER, JwtPayload, Role, USER_ID_HEADER, USER_ROLE_HEADER } from '@app/common';
import { CanActivate, ExecutionContext, ForbiddenException, Injectable, UnauthorizedException } from '@nestjs/common';
import { verify } from 'jsonwebtoken';
import { isPublic, ROLE_RULES } from './routes';

/**
 * 1) Removes identity headers sent by the client (so nobody can fake x-user-id).
 * 2) Verifies the Bearer access token (HS256, JWT_ACCESS_SECRET) unless the route is public.
 * 3) Puts the verified identity into x-user-id / x-user-role for the target service.
 */
@Injectable()
export class JwtAuthGuard implements CanActivate {
  canActivate(ctx: ExecutionContext): boolean {
    const req = ctx.switchToHttp().getRequest();
    const auth = req.headers.authorization;
    for (const h of [USER_ID_HEADER, USER_ROLE_HEADER, INTERNAL_SECRET_HEADER, 'authorization']) delete req.headers[h];
    if (isPublic(req.method, req.path)) return true;

    const token = typeof auth === 'string' && auth.startsWith('Bearer ') ? auth.slice(7) : null;
    if (!token) throw new UnauthorizedException('Missing bearer token');
    let payload: JwtPayload;
    try {
      payload = verify(token, process.env.JWT_ACCESS_SECRET!, { algorithms: ['HS256'] }) as JwtPayload;
    } catch {
      throw new UnauthorizedException('Invalid or expired token');
    }
    if (typeof payload.sub !== 'string' || !Object.values(Role).includes(payload.role)) {
      throw new UnauthorizedException('Malformed token payload');
    }
    req.headers[USER_ID_HEADER] = payload.sub;
    req.headers[USER_ROLE_HEADER] = payload.role;
    req.user = { userId: payload.sub, role: payload.role };
    return true;
  }
}

/** Enforces ROLE_RULES from routes.ts. Runs after JwtAuthGuard. */
@Injectable()
export class RolesGuard implements CanActivate {
  canActivate(ctx: ExecutionContext): boolean {
    const req = ctx.switchToHttp().getRequest();
    const rule = ROLE_RULES.find((r) => r.path.test(req.path));
    if (rule && !rule.roles.includes(req.user?.role)) {
      throw new ForbiddenException(`Requires role: ${rule.roles.join(' or ')}`);
    }
    return true;
  }
}
