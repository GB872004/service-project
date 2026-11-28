import { HttpException } from '@nestjs/common';
import { INTERNAL_SECRET_HEADER, USER_ID_HEADER, USER_ROLE_HEADER } from './roles';
import { CurrentUserData } from './jwt-payload';

/**
 * Service-to-service REST call. Adds the internal secret, unwraps `{success, data}`,
 * and rethrows the remote error as an HttpException (same status, same message).
 */
export async function internalRequest<T = unknown>(
  method: 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE',
  url: string,
  opts: { body?: unknown; user?: CurrentUserData } = {},
): Promise<T> {
  const headers: Record<string, string> = {
    'content-type': 'application/json',
    [INTERNAL_SECRET_HEADER]: process.env.INTERNAL_SECRET ?? '',
  };
  if (opts.user) {
    headers[USER_ID_HEADER] = opts.user.userId;
    headers[USER_ROLE_HEADER] = opts.user.role;
  }
  let res: Response;
  try {
    res = await fetch(url, {
      method,
      headers,
      body: opts.body === undefined ? undefined : JSON.stringify(opts.body),
      signal: AbortSignal.timeout(5000),
    });
  } catch (e) {
    throw new HttpException({ code: 'SERVICE_UNAVAILABLE', message: `Cannot reach ${url}` }, 503);
  }
  const json: any = await res.json().catch(() => null);
  if (!res.ok) {
    throw new HttpException(
      { code: json?.error?.code ?? 'UPSTREAM_ERROR', message: json?.error?.message ?? res.statusText, details: json?.error?.details },
      res.status,
    );
  }
  return (json?.data ?? json) as T;
}
