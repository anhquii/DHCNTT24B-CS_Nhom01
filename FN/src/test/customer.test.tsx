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
    expect(formatMoney(120000)).toBe('120.000đ');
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
    expect(document.querySelector('#dp-hint')).toBeNull();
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

    await user.click(screen.getByRole('button', { name: /Sân 1, 08:00-09:00/ }));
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

    await user.click(screen.getByRole('button', { name: /Sân 1, 11:00-12:00/ }));
    expect(onToggle).not.toHaveBeenCalled();
    expect(onRejected).toHaveBeenCalledWith('E-SportHub-003', expect.any(String));
  });

  it('allows alternate hour selection for PRO tier', async () => {
    const user = userEvent.setup();
    const onToggle = vi.fn();
    const selected: SelectedSlot[] = [{ courtId: 1, courtName: 'Sân 1', date: '2026-12-20', hour: 9, price: 50000 }];

    render(
      <SlotGrid date="2026-12-20" openHour={8} closeHour={13} courts={courts} tier="PRO" selected={selected} onToggle={onToggle} />
    );

    await user.click(screen.getByRole('button', { name: /Sân 1, 11:00-12:00/ }));
    expect(onToggle).toHaveBeenCalledTimes(1);
  });

  it('allows OWNER to click ongoing slot (D-01) and booked slot for dispatch', async () => {
    const user = userEvent.setup();
    const onToggle = vi.fn();
    const onSelectBookedSlot = vi.fn();
    const ownerCourts: CourtScheduleDto[] = [
      {
        courtId: 1,
        courtName: 'Sân 1',
        slots: [
          { hour: 8, label: '08:00-09:00', status: 'PAST', isOngoing: true, price: 80000, isPeak: false },
          { hour: 9, label: '09:00-10:00', status: 'BOOKED', dispatchSubStatus: 'WAITING_CHECKIN', price: 80000, isPeak: false },
        ],
      },
    ];

    render(
      <SlotGrid
        date="2026-12-20"
        openHour={8}
        closeHour={10}
        courts={ownerCourts}
        tier="REGULAR"
        role="OWNER"
        selected={[]}
        onToggle={onToggle}
        onSelectBookedSlot={onSelectBookedSlot}
      />
    );

    await user.click(screen.getByRole('button', { name: /Sân 1, 08:00-09:00, Đang diễn ra/ }));
    expect(onToggle).toHaveBeenCalledTimes(1);

    await user.click(screen.getByRole('button', { name: /Sân 1, 09:00-10:00, Đã đặt · Chờ nhận/ }));
    expect(onSelectBookedSlot).toHaveBeenCalledTimes(1);
  });
});

describe('OrderCard & CheckInPassCard', () => {
  it('renders order summary card and detail check-in code', () => {
    const summary: BookingOrderSummaryDto = {
      id: '111',
      code: 'SH0001',
      status: 'CONFIRMED',
      totalAmount: 240000,
      paidAmount: 240000,
      refundedAmount: 0,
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
      checkInCode: '084910',
      checkInQrContent: 'SPORTHUB-CHECKIN|SH0001|084910',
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
    expect(screen.getByTestId('checkin-code')).toHaveTextContent('084910');
  });
});

describe('HomePage Web UI (SportHub)', () => {
  it('renders hero banner, booking card, notice bar and filters articles by category', async () => {
    const user = userEvent.setup();
    render(
      <AuthProvider>
        <MemoryRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
          <HomePage />
        </MemoryRouter>
      </AuthProvider>
    );

    expect(screen.getByText(/Giữ trọn đam mê/i)).toBeInTheDocument();
    expect(screen.getByText(/TÌM & ĐẶT SÂN/i)).toBeInTheDocument();
    expect(screen.queryByText(/Hệ thống 6 Sân & Hoạt động tại Cơ sở/i)).not.toBeInTheDocument();
    expect(screen.getByText('Nhịp sống cầu lông')).toBeInTheDocument();

    await user.click(screen.getByRole('tab', { name: 'Cẩm nang trang bị' }));
    expect(screen.getByText(/Chọn mức căng cước phù hợp/i)).toBeInTheDocument();
  });
});


import { Route, Routes } from 'react-router-dom';
import { RequireAuth, RequireOwner } from '../auth/RequireAuth';
import { AuthPage } from '../pages/AuthPage';
import { standaloneMock } from '../api/standaloneMock';
import { tokenStore } from '../api/client';

describe('Bạn (B) Use Cases – Section 11 Verification (UC-01, UC-02, UC-06, UC-08, UC-14, UC-15)', () => {
  afterEach(() => {
    localStorage.clear();
  });

  it('UC-01: rejects duplicate phone registration with E-SportHub-012', () => {
    expect(() =>
      standaloneMock.register({
        fullName: 'Người Dùng Trùng',
        phone: '0900000001',
        email: 'newuser@sporthub.vn',
        password: 'Password1',
        confirmPassword: 'Password1',
      })
    ).toThrowError(expect.objectContaining({ code: 'E-SportHub-012' }));
  });

  it('UC-02: rejects wrong password login with E-SportHub-012', () => {
    expect(() =>
      standaloneMock.login({
        username: '0900000001',
        password: 'WrongPassword999',
      })
    ).toThrowError(expect.objectContaining({ code: 'E-SportHub-012' }));
  });

  it('UC-02: redirects unauthenticated guest from protected route to /login', async () => {
    tokenStore.clear();
    render(
      <AuthProvider>
        <MemoryRouter initialEntries={['/my-bookings']} future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
          <Routes>
            <Route path="/login" element={<AuthPage mode="login" />} />
            <Route path="/my-bookings" element={<RequireAuth><div>Đơn của tôi</div></RequireAuth>} />
          </Routes>
        </MemoryRouter>
      </AuthProvider>
    );

    expect(await screen.findByText('Chào mừng trở lại!')).toBeInTheDocument();
  });

  it('UC-08: cancelling one court item keeps remaining courts CONFIRMED and preserves CheckInCode (BR-008, BR-012)', () => {
    const auth = standaloneMock.login({ username: '0900000001', password: 'Khach@123' });
    tokenStore.set(auth.accessToken);

    const list = standaloneMock.listBookings('all');
    const multiCourtOrder = list.find((o) => o.slotCount >= 2);
    expect(multiCourtOrder).toBeDefined();

    const detailBefore = standaloneMock.bookingDetail(multiCourtOrder!.id);
    const firstActive = detailBefore.items.find((i) => i.status === 'CONFIRMED')!;
    const res = standaloneMock.cancelBooking(detailBefore.id, firstActive.id);

    expect(res.order.status).toBe('CONFIRMED');
    expect(res.order.checkInCode).toBe(detailBefore.checkInCode);
    expect(res.order.items.filter((i) => i.status === 'CONFIRMED').length).toBeGreaterThanOrEqual(1);
    expect(res.order.items.filter((i) => i.status === 'CANCELLED_BY_USER').length).toBe(1);
  });

  it('UC-14 & UC-15: blocks CUSTOMER with E-SportHub-009, validates E-SportHub-014, and returns 3 revenue sources', async () => {
    const customerAuth = standaloneMock.login({ username: '0900000001', password: 'Khach@123' });
    tokenStore.set(customerAuth.accessToken);
    expect(() => standaloneMock.ownerCourts()).toThrowError(expect.objectContaining({ code: 'E-SportHub-009' }));

    const ownerAuth = standaloneMock.login({ username: '0900000099', password: 'Owner@123' });
    tokenStore.set(ownerAuth.accessToken);

    // E-SportHub-014: đơn giá không phải bội số của 1.000 VNĐ
    expect(() =>
      standaloneMock.updatePriceRules([
        { id: 1, name: 'Giờ thường', startHour: 8, endHour: 17, isPeak: false, regularPrice: 80500, proPrice: 50000 },
      ])
    ).toThrowError(expect.objectContaining({ code: 'E-SportHub-014' }));

    const updatedRules = standaloneMock.updatePriceRules([
      { id: 1, name: 'Giờ thường', startHour: 8, endHour: 17, isPeak: false, regularPrice: 85000, proPrice: 55000 },
      { id: 2, name: 'Giờ cao điểm', startHour: 17, endHour: 21, isPeak: true, regularPrice: 125000, proPrice: 85000 },
    ]);
    expect(updatedRules[0].regularPrice).toBe(85000);

    const today = toIsoDate(new Date());
    const report = standaloneMock.ownerRevenue(addDays(today, -7), addDays(today, 2));
    expect(report.courtBreakdown).toHaveLength(6);
    expect(report.completedBookingRevenue).toBeGreaterThan(0);
    expect(report.retainedDepositRevenue).toBeGreaterThan(0);
    expect(report.membershipRevenue).toBeGreaterThan(0);

    // Kiểm tra RequireOwner tự chuyển CUSTOMER về màn mặc định /courts (file 05 mục 7)
    tokenStore.set(customerAuth.accessToken);
    render(
      <AuthProvider>
        <MemoryRouter initialEntries={['/owner/courts']} future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
          <Routes>
            <Route path="/owner/courts" element={<RequireOwner><div>Owner</div></RequireOwner>} />
            <Route path="/courts" element={<div>Màn lịch sân mặc định</div>} />
          </Routes>
        </MemoryRouter>
      </AuthProvider>
    );
    expect(await screen.findByText('Màn lịch sân mặc định')).toBeInTheDocument();
  });

  it('SlotGrid 14 khung giờ từng sân hỗ trợ OWNER (D-01, Chưa thu) và DatePicker dd/MM/yyyy', async () => {
    const user = userEvent.setup();
    const onToggle = vi.fn();
    const courts2: CourtScheduleDto[] = [
      {
        courtId: 1,
        courtName: 'Sân 1',
        slots: [
          { hour: 8, label: '08:00-09:00', status: 'PAST', isOngoing: true, price: 80000, isPeak: false },
          { hour: 9, label: '09:00-10:00', status: 'AVAILABLE', price: 80000, isPeak: false },
        ],
      },
      {
        courtId: 2,
        courtName: 'Sân 2',
        slots: [
          { hour: 8, label: '08:00-09:00', status: 'BOOKED', dispatchSubStatus: 'UNPAID', price: 80000, isPeak: false },
          { hour: 9, label: '09:00-10:00', status: 'AVAILABLE', price: 80000, isPeak: false },
        ],
      },
    ];

    render(
      <MemoryRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
        <SlotGrid
          date="2026-12-20"
          openHour={8}
          closeHour={10}
          courts={courts2}
          tier="REGULAR"
          role="OWNER"
          selected={[]}
          onToggle={onToggle}
        />
      </MemoryRouter>
    );

    // Chủ sân bấm được ô đang diễn ra (D-01) trên Sân 1
    expect(screen.getByText('Đang diễn ra')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /Sân 1, 08:00-09:00, Đang diễn ra/i }));
    expect(onToggle).toHaveBeenCalledTimes(1);

    // Chuyển tab sang Sân 2 xem trạng thái Đã đặt · Chưa thu
    await user.click(screen.getByRole('tab', { name: 'Sân 2' }));
    expect(screen.getByText('Đã đặt · Chưa thu')).toBeInTheDocument();

    // Kiểm tra DatePicker hiển thị rõ định dạng dd/MM/yyyy
    const today = toIsoDate(new Date());
    const [y, m, d] = today.split('-');
    render(<DatePicker value={today} onChange={vi.fn()} />);
    expect(screen.getByTestId('datepicker-formatted')).toHaveTextContent(`${d}/${m}/${y}`);
  });
});
