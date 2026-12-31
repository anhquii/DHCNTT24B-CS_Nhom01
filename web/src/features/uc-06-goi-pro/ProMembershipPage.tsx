import { useCallback, useEffect, useState } from 'react';
import { Check, Crown, Lightning } from '@phosphor-icons/react';
import { ApiError } from '../../lib/client';
import { membershipApi } from './membershipApi';
import type { MembershipOrderDto, MembershipPlanDto, MembershipStatusDto } from '../../lib/types';
import { useAuth } from '../../auth/useAuth';
import { SRS_ERRORS } from '../../lib/errors';
import { Alert, EmptyState, Loading, Modal } from '../../shared/Feedback';
import { useToast } from '../../shared/toastContext';
import { QrCode } from '../../shared/QrCode';
import { Button, MoneyText, StatusBadge, Table, type Column } from '../../shared/ui';
import { formatDateTime, formatMoney } from '../../lib/format';

export function ProMembershipPage() {
  const { user, refresh: refreshAuth, openAuthModal } = useAuth();
  const toast = useToast();

  const [plans, setPlans] = useState<MembershipPlanDto[]>([]);
  const [status, setStatus] = useState<MembershipStatusDto | null>(null);
  const [orders, setOrders] = useState<MembershipOrderDto[]>([]);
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
        const [st, ord] = await Promise.all([membershipApi.myStatus(), membershipApi.myOrders()]);
        setStatus(st);
        setOrders(ord);
      } else {
        setStatus(null);
        setOrders([]);
      }
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Không tải được thông tin Thẻ hội viên.');
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const p = await membershipApi.plans();
        if (!active) return;
        setPlans(p);
        if (user?.role === 'CUSTOMER') {
          const [st, ord] = await Promise.all([membershipApi.myStatus(), membershipApi.myOrders()]);
          if (!active) return;
          setStatus(st);
          setOrders(ord);
        } else {
          setStatus(null);
          setOrders([]);
        }
        setError(null);
      } catch (err) {
        if (!active) return;
        setError(err instanceof ApiError ? err.message : 'Không tải được thông tin Thẻ hội viên.');
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [user]);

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

  const orderColumns: Column<MembershipOrderDto>[] = [
    { key: 'code', header: 'Mã giao dịch', render: (o) => <code>{o.code}</code> },
    { key: 'plan', header: 'Gói thẻ', render: (o) => o.planName },
    { key: 'amount', header: 'Số tiền', align: 'right', render: (o) => <MoneyText value={o.amount} /> },
    { key: 'status', header: 'Trạng thái', render: (o) => <StatusBadge status={o.status} /> },
    { key: 'period', header: 'Hiệu lực', render: (o) => (o.proEndUtc ? `Đến ${formatDateTime(o.proEndUtc)}` : '–') },
  ];

  if (loading) return <Loading text="Đang tải thông tin Thẻ hội viên..." />;

  const primaryPlan = plans[0];
  const proPrice = primaryPlan?.price ?? 199_000;
  const proDays = primaryPlan?.durationDays ?? 30;
  const proCode = primaryPlan?.code ?? 'PRO_30D';

  return (
    <div className="ed-pro-page">
      {/* Phần đầu trang & so sánh 2 gói theo ảnh mẫu */}
      <header className="ed-pro-header">
        <div className="ed-pro-eyebrow">
          <Crown size={15} weight="fill" aria-hidden="true" />
          <span>HỘI VIÊN SPORTHUB PRO</span>
        </div>

        <div className="ed-pro-title-row">
          <div>
            <h1 className="ed-pro-title">Mua &amp; gia hạn Gói Pro {proDays} ngày</h1>
            <p className="ed-pro-subtitle">
              Quyền lợi Pro áp dụng tự động cho mọi ngày chơi nằm trong hạn gói. Gia hạn khi còn hạn sẽ được cộng dồn thêm {proDays} ngày.
            </p>
          </div>

          {status && (
            <div className={`ed-pro-status-pill ${status.isPro ? 'is-pro' : ''}`}>
              <StatusBadge status={status.tier} />
              {status.isPro && status.proExpiresAtUtc ? (
                <span>
                  Còn <strong>{status.remainingDays} ngày</strong> · đến {formatDateTime(status.proExpiresAtUtc)}
                </span>
              ) : (
                <span>Bạn đang dùng Gói Thường</span>
              )}
            </div>
          )}
        </div>
      </header>

      {error && <Alert tone="error">{error}</Alert>}

      {/* 2 thẻ so sánh Gói Thường & Gói Pro */}
      <div className="ed-pro-compare">
        {/* Cột trái: Gói Thường */}
        <article className="ed-pro-card" data-reveal="up" data-reveal-delay="60">
          <span className="ed-pro-pill-tag">GÓI THƯỜNG</span>
          <div className="ed-pro-price-row">
            <strong className="ed-pro-price">Miễn phí</strong>
          </div>
          <p className="ed-pro-card-desc">
            Mặc định cho mọi tài khoản mới, phù hợp với người chơi theo buổi lẻ.
          </p>

          <ul className="ed-pro-checklist">
            <li>
              <Check size={16} weight="bold" aria-hidden="true" />
              <span>
                Giờ thường (08:00–17:00): <strong>80.000đ/giờ</strong>
              </span>
            </li>
            <li>
              <Check size={16} weight="bold" aria-hidden="true" />
              <span>
                Giờ cao điểm (17:00–21:00): <strong>120.000đ/giờ</strong>
              </span>
            </li>
            <li>
              <Check size={16} weight="bold" aria-hidden="true" />
              <span>Đặt 1 giờ hoặc gộp tối đa 6 sân, cọc 20% hoặc trả 100% qua QR</span>
            </li>
            <li>
              <Check size={16} weight="bold" aria-hidden="true" />
              <span>Không đặt xen kẽ bỏ trống đúng 1 giờ trên cùng sân trong ngày</span>
            </li>
          </ul>
        </article>

        {/* Cột phải: Gói Pro */}
        <article className="ed-pro-card is-featured" data-reveal="up" data-reveal-delay="180">
          <span className="ed-pro-pill-tag is-featured">
            <Crown size={14} weight="fill" aria-hidden="true" />
            <span>GÓI PRO · TIẾT KIỆM TỐI ĐA</span>
          </span>

          <div className="ed-pro-price-row">
            <strong className="ed-pro-price is-green">{formatMoney(proPrice)}</strong>
            <span className="ed-pro-price-unit">/ {proDays} ngày</span>
          </div>

          <p className="ed-pro-card-desc">
            Hoàn vốn ngay từ buổi đánh thứ 3 trong tháng. Gia hạn khi còn hạn tự động cộng dồn {proDays} ngày.
          </p>

          <ul className="ed-pro-checklist">
            <li>
              <Check size={16} weight="bold" aria-hidden="true" />
              <span>
                Giờ thường chỉ còn <strong>50.000đ/giờ</strong> (tiết kiệm 30.000đ/giờ)
              </span>
            </li>
            <li>
              <Check size={16} weight="bold" aria-hidden="true" />
              <span>
                Giờ cao điểm chỉ còn <strong>80.000đ/giờ</strong> (tiết kiệm 40.000đ/giờ)
              </span>
            </li>
            <li>
              <Check size={16} weight="bold" aria-hidden="true" />
              <span>Không bị giới hạn đặt xen kẽ 1 giờ – linh hoạt mọi khung giờ</span>
            </li>
            <li>
              <Check size={16} weight="bold" aria-hidden="true" />
              <span>Áp dụng ngay lập tức cho mọi đơn có ngày chơi nằm trong hạn Pro</span>
            </li>
          </ul>

          <div className="ed-pro-cta-wrap">
            {user ? (
              user.role === 'CUSTOMER' ? (
                <button
                  type="button"
                  className="ed-pro-cta-btn"
                  disabled={busy}
                  aria-busy={busy || undefined}
                  onClick={() => handleBuy(proCode)}
                >
                  <Lightning size={17} weight="fill" aria-hidden="true" />
                  <span>
                    {busy
                      ? 'Đang tạo mã QR...'
                      : status?.isPro
                        ? `Gia hạn Gói Pro ngay (${formatMoney(proPrice)})`
                        : `Mua Gói Pro ngay (${formatMoney(proPrice)})`}
                  </span>
                </button>
              ) : (
                <Alert tone="info">Chỉ tài khoản Khách hàng mới có thể đăng ký Thẻ hội viên Pro.</Alert>
              )
            ) : (
              <button
                type="button"
                className="ed-pro-cta-btn"
                onClick={() => openAuthModal('login', { redirectTo: '/pro' })}
              >
                <Lightning size={17} weight="fill" aria-hidden="true" />
                <span>Đăng nhập để mua Gói Pro ({formatMoney(proPrice)})</span>
              </button>
            )}
          </div>
        </article>
      </div>

      {/* Lịch sử mua gói */}
      {user?.role === 'CUSTOMER' && (
        <div className="card">
          <h2>Lịch sử giao dịch Thẻ hội viên</h2>
          {orders.length === 0 ? (
            <EmptyState
              title="Chưa có giao dịch nào"
              description="Các giao dịch mở hoặc gia hạn Thẻ hội viên Pro sẽ hiển thị tại đây."
            />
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
              <Button loading={busy} onClick={handleConfirm}>
                Xác nhận đã thanh toán (Mô phỏng)
              </Button>
            </>
          ) : (
            <Button onClick={() => setActiveOrder(null)}>Hoàn tất</Button>
          )
        }
      >
        {activeOrder && (
          <div className="stack">
            <div className="kv-row">
              <span>Mã yêu cầu</span>
              <strong>{activeOrder.code}</strong>
            </div>
            <div className="kv-row">
              <span>Số tiền</span>
              <MoneyText value={activeOrder.amount} />
            </div>
            <div className="kv-row">
              <span>Trạng thái</span>
              <StatusBadge status={activeOrder.status} />
            </div>

            {activeOrder.status === 'PENDING' && activeOrder.qrContent && (
              <div className="qr-box">
                <QrCode
                  value={activeOrder.qrContent}
                  vietQrUrl={activeOrder.vietQrUrl}
                  defaultMode={activeOrder.paymentMode?.toLowerCase() === 'vietqr' ? 'vietqr' : 'simulated'}
                  size={180}
                  label={`Mã QR thanh toán gói ${activeOrder.planName}`}
                />
                <p className="muted small">
                  Quét mã QR bằng ứng dụng ngân hàng. Hết hạn lúc {formatDateTime(activeOrder.expiresAtUtc)}.
                </p>
                <Alert tone="info">
                  Trong bản demo, bấm nút <strong>Xác nhận đã thanh toán (Mô phỏng)</strong> để kích hoạt thẻ ngay.
                </Alert>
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
    </div>
  );
}
