const moneyFmt = new Intl.NumberFormat('vi-VN');
const VN_TIMEZONE = 'Asia/Ho_Chi_Minh';

/** Định dạng tiền chuẩn theo file 05 mục 1: 120.000đ (số nguyên, dấu chấm ngăn nghìn, nối 'đ', không dùng kiểu currency). */
export const formatMoney = (value: number) => `${moneyFmt.format(Math.round(value))}đ`;

export const pad2 = (n: number) => String(n).padStart(2, '0');

/** yyyy-MM-dd theo giờ máy người dùng. */
export const toIsoDate = (d: Date) => `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;

export const addDays = (iso: string, days: number) => {
  const [y, m, d] = iso.split('-').map(Number);
  return toIsoDate(new Date(y, m - 1, d + days));
};

/** Số ngày được đặt trước tối đa tính từ hôm nay (gồm ngày hôm nay + 7 ngày tới). */
export const BOOKING_WINDOW_DAYS = 7;

/** Kẹp một ngày ISO vào khoảng [min, max] (chuỗi yyyy-MM-dd so sánh được theo thứ tự từ điển). */
export const clampIsoDate = (iso: string, min: string, max: string) =>
  iso < min ? min : iso > max ? max : iso;

/** "2026-12-20" -> "20/12/2026" (đúng chuẩn dd/MM/yyyy ở file 05 mục 1). */
export const formatDateShort = (iso: string) => {
  const [y, m, d] = iso.split('-').map(Number);
  return `${pad2(d)}/${pad2(m)}/${y}`;
};

/** "2026-12-20" -> "T2, 20/12/2026" */
export const formatDate = (iso: string) => {
  const [y, m, d] = iso.split('-').map(Number);
  const date = new Date(y, m - 1, d);
  const dow = ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'][date.getDay()];
  return `${dow}, ${pad2(d)}/${pad2(m)}/${y}`;
};

/** Đổi UTC sang giờ Việt Nam UTC+7 tại một hàm dùng chung: "HH:mm dd/MM/yyyy" (file 05 mục 1). */
export const formatDateTime = (isoUtc: string) => {
  const normalized = isoUtc.endsWith('Z') || isoUtc.includes('+') ? isoUtc : `${isoUtc}Z`;
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: VN_TIMEZONE,
    hour: '2-digit',
    minute: '2-digit',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour12: false,
  }).formatToParts(new Date(normalized));
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? '';
  return `${get('hour')}:${get('minute')} ${get('day')}/${get('month')}/${get('year')}`;
};

export const hourRange = (start: number, end: number) => `${pad2(start)}:00 – ${pad2(end)}:00`;
