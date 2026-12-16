import type { RegisterRequest } from './types'

export type FieldErrors<T> = Partial<Record<keyof T, string>>

export const PHONE_REGEX = /^0\d{9}$/
export const EMAIL_REGEX = /^[^@\s]+@[^@\s]+\.[^@\s]+$/

export function normalizePhone(phone: string): string {
  let cleaned = phone.replace(/[^\d+]/g, '')
  if (cleaned.startsWith('+84')) cleaned = `0${cleaned.slice(3)}`
  return cleaned
}

export function validateRegister(values: RegisterRequest): FieldErrors<RegisterRequest> {
  const errors: FieldErrors<RegisterRequest> = {}
  if (values.fullName.trim().length < 2) {
    errors.fullName = 'Họ tên phải có ít nhất 2 ký tự.'
  }
  if (!PHONE_REGEX.test(normalizePhone(values.phone))) {
    errors.phone = 'Số điện thoại gồm 10 số, bắt đầu bằng 0.'
  }
  if (!EMAIL_REGEX.test(values.email.trim())) {
    errors.email = 'Email không hợp lệ.'
  }
  if (values.password.length < 6) {
    errors.password = 'Mật khẩu phải có ít nhất 6 ký tự.'
  } else if (!/[a-zA-Z]/.test(values.password) || !/\d/.test(values.password)) {
    errors.password = 'Mật khẩu phải gồm cả chữ và số.'
  }
  if (values.confirmPassword !== values.password) {
    errors.confirmPassword = 'Mật khẩu xác nhận không khớp.'
  }
  return errors
}

export function validateLogin(
  username: string,
  password: string,
): { username?: string; password?: string } {
  const errors: { username?: string; password?: string } = {}
  if (!username.trim()) errors.username = 'Vui lòng nhập số điện thoại hoặc email.'
  if (!password) errors.password = 'Vui lòng nhập mật khẩu.'
  return errors
}
