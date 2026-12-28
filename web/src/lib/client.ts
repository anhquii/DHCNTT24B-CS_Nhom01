import {
  ApiError as CoreApiError,
  apiFetch,
  getAccessToken,
  refreshSession,
  setAccessToken,
  setSessionExpiredHandler,
} from './apiClient';

const API_PREFIX = (import.meta.env.VITE_API_URL as string | undefined) ?? '/api';

export class ApiError extends Error {
  status: number;
  code: string;
  errors?: Record<string, string[]>;

  constructor(status: number, code: string, message: string, errors?: Record<string, string[]>) {
    super(message);
    this.status = status;
    this.code = code;
    this.errors = errors;
  }
}

/** Access token chỉ giữ trong bộ nhớ (RAM) theo 04-Thiet-ke-ky-thuat mục 7; không lưu localStorage. */
export const tokenStore = {
  get: () => getAccessToken(),
  set: (t: string) => setAccessToken(t),
  clear: () => setAccessToken(null),
};

export const setUnauthorizedHandler = (fn: (() => void) | null) => {
  setSessionExpiredHandler(fn ?? (() => {}));
};

export { refreshSession };

export async function request<T>(path: string, options: RequestInit & { json?: unknown } = {}): Promise<T> {
  const { json, ...rest } = options;
  const headers = new Headers(rest.headers);
  headers.set('Accept', 'application/json');

  let body = rest.body;
  if (json !== undefined) {
    headers.set('Content-Type', 'application/json');
    body = JSON.stringify(json);
  }

  const fullPath = path.startsWith('/api/') ? path : `${API_PREFIX}${path}`;
  try {
    return await apiFetch<T>(fullPath, { ...rest, headers, body });
  } catch (err) {
    if (err instanceof CoreApiError) {
      throw new ApiError(err.status, err.code, err.message, err.fieldErrors);
    }
    throw new ApiError(0, 'NETWORK', 'Không kết nối được máy chủ. Vui lòng kiểm tra Backend đã chạy chưa.');
  }
}
