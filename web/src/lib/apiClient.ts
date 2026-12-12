/**
 * Khuôn lỗi API trả về: ProblemDetails (RFC 9457) kèm `code` = E-SportHub-xxx (D-06).
 * `errors` chỉ có ở E-SportHub-018: tên trường → các thông báo lỗi.
 */
export interface ProblemBody {
  code: string
  title: string
  status?: number
  errors?: Record<string, string[]>
}

/** Lỗi gọi API mang mã E-SportHub-xxx và thông báo nguyên văn để hiển thị. */
export class ApiError extends Error {
  readonly code: string
  readonly status: number
  readonly fieldErrors: Record<string, string[]>

  constructor(status: number, body: ProblemBody) {
    super(body.title)
    this.code = body.code
    this.status = status
    this.fieldErrors = body.errors ?? {}
  }
}

export const SESSION_EXPIRED = 'E-SportHub-017'

const FALLBACK: ProblemBody = {
  code: 'E-SportHub-500',
  title: 'Hệ thống đang gặp sự cố, vui lòng thử lại sau.',
}

/** Đọc thân lỗi; nếu không đúng khuôn ProblemDetails thì trả thông báo chung. */
export async function toApiError(res: Response): Promise<ApiError> {
  try {
    const body = (await res.json()) as Partial<ProblemBody>
    if (typeof body.code === 'string' && typeof body.title === 'string') {
      return new ApiError(res.status, { code: body.code, title: body.title, errors: body.errors })
    }
  } catch {
    // thân không phải JSON
  }
  return new ApiError(res.status, FALLBACK)
}

const baseUrl = import.meta.env.VITE_API_BASE_URL ?? ''

// Access token chỉ nằm trong bộ nhớ (không localStorage, sessionStorage); tải lại trang thì mất
// và được cấp lại bằng refresh token trong cookie HttpOnly (file 04 mục 7).
let accessToken: string | null = null
let refreshing: Promise<boolean> | null = null
let onSessionExpired: () => void = () => {}

export function setAccessToken(token: string | null): void {
  accessToken = token
}

export function getAccessToken(): string | null {
  return accessToken
}

/** Đăng ký việc cần làm khi phiên hết hẳn (thường là chuyển về trang Đăng nhập). */
export function setSessionExpiredHandler(handler: () => void): void {
  onSessionExpired = handler
}

/**
 * Gọi POST /api/auth/refresh; cookie refresh token tự đi kèm.
 * Nhiều yêu cầu cùng gặp 401 thì chỉ làm mới một lần (dùng chung một Promise).
 */
export function refreshSession(): Promise<boolean> {
  refreshing ??= (async () => {
    try {
      const res = await fetch(`${baseUrl}/api/auth/refresh`, { method: 'POST', credentials: 'include' })
      if (!res.ok) return false
      const body = (await res.json()) as { accessToken?: string }
      if (typeof body.accessToken !== 'string') return false
      accessToken = body.accessToken
      return true
    } catch {
      return false
    } finally {
      refreshing = null
    }
  })()
  return refreshing
}

function send(path: string, init?: RequestInit): Promise<Response> {
  const headers = new Headers(init?.headers)
  if (!headers.has('Content-Type') && init?.body) headers.set('Content-Type', 'application/json')
  if (accessToken) headers.set('Authorization', `Bearer ${accessToken}`)
  return fetch(`${baseUrl}${path}`, { ...init, headers, credentials: 'include' })
}

/**
 * Gọi API JSON. Gặp 401 thì làm mới phiên một lần rồi gửi lại; vẫn thất bại thì
 * xóa token, báo hết phiên và ném ApiError E-SportHub-017. Lỗi khác ném ApiError theo `code`.
 */
export async function apiFetch<T>(path: string, init?: RequestInit): Promise<T> {
  let res = await send(path, init)

  // Không làm mới cho chính các API đăng nhập, làm mới (tránh vòng lặp)
  if (res.status === 401 && !path.startsWith('/api/auth/')) {
    if (await refreshSession()) {
      res = await send(path, init)
    }
    if (res.status === 401) {
      accessToken = null
      onSessionExpired()
    }
  }

  if (!res.ok) throw await toApiError(res)
  return (res.status === 204 ? undefined : await res.json()) as T
}
