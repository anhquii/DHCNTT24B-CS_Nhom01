export interface SelectedSlot {
  courtId: number;
  courtName: string;
  date: string;
  hour: number;
  price: number;
}

export const slotKey = (courtId: number, hour: number) => `${courtId}-${hour}`;

/**
 * Kiểm tra quy tắc đặt xen kẽ 1 giờ cho Gói Thường (BR-006, E-SportHub-003):
 * trên cùng một sân trong cùng một ngày, nếu chọn hai khung giờ cách nhau đúng 1 tiếng (vd 9h và 11h bỏ trống 10h) thì chặn.
 */
export function hasAlternateHourGap(slots: SelectedSlot[], courtId: number): boolean {
  const hours = slots
    .filter((s) => s.courtId === courtId)
    .map((s) => s.hour)
    .sort((a, b) => a - b);
  for (let i = 1; i < hours.length; i++) {
    if (hours[i] - hours[i - 1] === 2) return true;
  }
  return false;
}
