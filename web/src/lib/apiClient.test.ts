import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { apiFetch, getAccessToken, setAccessToken, setSessionExpiredHandler, toApiError } from './apiClient'

const problem = (status: number, code: string, title = 'Thông báo', extra: object = {}) =>
  new Response(JSON.stringify({ status, code, title, ...extra }), {
    status,
    headers: { 'Content-Type': 'application/problem+json' },
  })

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status })

describe('toApiError', () => {
  it('reads code and title from ProblemDetails', async () => {
    const err = await toApiError(problem(409, 'E-SportHub-005', 'Khung giờ vừa được người khác hoàn tất đặt trước'))

    expect(err.code).toBe('E-SportHub-005')
    expect(err.status).toBe(409)
    expect(err.message).toContain('Khung giờ')
  })

  it('keeps field errors of E-SportHub-018', async () => {
    const err = await toApiError(problem(400, 'E-SportHub-018', 'Dữ liệu nhập chưa hợp lệ', { errors: { Phone: ['Sai định dạng'] } }))

    expect(err.fieldErrors.Phone).toEqual(['Sai định dạng'])
  })

  it('falls back to generic message when body is not JSON', async () => {
    const err = await toApiError(new Response('oops', { status: 502 }))

    expect(err.code).toBe('E-SportHub-500')
    expect(err.status).toBe(502)
  })
})

describe('apiFetch', () => {
  const fetchMock = vi.fn<typeof fetch>()

  beforeEach(() => {
    vi.stubGlobal('fetch', fetchMock)
    setAccessToken(null)
  })

  afterEach(() => {
    fetchMock.mockReset()
    vi.unstubAllGlobals()
  })

  it('sends bearer token kept in memory', async () => {
    setAccessToken('token-1')
    fetchMock.mockResolvedValueOnce(json({ ok: true }))

    await apiFetch('/api/owner/schedule')

    const headers = new Headers(fetchMock.mock.calls[0][1]?.headers)
    expect(headers.get('Authorization')).toBe('Bearer token-1')
    expect(fetchMock.mock.calls[0][1]?.credentials).toBe('include')
  })

  it('refreshes once on 401 then retries with new token', async () => {
    setAccessToken('old')
    fetchMock
      .mockResolvedValueOnce(problem(401, 'E-SportHub-017'))
      .mockResolvedValueOnce(json({ accessToken: 'new' }))
      .mockResolvedValueOnce(json({ items: [] }))

    const result = await apiFetch<{ items: unknown[] }>('/api/bookings/mine')

    expect(result.items).toEqual([])
    expect(fetchMock).toHaveBeenCalledTimes(3)
    expect(fetchMock.mock.calls[1][0]).toBe('/api/auth/refresh')
    expect(new Headers(fetchMock.mock.calls[2][1]?.headers).get('Authorization')).toBe('Bearer new')
    expect(getAccessToken()).toBe('new')
  })

  it('clears token and reports session expired when refresh fails', async () => {
    const expired = vi.fn()
    setSessionExpiredHandler(expired)
    setAccessToken('old')
    fetchMock
      .mockResolvedValueOnce(problem(401, 'E-SportHub-017'))
      .mockResolvedValueOnce(problem(401, 'E-SportHub-017'))

    await expect(apiFetch('/api/bookings/mine')).rejects.toMatchObject({ code: 'E-SportHub-017' })
    expect(getAccessToken()).toBeNull()
    expect(expired).toHaveBeenCalledOnce()
  })

  it('does not refresh for auth endpoints', async () => {
    fetchMock.mockResolvedValueOnce(problem(401, 'E-SportHub-012'))

    await expect(apiFetch('/api/auth/login', { method: 'POST', body: '{}' })).rejects.toMatchObject({ code: 'E-SportHub-012' })
    expect(fetchMock).toHaveBeenCalledOnce()
  })
})
