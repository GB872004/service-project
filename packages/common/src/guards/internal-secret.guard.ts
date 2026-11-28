import { CanActivate, ExecutionContext, ForbiddenException, Injectable, SetMetadata } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { timingSafeEqual } from 'crypto';
import { INTERNAL_SECRET_HEADER } from '../roles';

const SKIP = 'skipInternalSecret';
/** Mark a route (e.g. /health) as callable without the internal secret. */
export const SkipInternalSecret = () => SetMetadata(SKIP, true);

/** Register as APP_GUARD in every service: only the gateway / other services may call it. */
@Injectable()
export class InternalSecretGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(ctx: ExecutionContext): boolean {
    if (this.reflector.getAllAndOverride<boolean>(SKIP, [ctx.getHandler(), ctx.getClass()])) return true;
    const expected = Buffer.from(process.env.INTERNAL_SECRET ?? '');
    const got = Buffer.from(String(ctx.switchToHttp().getRequest().headers[INTERNAL_SECRET_HEADER] ?? ''));
    if (expected.length === 0 || expected.length !== got.length || !timingSafeEqual(expected, got)) {
      throw new ForbiddenException('Direct access is not allowed; go through the API gateway');
    }
    return true;
  }
}
