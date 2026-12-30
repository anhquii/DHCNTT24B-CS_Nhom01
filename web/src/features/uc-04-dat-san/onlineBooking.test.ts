import { describe, expect, it } from 'vitest';
import { computeDepositTotal, groupSelectedByCourt } from './onlineBookingApi';
import {
  deriveDispatchSubStatus,
  extractUniqueBookedItems,
  mapOwnerGridToSchedule,
  type OwnerBookingApiDto,
  type OwnerScheduleGridDto,
} from '../uc-09-13-dieu-phoi/ownerDispatchApi';
import type { BackendPricingDto } from '../../lib/mappers';

const PRICING: BackendPricingDto = {
  openHour: 8,
  closeHour: 22,
  peakStartHour: 17,
  peakEndHour: 21,
  normalPriceFree: 80_000,
  peakPriceFree: 120_000,
  normalPricePro: 50_000,
  peakPricePro: 80_000,
  proPlanPrice: 199_000,
  proDurationDays: 30,
};

describe('UC-04 & UC-09..13 frontend logic', () => {
  it('groups selected slots by court, checks contiguous hours and calculates 20% deposit per court', () => {
    const groups = groupSelectedByCourt([
      { courtId: 2, courtName: 'Sân 2', hour: 19, price: 120_000, isPeak: true },
      { courtId: 1, courtName: 'Sân 1', hour: 18, price: 120_000, isPeak: true },
      { courtId: 1, courtName: 'Sân 1', hour: 19, price: 120_000, isPeak: true },
      { courtId: 2, courtName: 'Sân 2', hour: 18, price: 120_000, isPeak: true },
    ]);

    expect(groups).toHaveLength(2);
    expect(groups[0].courtId).toBe(1);
    expect(groups[0].hours).toEqual([18, 19]);
    expect(groups[0].isContiguous).toBe(true);
    expect(groups[0].subtotal).toBe(240_000);
    expect(computeDepositTotal(groups)).toBe(96_000);
  });

  it('flags non-contiguous slot hours on the same court', () => {
    const groups = groupSelectedByCourt([
      { courtId: 1, courtName: 'Sân 1', hour: 16, price: 80_000 },
      { courtId: 1, courtName: 'Sân 1', hour: 19, price: 120_000 },
    ]);
    expect(groups[0].isContiguous).toBe(false);
  });

  it('derives owner dispatch sub-status accurately for waiting, checked-in, unpaid, and completed items', () => {
    const base: OwnerBookingApiDto = {
      orderId: 'o1',
      itemId: 'i1',
      customerName: 'Nguyễn Minh Anh',
      checkInCode: '084910',
      itemStatus: 'CONFIRMED',
      startTime: '2026-12-30T11:00:00+07:00',
      endTime: '2026-12-30T13:00:00+07:00',
      remainingAmount: 192_000,
      paidAmount: 48_000,
    };

    expect(deriveDispatchSubStatus(base, Date.parse('2026-12-30T10:30:00+07:00'))).toBe('WAITING_CHECKIN');
    expect(
      deriveDispatchSubStatus(
        { ...base, itemStatus: 'CHECKED_IN', remainingAmount: 0 },
        Date.parse('2026-12-30T11:30:00+07:00'),
      ),
    ).toBe('CHECKED_IN');
    expect(
      deriveDispatchSubStatus(
        { ...base, itemStatus: 'CHECKED_IN', remainingAmount: 128_000 },
        Date.parse('2026-12-30T13:10:00+07:00'),
      ),
    ).toBe('UNPAID');
    expect(deriveDispatchSubStatus({ ...base, itemStatus: 'COMPLETED', remainingAmount: 0 })).toBe('COMPLETED');
  });

  it('maps owner schedule grid including ONGOING slots (D-01) and extracts unique court items', () => {
    const grid: OwnerScheduleGridDto = {
      playDate: '2026-12-30',
      courts: [
        {
          courtId: 1,
          courtNumber: 1,
          name: 'Sân 1',
          slots: [
            { slotHour: 9, status: 'PAST', booking: null },
            { slotHour: 10, status: 'ONGOING', booking: null },
            {
              slotHour: 18,
              status: 'BOOKED',
              booking: {
                orderId: 'ord-1',
                itemId: 'item-1',
                customerName: 'Trần Quốc Bảo',
                checkInCode: '151904',
                itemStatus: 'CONFIRMED',
                startTime: '2026-12-30T18:00:00+07:00',
                endTime: '2026-12-30T20:00:00+07:00',
                remainingAmount: 192_000,
                paidAmount: 48_000,
              },
            },
            {
              slotHour: 19,
              status: 'BOOKED',
              booking: {
                orderId: 'ord-1',
                itemId: 'item-1',
                customerName: 'Trần Quốc Bảo',
                checkInCode: '151904',
                itemStatus: 'CONFIRMED',
                startTime: '2026-12-30T18:00:00+07:00',
                endTime: '2026-12-30T20:00:00+07:00',
                remainingAmount: 192_000,
                paidAmount: 48_000,
              },
            },
          ],
        },
      ],
    };

    const mapped = mapOwnerGridToSchedule(grid, PRICING, Date.parse('2026-12-30T10:15:00+07:00'));
    expect(mapped.courts[0].slots[1].isOngoing).toBe(true);
    expect(mapped.courts[0].slots[1].status).toBe('PAST');

    const unique = extractUniqueBookedItems(mapped, Date.parse('2026-12-30T10:15:00+07:00'));
    expect(unique).toHaveLength(1);
    expect(unique[0].slotHours).toEqual([18, 19]);
    expect(unique[0].paidAmount).toBe(48_000);
  });
});
