import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { SlotGrid, hasAlternateHourGap, type SelectedSlot } from '../components/SlotGrid';
import { CheckInPassCard, OrderCard } from '../components/OrderCard';
import { AuthProvider } from '../auth/AuthContext';
import { HomePage } from '../pages/HomePage';
import { validateLogin, validateRegister } from '../utils/validation';
import { DatePicker, useLiveToday } from '../components/ui';
import { addDays, clampIsoDate, formatMoney, hourRange, toIsoDate } from '../utils/format';
import type { BookingOrderDetailDto, BookingOrderSummaryDto, CourtScheduleDto } from '../api/types';

describe('Validation & Format utilities', () => {
  it('validates register fields', () => {
    const err = validateRegister({
      fullName: 'A',
      phone: '123',
      email: 'bad',
      password: 'abc',
      confirmPassword: 'xyz',
    });
    expect(err.fullName).toBeDefined();
    expect(err.phone).toBeDefined();
    expect(err.email).toBeDefined();
    expect(err.password).toBeDefined();
    expect(err.confirmPassword).toBeDefined();

    const ok = validateRegister({
      fullName: 'Nguyễn Văn A',
      phone: '+84912345678',
      email: 'a@b.vn',
      password: 'Password1',
      confirmPassword: 'Password1',
    });
    expect(Object.keys(ok)).toHaveLength(0);
  });

  it('validates login fields', () => {
    expect(validateLogin('', '').username).toBeDefined();
    expect(Object.keys(validateLogin('0900000001', 'Khach@123'))).toHaveLength(0);
  });

  it('formats money and hour range', () => {
    expect(formatMoney(120000)).toContain('120');
    expect(hourRange(8, 9)).toBe('08:00 – 09:00');
  });
});

describe('DatePicker booking window (7 days, real-time)', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('clamps iso dates into [min, max]', () => {
    expect(clampIsoDate('2026-12-01', '2026-12-09', '2026-12-16')).toBe('2026-12-09');
    expect(clampIsoDate('2026-12-20', '2026-12-09', '2026-12-16')).toBe('2026-12-16');
    expect(clampIsoDate('2026-12-12', '2026-12-09', '2026-12-16')).toBe('2026-12-12');
  });

  it('caps the picker at today + 7 days even when a wider max is passed', () => {
    const today = toIsoDate(new Date());
    const max = addDays(today, 7);
    const onChange = vi.fn();
    render(<DatePicker value={addDays(today, 20)} onChange={onChange} min={today} max={addDays(today, 30)} />);

    const input = document.querySelector<HTMLInputElement>('input#dp')!;
    expect(input.min).toBe(today);
    expect(input.max).toBe(max);
    // Giá trị ngoài khoảng bị kẹp về cận trên ngay khi render/tải trang.
    expect(onChange).toHaveBeenCalledWith(max);
    expect(screen.getByText(/Chỉ đặt trước tối đa 7 ngày/)).toBeInTheDocument();
  });

  it('clamps a manually typed date beyond 7 days and disables next at the cap', async () => {
    const user = userEvent.setup();
    const today = toIsoDate(new Date());
    const max = addDays(today, 7);
    const onChange = vi.fn();
    render(<DatePicker value={max} onChange={onChange} min={today} max={addDays(today, 30)} />);

    expect(screen.getByRole('button', { name: 'Ngày sau' })).toBeDisabled();
    fireEvent.change(document.querySelector('input#dp')!, { target: { value: addDays(today, 30) } });
    expect(onChange).toHaveBeenCalledWith(max);
    onChange.mockClear();
    await user.click(screen.getByRole('button', { name: 'Hôm nay' }));
    expect(onChange).toHaveBeenCalledWith(today);
  });

  it('rolls “today” over at midnight in real time', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 11, 9, 23, 59, 50));
    function Probe() {
      return <span>{useLiveToday()}</span>;
    }
    render(<Probe />);
    expect(screen.getByText('2026-12-09')).toBeInTheDocument();

    act(() => {
      vi.advanceTimersByTime(11_000);
    });
    expect(screen.getByText('2026-12-10')).toBeInTheDocument();
  });
});

describe('SlotGrid component & business rules', () => {
  const courts: CourtScheduleDto[] = [
    {
      courtId: 1,
      courtName: 'Sân 1',
      slots: [
        { hour: 8, label: '08:00-09:00', status: 'PAST', price: 80000, isPeak: false },
        { hour: 9, label: '09:00-10:00', status: 'AVAILABLE', price: 80000, isPeak: false },
        { hour: 10, label: '10:00-11:00', status: 'AVAILABLE', price: 80000, isPeak: false },
        { hour: 11, label: '11:00-12:00', status: 'AVAILABLE', price: 80000, isPeak: false },
        { hour: 12, label: '12:00-13:00', status: 'BOOKED', price: 80000, isPeak: false },
      ],
    },
  ];

  it('detects alternate 1-hour gap on same court', () => {
    const slots: SelectedSlot[] = [
      { courtId: 1, courtName: 'Sân 1', date: '2026-12-20', hour: 9, price: 80000 },
      { courtId: 1, courtName: 'Sân 1', date: '2026-12-20', hour: 11, price: 80000 },
    ];
    expect(hasAlternateHourGap(slots, 1)).toBe(true);
    expect(hasAlternateHourGap([...slots, { courtId: 1, courtName: 'Sân 1', date: '2026-12-20', hour: 10, price: 80000 }], 1)).toBe(false);
  });

  it('rejects clicking a PAST slot with E-SportHub-001', async () => {
    const user = userEvent.setup();
    const onToggle = vi.fn();
    const onRejected = vi.fn();
    render(
      <SlotGrid date="2026-12-20" openHour={8} closeHour={13} courts={courts} tier="REGULAR" selected={[]} onToggle={onToggle} onRejected={onRejected} />
    );

    await user.click(screen.getByRole('button', { name: /Sân 1 08:00-09:00/ }));
    expect(onToggle).not.toHaveBeenCalled();
    expect(onRejected).toHaveBeenCalledWith('E-SportHub-001', expect.any(String));
  });

  it('rejects alternate hour selection for REGULAR tier with E-SportHub-003', async () => {
    const user = userEvent.setup();
    const onToggle = vi.fn();
    const onRejected = vi.fn();
    const selected: SelectedSlot[] = [{ courtId: 1, courtName: 'Sân 1', date: '2026-12-20', hour: 9, price: 80000 }];

    render(
      <SlotGrid date="2026-12-20" openHour={8} closeHour={13} courts={courts} tier="REGULAR" selected={selected} onToggle={onToggle} onRejected={onRejected} />
    );

    await user.click(screen.getByRole('button', { name: /Sân 1 11:00-12:00/ }));
    expect(onToggle).not.toHaveBeenCalled();
    expect(onRejected).toHaveBeenCalledWith('E-SportHub-003', expect.any(String));
  });

  it('allows alternate hour selection for PRO tier', async () => {
    const user = userEvent.setup();
    const onToggle = vi.fn();
    const selected: SelectedSlot[] = [{ courtId: 1, courtName: 'Sân 1', date: '2026-12-20', hour: 9, price: 64000 }];

    render(
      <SlotGrid date="2026-12-20" openHour={8} closeHour={13} courts={courts} tier="PRO" selected={selected} onToggle={onToggle} />
    );

    await user.click(screen.getByRole('button', { name: /Sân 1 11:00-12:00/ }));
    expect(onToggle).toHaveBeenCalledTimes(1);
  });
});

describe('OrderCard & CheckInPassCard', () => {
  it('renders order summary card and detail check-in code', () => {
    const summary: BookingOrderSummaryDto = {
      id: '111',
      code: 'SH0001',
      status: 'CONFIRMED',
      totalAmount: 240000,
      createdAtUtc: '2026-12-08T10:00:00Z',
      firstDate: '2026-12-20',
      courtCount: 2,
      slotCount: 2,
    };
    const detail: BookingOrderDetailDto = {
      id: '111',
      code: 'SH0001',
      status: 'CONFIRMED',
      totalAmount: 240000,
      paidAmount: 240000,
      refundedAmount: 0,
      checkInCode: '482913',
      checkInQrContent: 'SPORTHUB-CHECKIN|SH0001|482913',
      createdAtUtc: '2026-12-08T10:00:00Z',
      paidAtUtc: '2026-12-08T10:05:00Z',
      items: [],
    };

    render(
      <MemoryRouter>
        <OrderCard order={summary} />
        <CheckInPassCard order={detail} />
      </MemoryRouter>
    );

    expect(screen.getByText('#SH0001')).toBeInTheDocument();
    expect(screen.getByTestId('checkin-code')).toHaveTextContent('482913');
  });
});

describe('HomePage Web UI (Thời Gian Cầu Lông)', () => {
  it('renders hero banner, 4 quick actions, notice bar and filters articles by category', async () => {
    const user = userEvent.setup();
    render(
      <AuthProvider>
        <MemoryRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
          <HomePage />
        </MemoryRouter>
      </AuthProvider>
    );

    expect(screen.getByText(/Giữ trọn đam mê/i)).toBeInTheDocument();
    expect(screen.getByText('Đặt sân')).toBeInTheDocument();
    expect(screen.getByText('Đơn của tôi')).toBeInTheDocument();
    expect(screen.getByText('Thẻ hội viên')).toBeInTheDocument();
    expect(screen.getByText('CSKH trực tuyến')).toBeInTheDocument();
    expect(screen.getByText('Nhịp sống cầu lông')).toBeInTheDocument();

    await user.click(screen.getByRole('tab', { name: 'Cẩm nang trang bị' }));
    expect(screen.getByText(/Chọn mức căng cước phù hợp/i)).toBeInTheDocument();
  });
});
