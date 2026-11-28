import { createParamDecorator, ExecutionContext, UnauthorizedException } from '@nestjs/common';
import { CurrentUserData } from '../jwt-payload';
import { Role, USER_ID_HEADER, USER_ROLE_HEADER } from '../roles';

/** `@CurrentUser() user` -> { userId, role }.  `@CurrentUser('userId') id` -> just the id. */
export const CurrentUser = createParamDecorator((field: keyof CurrentUserData | undefined, ctx: ExecutionContext) => {
  const h = ctx.switchToHttp().getRequest().headers;
  const userId = h[USER_ID_HEADER] as string | undefined;
  const role = h[USER_ROLE_HEADER] as Role | undefined;
  if (!userId || !role) throw new UnauthorizedException('Missing user identity headers');
  const user: CurrentUserData = { userId, role };
  return field ? user[field] : user;
});
