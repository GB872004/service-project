export enum Role {
  ADMIN = 'admin',
  CLIENT = 'client',
  FREELANCER = 'freelancer',
}

/** Headers the gateway sets on every forwarded request. Services trust these, never a JWT. */
export const USER_ID_HEADER = 'x-user-id';
export const USER_ROLE_HEADER = 'x-user-role';
/** Shared secret proving the request came from the gateway (or another service). */
export const INTERNAL_SECRET_HEADER = 'x-internal-secret';
