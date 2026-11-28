export interface PageMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface ApiSuccess<T> {
  success: true;
  data: T;
  meta?: PageMeta;
}

export interface ApiError {
  success: false;
  error: { code: string; message: string; details?: unknown };
  path: string;
  timestamp: string;
}

export const ok = <T>(data: T, meta?: PageMeta): ApiSuccess<T> =>
  meta ? { success: true, data, meta } : { success: true, data };
