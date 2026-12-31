import type { RegisterRequest } from '../../lib/types';

export type FieldErrors<T> = Partial<Record<keyof T, string>>;

export const PHONE_REGEX = /^0\d{9,10}$/;
export const EMAIL_REGEX = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

export const normalizePhone = (phone: string) => {
  let p = phone.replace(/[^\d+]/g, '');
  if (p.startsWith('+84')) p = '0' + p.slice(3);
  return p;
};

export function validateRegister(v: RegisterRequest): FieldErrors<RegisterRequest> {
  const e: FieldErrors<RegisterRequest> = {};
  const trimmedName = v.fullName.trim();
  if (trimmedName.length < 2 || trimmedName.length > 100) {
    e.fullName = 'Họ tên phải từ 2 đến 100 ký tự.';
  }
  if (!PHONE_REGEX.test(normalizePhone(v.phone))) {
    e.phone = 'Số điện thoại gồm 10 hoặc 11 số, bắt đầu bằng 0.';
  }
  const trimmedEmail = v.email.trim();
  if (!EMAIL_REGEX.test(trimmedEmail) || trimmedEmail.length > 254) {
    e.email = 'Email không hợp lệ.';
  }
  if (v.password.length < 8 || v.password.length > 64) {
    e.password = 'Mật khẩu từ 8 đến 64 ký tự, có chữ và số.';
  } else if (!/[a-zA-Z]/.test(v.password) || !/\d/.test(v.password)) {
    e.password = 'Mật khẩu phải gồm cả chữ và số.';
  }
  if (v.confirmPassword !== v.password) {
    e.confirmPassword = 'Mật khẩu xác nhận không khớp.';
  }
  return e;
}

export function validateLogin(username: string, password: string) {
  const e: { username?: string; password?: string } = {};
  if (!username.trim()) e.username = 'Vui lòng nhập số điện thoại hoặc email.';
  if (!password) e.password = 'Vui lòng nhập mật khẩu.';
  return e;
}
