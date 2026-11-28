/**
 * The ONLY way the frontend talks to the backend: everything goes to the API gateway.
 *   const projects = await api<Project[]>('/projects');
 *   await api('/projects', { method: 'POST', body: { title } });
 *   await api('/approvals/upload', { method: 'POST', body: formData });   // file uploads
 * On 401 it refreshes the access token once (one refresh shared by parallel requests) and retries.
 */
export const API_URL = import.meta.env.VITE_API_URL ?? 'http://localhost:3000';

export interface PageMeta { page: number; limit: number; total: number; totalPages: number }

export class ApiError extends Error {
  constructor(public status: number, public code: string, message: string, public details?: unknown) {
    super(message);
  }
}

// shortcut: tokens in localStorage are readable by XSS; move the refresh token to an httpOnly cookie if this goes beyond the course.
export const tokens = {
  access: () => localStorage.getItem('accessToken'),
  refresh: () => localStorage.getItem('refreshToken'),
  set(access: string, refresh?: string) {
    localStorage.setItem('accessToken', access);
    if (refresh) localStorage.setItem('refreshToken', refresh);
  },
  clear() {
    localStorage.removeItem('accessToken');
    localStorage.removeItem('refreshToken');
  },
};

let refreshing: Promise<boolean> | null = null;

function refreshTokens(): Promise<boolean> {
  const refreshToken = tokens.refresh();
  if (!refreshToken) return Promise.resolve(false);
  refreshing ??= fetch(`${API_URL}/api/auth/refresh`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ refreshToken }),
  })
    .then(async (r) => {
      if (!r.ok) return false;
      const { data } = await r.json();
      tokens.set(data.accessToken, data.refreshToken);
      return true;
    })
    .catch(() => false)
    .finally(() => (refreshing = null));
  return refreshing;
}

type Options = { method?: string; body?: unknown };

/** Full envelope: { data, meta? }. Use for paginated lists. */
export async function request<T>(path: string, { method = 'GET', body }: Options = {}, retry = true): Promise<{ data: T; meta?: PageMeta }> {
  const isForm = body instanceof FormData;
  const headers: Record<string, string> = {};
  const access = tokens.access();
  if (access) headers.authorization = `Bearer ${access}`;
  if (body !== undefined && !isForm) headers['content-type'] = 'application/json';

  const res = await fetch(`${API_URL}/api${path}`, {
    method,
    headers,
    body: body === undefined ? undefined : isForm ? (body as FormData) : JSON.stringify(body),
  });

  if (res.status === 401 && retry && (await refreshTokens())) return request<T>(path, { method, body }, false);

  const json = await res.json().catch(() => null);
  if (!res.ok) {
    if (res.status === 401 && access) {
      tokens.clear();
      window.dispatchEvent(new Event('auth:logout'));
    }
    throw new ApiError(res.status, json?.error?.code ?? 'ERROR', json?.error?.message ?? res.statusText, json?.error?.details);
  }
  return json;
}

/** Just the data. */
export const api = <T = unknown>(path: string, opts?: Options) => request<T>(path, opts).then((r) => r.data);
