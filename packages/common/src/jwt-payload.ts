import { Role } from './roles';

/** Access-token payload. `sub` is the user id (JWT standard claim). Do not add fields without telling the team. */
export interface JwtPayload {
  sub: string;
  role: Role;
  iat?: number;
  exp?: number;
}

/** What services see after the gateway has verified the token. */
export interface CurrentUserData {
  userId: string;
  role: Role;
}
