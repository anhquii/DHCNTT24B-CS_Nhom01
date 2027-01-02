const moneyFmt = new Intl.NumberFormat('vi-VN');
const VN_TIMEZONE = 'Asia/Ho_Chi_Minh';

/** Định dạng tiền chuẩn theo file 05 mục 1: 120.000đ (số nguyên, dấu chấm ngăn nghìn, nối 'đ', không dùng kiểu currency). */
export const formatMoney = (value: number) => `${moneyFmt.format(Math.round(value))}đ`;

/** Định dạng tiền gọn cho ô nhỏ trên lưới mobile/quầy: 80k, 120k, 104k. */
export const formatMoneyCompact = (value: number) => {
  const rounded = Math.round(value);
  if (rounded >= 1000 && rounded % 1000 === 0) return `${moneyFmt.format(rounded / 1000)}k`;
  if (rounded >= 1000) return `${Math.round(rounded / 1000)}k`;
  return `${rounded}đ`;
};

export const pad2 = (n: number) => String(n).padStart(2, '0');

function getVnDateParts(d: Date): { year: string; month: string; day: string; hour: string; minute: string } {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: VN_TIMEZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).formatToParts(d);
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? '';
  return {
    year: get('year'),
    month: get('month'),
    day: get('day'),
    hour: get('hour') === '24' ? '00' : get('hour'),
    minute: get('minute'),
  };
}

/** yyyy-MM-dd theo giờ Việt Nam UTC+7 (khi truyền Date thực) hoặc theo lịch cục bộ của Date đã dựng. */
export const toIsoDate = (d: Date) => `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;

/** Ngày hôm nay yyyy-MM-dd theo múi giờ Việt Nam UTC+7. */
export const todayVnIso = (now: Date = new Date()) => {
  const p = getVnDateParts(now);
  return `${p.year}-${p.month}-${p.day}`;
};

/** Giờ hiện tại HH:mm theo múi giờ Việt Nam UTC+7. */
export const currentTimeVn = (now: Date = new Date()) => {
  const p = getVnDateParts(now);
  return `${p.hour}:${p.minute}`;
};

export const addDays = (iso: string, days: number) => {
  const [y, m, d] = iso.split('-').map(Number);
  return toIsoDate(new Date(y, m - 1, d + days));
};

/** Số ngày tối đa được đặt trước tính thêm sau hôm nay: hôm nay + 6 ngày = 7 ngày tính cả hôm nay (BR-001). */
export const BOOKING_WINDOW_DAYS = 6;

/** Kẹp một ngày ISO vào khoảng [min, max] (chuỗi yyyy-MM-dd so sánh được theo thứ tự từ điển). */
export const clampIsoDate = (iso: string, min: string, max: string) =>
  iso < min ? min : iso > max ? max : iso;

/** "2026-12-30" -> "30/12/2026" (đúng chuẩn dd/MM/yyyy ở file 05 mục 1). */
export const formatDateShort = (iso: string) => {
  const [y, m, d] = iso.split('-').map(Number);
  return `${pad2(d)}/${pad2(m)}/${y}`;
};

/** "2026-12-30" -> "30/12" */
export const formatDayMonth = (iso: string) => {
  const [, m, d] = iso.split('-').map(Number);
  return `${pad2(d)}/${pad2(m)}`;
};

/** "2026-12-20" -> "T2, 20/12/2026" */
export const formatDate = (iso: string) => {
  const [y, m, d] = iso.split('-').map(Number);
  const date = new Date(y, m - 1, d);
  const dow = ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'][date.getDay()];
  return `${dow}, ${pad2(d)}/${pad2(m)}/${y}`;
};

/** "2026-12-30" -> "Thứ Tư, 30/12/2026" */
export const formatDateLong = (iso: string) => {
  const [y, m, d] = iso.split('-').map(Number);
  const date = new Date(y, m - 1, d);
  const dow = ['Chủ Nhật', 'Thứ Hai', 'Thứ Ba', 'Thứ Tư', 'Thứ Năm', 'Thứ Sáu', 'Thứ Bảy'][date.getDay()];
  return `${dow}, ${pad2(d)}/${pad2(m)}/${y}`;
};

/** Đổi UTC/ISO sang đối tượng Date chuẩn. */
export const parseIsoInstant = (isoUtc: string) => {
  const normalized = isoUtc.endsWith('Z') || /[+-]\d{2}:\d{2}$/.test(isoUtc) ? isoUtc : `${isoUtc}Z`;
  return new Date(normalized);
};

/** Đổi UTC sang giờ Việt Nam UTC+7 tại một hàm dùng chung: "HH:mm dd/MM/yyyy" (file 05 mục 1). */
export const formatDateTime = (isoUtc: string) => {
  const p = getVnDateParts(parseIsoInstant(isoUtc));
  return `${p.hour}:${p.minute} ${p.day}/${p.month}/${p.year}`;
};

/** Đổi UTC/ISO sang giờ HH:mm theo UTC+7. */
export const formatTimeVn = (isoUtc: string) => {
  const p = getVnDateParts(parseIsoInstant(isoUtc));
  return `${p.hour}:${p.minute}`;
};

/** Cộng/trừ phút trên mốc ISO rồi định dạng HH:mm theo UTC+7. */
export const formatShiftedTimeVn = (isoUtc: string, deltaMinutes: number) => {
  const shifted = new Date(parseIsoInstant(isoUtc).getTime() + deltaMinutes * 60_000);
  const p = getVnDateParts(shifted);
  return `${p.hour}:${p.minute}`;
};

export const hourRange = (start: number, end: number) => `${pad2(start)}:00 – ${pad2(end)}:00`;
