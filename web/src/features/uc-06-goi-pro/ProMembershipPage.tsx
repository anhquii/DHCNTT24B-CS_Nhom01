import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Check, Wallet } from '@phosphor-icons/react';
import { ApiError } from '../../lib/client';
import { walletApi } from '../wallet/walletApi';
import { membershipApi } from './membershipApi';
import type { MembershipOrderDto, MembershipPlanDto, MembershipStatusDto } from '../../lib/types';
import { useAuth } from '../../auth/AuthContext';
import { SRS_ERRORS } from '../../lib/errors';
import { Alert, EmptyState, Loading, Modal, useToast } from '../../shared/Feedback';
import { QrCode } from '../../shared/QrCode';
import { Button, MoneyText, StatusBadge, Table, type Column } from '../../shared/ui';
import { formatDateTime, formatMoney } from '../../lib/format';

export function ProMembershipPage() {
  const { user, refresh: refreshAuth } = useAuth();
  const toast = useToast();

  const [plans, setPlans] = useState<MembershipPlanDto[]>([]);
  const [status, setStatus] = useState<MembershipStatusDto | null>(null);
  const [orders, setOrders] = useState<MembershipOrderDto[]>([]);
  const [walletBalance, setWalletBalance] = useState<number>(0);
  const [walletConfirmPlan, setWalletConfirmPlan] = useState<MembershipPlanDto | null>(null);
  const [activeOrder, setActiveOrder] = useState<MembershipOrderDto | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const p = await membershipApi.plans();
      setPlans(p);
      if (user?.role === 'CUSTOMER') {
        const [st, ord, wallet] = await Promise.all([
          membershipApi.myStatus(),
          membershipApi.myOrders(),
          walletApi.getMyWallet().catch(() => ({ balance: 0, transactions: [] })),
        ]);
        setStatus(st);
        setOrders(ord);
        setWalletBalance(wallet.balance);
      }
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Không tải được thông tin Thẻ hội viên.');
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => { load(); }, [load]);

  const handleBuy = async (planCode: string) => {
    setBusy(true);
    try {
      const order = await membershipApi.createOrder(planCode);
      setActiveOrder(order);
    } catch (err) {
      toast.show(err instanceof ApiError ? err.message : 'Không tạo được yêu cầu thanh toán.', 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleConfirm = async () => {
    if (!activeOrder) return;
    setBusy(true);
    try {
      const paid = await membershipApi.confirm(activeOrder.id);
      setActiveOrder(paid);
      toast.show('Kích hoạt / gia hạn Thẻ hội viên Pro thành công!', 'success');
      await Promise.all([load(), refreshAuth()]);
    } catch (err) {
      toast.show(err instanceof ApiError ? err.message : 'Xác nhận thanh toán thất bại.', 'error');
    } finally {
      setBusy(false);
    }
  };

  const handlePayWithWallet = async () => {
    setBusy(true);
    try {
      const paid = await membershipApi.payWithWallet();
      setWalletConfirmPlan(null);
      setActiveOrder(paid);
      toast.show('Đã thanh toán Gói Pro bằng Thẻ số dư SportHub thành công!', 'success');
      await Promise.all([load(), refreshAuth()]);
    } catch (err) {
      toast.show(err instanceof ApiError ? err.message : 'Thanh toán bằng Thẻ số dư thất bại.', 'error');
    } finally {
      setBusy(false);
    }
  };

  const orderColumns: Column<MembershipOrderDto>[] = [
    { key: 'code', header: 'Mã giao dịch', render: (o) => <code>{o.code}</code> },
    { key: 'plan', header: 'Gói thẻ', render: (o) => o.planName },
    { key: 'amount', header: 'Số tiền', align: 'right', render: (o) => <MoneyText value={o.amount} /> },
    { key: 'status', header: 'Trạng thái', render: (o) => <StatusBadge status={o.status} /> },
    { key: 'period', header: 'Hiệu lực', render: (o) => o.proEndUtc ? `Đến ${formatDateTime(o.proEndUtc)}` : '–' },
  ];

  if (loading) return <Loading text="Đang tải thông tin Thẻ hội viên..." />;

  return (
    <div className="stack">
      <div className="page-banner">
        <div>
          <span className="badge badge-info" style={{ marginBottom: 8 }}>Đặc quyền SportHub</span>
          <h1>Thẻ hội viên Pro</h1>
          <p className="muted" style={{ margin: 0 }}>
            Hưởng đơn giá ưu đãi Gói Pro (50.000đ/giờ thường, 80.000đ/giờ cao điểm) và tự do đặt lịch xen kẽ không giới hạn.
          </p>
        </div>
        <Link to="/courts" className="btn btn-secondary">Xem bảng giá Pro trên lịch sân</Link>
      </div>

      {error && <Alert tone="error">{error}</Alert>}

      {/* Trạng thái thành viên hiện tại */}
      {status && (
        <div className="card pro-status-card">
          <div>
            <span className="muted small">Hạng thẻ hiện tại của bạn</span>
            <div className="row-gap" style={{ marginTop: 4 }}>
              <StatusBadge status={status.tier} />
              {status.isPro && status.proExpiresAtUtc ? (
                <span>Còn <strong>{status.remainingDays} ngày</strong> (đến {formatDateTime(status.proExpiresAtUtc)})</span>
              ) : (
                <span className="muted">Bạn đang dùng hạng Thường</span>
              )}
            </div>
          </div>
          {status.isPro && <span className="muted small">Gia hạn thêm sẽ được cộng dồn trực tiếp từ ngày hết hạn hiện tại.</span>}
        </div>
      )}

      {/* Danh sách gói Pro */}
      <div className="plan-grid">
        {plans.map((plan) => (
          <article key={plan.id} className="card plan-card">
            <div className="plan-head">
              <h2>{plan.name}</h2>
              <div className="plan-price">
                <MoneyText value={plan.price} />
                <span className="muted small"> / {plan.durationDays} ngày</span>
              </div>
            </div>
            <ul className="benefit-list">
              {plan.benefits.map((b, i) => (
                <li key={i}>
                  <Check size={16} aria-hidden="true" /> <span>{b}</span>
                </li>
              ))}
            </ul>
            {user ? (
              user.role === 'CUSTOMER' ? (
                <div className="stack" style={{ gap: 8 }}>
                  <Button loading={busy} block onClick={() => handleBuy(plan.code)}>
                    {status?.isPro ? 'Gia hạn Thẻ Pro qua QR' : 'Mở Thẻ Pro qua QR'}
                  </Button>
                  <Button
                    variant="secondary"
                    block
                    disabled={busy || walletBalance < plan.price}
                    onClick={() => setWalletConfirmPlan(plan)}
                  >
                    <Wallet size={16} />
                    <span>
                      Thanh toán bằng Thẻ số dư ({formatMoney(walletBalance)})
                    </span>
                  </Button>
                  {walletBalance < plan.price && (
                    <span className="muted small" style={{ textAlign: 'center' }}>
                      Cần thêm {formatMoney(plan.price - walletBalance)} trong{' '}
                      <Link to="/wallet">Thẻ số dư SportHub</Link> để thanh toán trực tiếp.
                    </span>
                  )}
                </div>
              ) : (
                <Alert tone="info">Chỉ tài khoản Khách hàng mới có thể đăng ký Thẻ hội viên Pro.</Alert>
              )
            ) : (
              <Link to="/login?redirect=%2Fpro" className="btn btn-primary btn-block">
                Đăng nhập để mở Thẻ hội viên Pro
              </Link>
            )}
          </article>
        ))}
      </div>

      {/* Lịch sử mua gói */}
      {user?.role === 'CUSTOMER' && (
        <div className="card">
          <h2>Lịch sử giao dịch Thẻ hội viên</h2>
          {orders.length === 0 ? (
            <EmptyState title="Chưa có giao dịch nào" description="Các giao dịch mở hoặc gia hạn Thẻ hội viên Pro sẽ hiển thị tại đây." />
          ) : (
            <Table columns={orderColumns} rows={orders} rowKey={(o) => o.id} />
          )}
        </div>
      )}

      {/* Modal thanh toán QR mô phỏng */}
      <Modal
        open={!!activeOrder}
        title="Thanh toán Thẻ hội viên Pro qua QR"
        onClose={() => {
          if (activeOrder?.status === 'PENDING') {
            toast.show(`${SRS_ERRORS['E-SportHub-006']} (E-SportHub-006)`, 'info');
          }
          setActiveOrder(null);
        }}
        footer={
          activeOrder?.status === 'PENDING' ? (
            <>
              <Button
                variant="ghost"
                onClick={() => {
                  toast.show(`${SRS_ERRORS['E-SportHub-006']} (E-SportHub-006)`, 'info');
                  setActiveOrder(null);
                }}
              >
                Đóng
              </Button>
              <Button loading={busy} onClick={handleConfirm}>Xác nhận đã thanh toán (Mô phỏng)</Button>
            </>
          ) : (
            <Button onClick={() => setActiveOrder(null)}>Hoàn tất</Button>
          )
        }
      >
        {activeOrder && (
          <div className="stack">
            <div className="kv-row"><span>Mã yêu cầu</span><strong>{activeOrder.code}</strong></div>
            <div className="kv-row"><span>Số tiền</span><MoneyText value={activeOrder.amount} /></div>
            <div className="kv-row"><span>Trạng thái</span><StatusBadge status={activeOrder.status} /></div>

            {activeOrder.status === 'PENDING' && activeOrder.qrContent && (
              <div className="qr-box">
                <QrCode value={activeOrder.qrContent} size={180} label={`Mã QR thanh toán gói ${activeOrder.planName}`} />
                <p className="muted small">Quét mã QR bằng ứng dụng ngân hàng. Hết hạn lúc {formatDateTime(activeOrder.expiresAtUtc)}.</p>
                <Alert tone="info">Trong bản demo, bấm nút <strong>Xác nhận đã thanh toán (Mô phỏng)</strong> để kích hoạt thẻ ngay.</Alert>
              </div>
            )}

            {activeOrder.status === 'SUCCESS' && activeOrder.proEndUtc && (
              <Alert tone="success" title="Thanh toán thành công!">
                Thẻ hội viên Pro của bạn có hiệu lực đến <strong>{formatDateTime(activeOrder.proEndUtc)}</strong>.
              </Alert>
            )}
          </div>
        )}
      </Modal>

      {/* Modal xác nhận thanh toán bằng Thẻ số dư */}
      <Modal
        open={!!walletConfirmPlan}
        title="Thanh toán Gói Pro bằng Thẻ số dư"
        onClose={() => !busy && setWalletConfirmPlan(null)}
        footer={
          <>
            <Button variant="ghost" disabled={busy} onClick={() => setWalletConfirmPlan(null)}>
              Hủy
            </Button>
            <Button loading={busy} onClick={handlePayWithWallet}>
              Xác nhận trừ Thẻ số dư
            </Button>
          </>
        }
      >
        {walletConfirmPlan && (
          <div className="stack">
            <div className="kv-row"><span>Gói đăng ký</span><strong>{walletConfirmPlan.name}</strong></div>
            <div className="kv-row"><span>Số dư Thẻ hiện tại</span><MoneyText value={walletBalance} /></div>
            <div className="kv-row"><span>Số tiền thanh toán</span><MoneyText value={walletConfirmPlan.price} /></div>
            <div className="kv-row">
              <span>Số dư còn lại sau GD</span>
              <strong style={{ color: '#059669' }}>{formatMoney(walletBalance - walletConfirmPlan.price)}</strong>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
