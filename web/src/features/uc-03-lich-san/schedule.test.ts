import { describe, expect, it } from 'vitest';
import { hasAlternateHourGap, slotKey, type SelectedSlot } from './slotUtils';

const mk = (hour: number): SelectedSlot => ({ courtId: 1, courtName: 'Sân 1', date: '2026-12-28', hour, price: 80000 });

describe('UC-03 SlotGrid rules', () => {
  it('detects alternate-hour gap for regular customers', () => {
    expect(hasAlternateHourGap([mk(8), mk(10)], 1)).toBe(true);
    expect(hasAlternateHourGap([mk(8), mk(9)], 1)).toBe(false);
    expect(hasAlternateHourGap([mk(8), mk(11)], 1)).toBe(false);
  });

  it('builds stable slotKey', () => {
    expect(slotKey(1, 18)).toBe('1-18');
  });
});
