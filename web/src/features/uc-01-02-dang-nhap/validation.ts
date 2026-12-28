import type { RegisterRequest } from '../../lib/types';

export type FieldErrors<T> = Partial<Record<keyof T, string>>;

export const PHONE_REGEX = /^0\d{9}$/;
export const EMAIL_REGEX = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

export const normalizePhone = (phone: string) => {
  let p = phone.replace(/[^\d+]/g, '');
  if (p.startsWith('+84')) p = '0' + p.slice(3);
  return p;
};

export function validateRegister(v: RegisterRequest): FieldErrors<RegisterRequest> {
  const e: FieldErrors<RegisterRequest> = {};
  if (v.fullName.trim().length < 2) e.fullName = 'Họ tên phải có ít nhất 2 ký tự.';
  if (!PHONE_REGEX.test(normalizePhone(v.phone))) e.phone = 'Số điện thoại gồm 10 số, bắt đầu bằng 0.';
  if (!EMAIL_REGEX.test(v.email.trim())) e.email = 'Email không hợp lệ.';
  if (v.password.length < 6) e.password = 'Mật khẩu phải có ít nhất 6 ký tự.';
  else if (!/[a-zA-Z]/.test(v.password) || !/\d/.test(v.password)) e.password = 'Mật khẩu phải gồm cả chữ và số.';
  if (v.confirmPassword !== v.password) e.confirmPassword = 'Mật khẩu xác nhận không khớp.';
  return e;
}

export function validateLogin(username: string, password: string) {
  const e: { username?: string; password?: string } = {};
  if (!username.trim()) e.username = 'Vui lòng nhập số điện thoại hoặc email.';
  if (!password) e.password = 'Vui lòng nhập mật khẩu.';
  return e;
}
