import axios, { AxiosError } from 'axios';
import { API_BASE, ApiError } from '@/services/api';

/** Admin API client: session cookie + CSRF header on every request. */
export const adminHttp = axios.create({
  baseURL: `${API_BASE}/api/admin`,
  withCredentials: true,
  timeout: 30_000,
  headers: { 'X-Requested-With': 'ght-admin' },
});

adminHttp.interceptors.response.use(
  (r) => r,
  (err: AxiosError<{ message?: string; details?: { fields?: Record<string, string> } }>) => {
    if (err.response?.status === 401 && !err.config?.url?.includes('/auth/login')) {
      window.dispatchEvent(new Event('ght-admin-unauthorized'));
    }
    if (err.response) {
      const d = err.response.data;
      return Promise.reject(new ApiError(d?.message ?? 'Request failed.', err.response.status, d?.details?.fields ?? {}));
    }
    return Promise.reject(new ApiError('Network error — please check your connection.', 0));
  },
);

export interface Page<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
  pages: number;
}

export type ListParams = Record<string, string | number | undefined>;

const clean = (p: ListParams) => Object.fromEntries(Object.entries(p).filter(([, v]) => v !== undefined && v !== '' && v !== 'all'));

export const adminApi = {
  get: async <T>(url: string, params?: ListParams) => (await adminHttp.get<{ data: T }>(url, { params: params ? clean(params) : undefined })).data.data,
  list: async <T>(url: string, params: ListParams) => (await adminHttp.get<{ data: Page<T> }>(url, { params: clean(params) })).data.data,
  post: async <T>(url: string, body?: unknown) => (await adminHttp.post<{ data: T; message?: string }>(url, body)).data,
  put: async <T>(url: string, body: unknown) => (await adminHttp.put<{ data: T; message?: string }>(url, body)).data,
  del: async (url: string) => (await adminHttp.delete<{ message?: string }>(url)).data,
  upload: async (file: File, onProgress?: (pct: number) => void) => {
    const fd = new FormData();
    fd.append('file', file);
    const r = await adminHttp.post<{ data: { url: string; width?: number; height?: number } }>('/uploads', fd, {
      onUploadProgress: (e) => e.total && onProgress?.(Math.round((e.loaded / e.total) * 100)),
    });
    return r.data.data;
  },
  /** Download a CSV export through the authenticated session. */
  download: async (url: string, params: ListParams = {}) => {
    const r = await adminHttp.get(url, { params: clean(params), responseType: 'blob' });
    const name = /filename="([^"]+)"/.exec(String(r.headers['content-disposition'] ?? ''))?.[1] ?? 'export.csv';
    const href = URL.createObjectURL(r.data as Blob);
    const a = Object.assign(document.createElement('a'), { href, download: name });
    a.click();
    setTimeout(() => URL.revokeObjectURL(href), 1000);
  },
};

export interface AdminUser {
  id: number;
  name: string;
  email: string;
  role: 'SUPER_ADMIN' | 'EDITOR';
  lastLoginAt: string | null;
}
