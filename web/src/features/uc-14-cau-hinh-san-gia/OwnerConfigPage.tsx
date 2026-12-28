import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { ApiError } from '../../lib/client';
import { ownerConfigApi as ownerApi } from './ownerConfigApi';
import { sharedScheduleApi as scheduleApi } from '../../lib/mappers';
import type { CourtDto, PriceRuleDto, SystemPricingConfigDto } from '../../lib/types';
import { SRS_ERRORS, isValidPriceMultiple } from '../../lib/errors';
import { Alert, Loading, Modal, useToast } from '../../shared/Feedback';
import { Button, Field, MoneyText, StatusBadge, Table, type Column } from '../../shared/ui';

export function OwnerConfigPage() {
  const toast = useToast();
  const [courts, setCourts] = useState<CourtDto[]>([]);
  const [rules, setRules] = useState<PriceRuleDto[]>([]);
  const [pricingConfig, setPricingConfig] = useState<SystemPricingConfigDto | null>(null);
  const [priceErrors, setPriceErrors] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [savingPrices, setSavingPrices] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Modal chỉnh sửa từng sân
  const [editingCourt, setEditingCourt] = useState<CourtDto | null>(null);
  const [courtName, setCourtName] = useState('');
  const [courtDesc, setCourtDesc] = useState('');
  const [courtActive, setCourtActive] = useState(true);
  const [savingCourt, setSavingCourt] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [cList, rList, cfg] = await Promise.all([
        ownerApi.courts(),
        scheduleApi.priceRules(),
        ownerApi.pricingConfig(),
      ]);
      setCourts(cList);
      setRules(rList.map((r) => ({ ...r })));
      setPricingConfig(cfg);
      setPriceErrors({});
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Không tải được dữ liệu cấu hình sân.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const openEditCourt = (court: CourtDto) => {
    setEditingCourt(court);
    setCourtName(court.name);
    setCourtDesc(court.description ?? '');
    setCourtActive(court.isActive !== false);
  };

  const handleSaveCourt = async (e: FormEvent) => {
    e.preventDefault();
    if (!editingCourt) return;
    setSavingCourt(true);
    try {
      const updated = await ownerApi.updateCourt(editingCourt.id, {
        name: courtName,
        description: courtDesc,
        isActive: courtActive,
      });
      setCourts((prev) => prev.map((c) => (c.id === updated.id ? updated : c)));
      setEditingCourt(null);
      toast.show(`Đã lưu cấu hình ${updated.name}.`, 'success');
    } catch (err) {
      toast.show(err instanceof ApiError ? err.message : 'Cập nhật sân thất bại.', 'error');
    } finally {
      setSavingCourt(false);
    }
  };

  const validateMultiple = (key: string, val: number) => {
    setPriceErrors((prev) => {
      const next = { ...prev };
      if (!isValidPriceMultiple(val)) next[key] = `${SRS_ERRORS['E-SportHub-014']} (E-SportHub-014)`;
      else delete next[key];
      return next;
    });
  };

  const updateRulePrice = (id: number, field: 'regularPrice' | 'proPrice', raw: string) => {
    const val = Math.max(0, Number(raw.replace(/[^\d]/g, '')) || 0);
    validateMultiple(`${id}-${field}`, val);
    setRules((prev) =>
      prev.map((r) => (r.id === id ? { ...r, [field]: val } : r))
    );
  };

  const updateProPlanPrice = (raw: string) => {
    const val = Math.max(0, Number(raw.replace(/[^\d]/g, '')) || 0);
    validateMultiple('proPlanPrice', val);
    setPricingConfig((prev) => (prev ? { ...prev, proPlanPrice: val } : prev));
  };

  const updateRuleHour = (id: number, field: 'startHour' | 'endHour', val: number) => {
    setRules((prev) => prev.map((r) => (r.id === id ? { ...r, [field]: val } : r)));
  };

  const handleSavePrices = async () => {
    const nextErrors: Record<string, string> = {};
    for (const r of rules) {
      if (!isValidPriceMultiple(r.regularPrice)) {
        nextErrors[`${r.id}-regularPrice`] = `${SRS_ERRORS['E-SportHub-014']} (E-SportHub-014)`;
      }
      if (!isValidPriceMultiple(r.proPrice)) {
        nextErrors[`${r.id}-proPrice`] = `${SRS_ERRORS['E-SportHub-014']} (E-SportHub-014)`;
      }
    }
    if (pricingConfig && !isValidPriceMultiple(pricingConfig.proPlanPrice)) {
      nextErrors.proPlanPrice = `${SRS_ERRORS['E-SportHub-014']} (E-SportHub-014)`;
    }
    setPriceErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) {
      toast.show(`${SRS_ERRORS['E-SportHub-014']} (E-SportHub-014)`, 'error');
      window.setTimeout(() => {
        document.querySelector<HTMLElement>('.field-error input')?.focus();
      }, 0);
      return;
    }

    setSavingPrices(true);
    try {
      if (pricingConfig) {
        const normalRule = rules.find((r) => !r.isPeak);
        const peakRule = rules.find((r) => r.isPeak);
        const updatedCfg = await ownerApi.updatePricingConfig({
          ...pricingConfig,
          normalPriceFree: normalRule?.regularPrice ?? pricingConfig.normalPriceFree,
          normalPricePro: normalRule?.proPrice ?? pricingConfig.normalPricePro,
          peakPriceFree: peakRule?.regularPrice ?? pricingConfig.peakPriceFree,
          peakPricePro: peakRule?.proPrice ?? pricingConfig.peakPricePro,
          peakStartHour: peakRule?.startHour ?? pricingConfig.peakStartHour,
          peakEndHour: peakRule?.endHour ?? pricingConfig.peakEndHour,
        });
        setPricingConfig(updatedCfg);
      }
      const saved = await ownerApi.updatePriceRules(rules);
      setRules(saved);
      toast.show('Đã cập nhật bảng giá, khung giờ và phí Gói Pro toàn hệ thống!', 'success');
    } catch (err) {
      toast.show(err instanceof ApiError ? `${err.message} (${err.code})` : 'Lưu bảng giá thất bại.', 'error');
    } finally {
      setSavingPrices(false);
    }
  };

  const courtColumns: Column<CourtDto>[] = [
    { key: 'id', header: 'Mã sân', render: (c) => <code>#{c.id}</code> },
    { key: 'name', header: 'Tên sân', render: (c) => <strong>{c.name}</strong> },
    {
      key: 'desc',
      header: 'Vị trí & Mặt thảm',
      render: (c) => <span className="muted">{c.description || '–'}</span>,
    },
    {
      key: 'status',
      header: 'Trạng thái vận hành',
      render: (c) => (
        <StatusBadge status={c.isActive === false ? 'MAINTENANCE' : 'ACTIVE'} />
      ),
    },
    {
      key: 'action',
      header: 'Thao tác',
      align: 'right',
      render: (c) => (
        <Button variant="secondary" onClick={() => openEditCourt(c)}>
          Chỉnh sửa
        </Button>
      ),
    },
  ];

  if (loading) return <Loading text="Đang tải cấu hình hệ thống sân..." />;

  const activeCourtsCount = courts.filter((c) => c.isActive !== false).length;

  return (
    <div className="stack">
      <div className="page-banner">
        <div>
          <span className="badge badge-info" style={{ marginBottom: 8 }}>
            Quản trị Chủ sân (OWNER) · UC-14
          </span>
          <h1>Cấu hình Sân &amp; Bảng giá</h1>
          <p className="muted" style={{ margin: 0 }}>
            Quản lý trạng thái hoạt động của 6 sân cầu lông tiêu chuẩn và điều chỉnh đơn giá Giờ thường / Giờ cao điểm.
          </p>
        </div>
        <div className="row-gap">
          <Link to="/owner/revenue" className="btn btn-secondary">
            Xem thống kê doanh thu (UC-15)
          </Link>
          <Link to="/courts" className="btn btn-primary">
            Xem lịch sân khách hàng →
          </Link>
        </div>
      </div>

      {error && <Alert tone="error">{error}</Alert>}

      {/* Khối 1: Cấu hình danh sách 6 sân */}
      <section className="card stack">
        <div className="owner-section-head">
          <div>
            <h2>Danh sách 6 sân cầu lông ({activeCourtsCount}/{courts.length} đang mở đặt)</h2>
            <p className="muted small" style={{ margin: 0 }}>
              Sân chuyển sang trạng thái <strong>Bảo trì</strong> sẽ tạm ẩn khỏi lưới đặt sân trực tuyến của khách hàng.
            </p>
          </div>
        </div>

        <Table columns={courtColumns} rows={courts} rowKey={(c) => c.id} />
      </section>

      {/* Khối 2: Cấu hình Bảng giá khung giờ */}
      <section className="card stack">
        <div className="owner-section-head">
          <div>
            <h2>Bảng giá thuê sân &amp; Phí Gói Pro</h2>
            <p className="muted small" style={{ margin: 0 }}>
              Mọi đơn giá và phí Gói Pro phải là số nguyên dương, bội số của 1.000đ (E-SportHub-014). Cấu hình mới chỉ áp dụng cho đơn tạo sau thời điểm lưu.
            </p>
          </div>
          <Button loading={savingPrices} onClick={handleSavePrices}>
            Lưu bảng giá mới
          </Button>
        </div>

        <div className="owner-price-grid">
          {rules.map((rule) => (
            <div
              key={rule.id}
              className={`owner-price-card ${rule.isPeak ? 'is-peak' : 'is-regular'}`}
            >
              <div className="owner-price-card-top">
                <div>
                  <span className={`badge ${rule.isPeak ? 'badge-warning' : 'badge-success'}`}>
                    {rule.isPeak ? 'Khung giờ Vàng / Cao điểm' : 'Khung giờ Thường'}
                  </span>
                  <h3 style={{ marginTop: 8, marginBottom: 2 }}>{rule.name}</h3>
                </div>
                <div className="owner-price-preview">
                  <MoneyText value={rule.regularPrice} />
                  <span className="muted small">/giờ</span>
                </div>
              </div>

              <div className="owner-hour-row">
                <div className="field">
                  <label htmlFor={`start-${rule.id}`}>Giờ bắt đầu</label>
                  <input
                    id={`start-${rule.id}`}
                    type="number"
                    min={5}
                    max={23}
                    value={rule.startHour}
                    onChange={(e) => updateRuleHour(rule.id, 'startHour', Number(e.target.value))}
                  />
                </div>
                <div className="field">
                  <label htmlFor={`end-${rule.id}`}>Giờ kết thúc</label>
                  <input
                    id={`end-${rule.id}`}
                    type="number"
                    min={6}
                    max={24}
                    value={rule.endHour}
                    onChange={(e) => updateRuleHour(rule.id, 'endHour', Number(e.target.value))}
                  />
                </div>
              </div>

              <div className="owner-hour-row">
                <div className={`field ${priceErrors[`${rule.id}-regularPrice`] ? 'field-error' : ''}`}>
                  <label htmlFor={`reg-price-${rule.id}`}>Đơn giá Thường (VNĐ/h)</label>
                  <input
                    id={`reg-price-${rule.id}`}
                    type="number"
                    step={1000}
                    min={1000}
                    value={rule.regularPrice}
                    aria-invalid={!!priceErrors[`${rule.id}-regularPrice`]}
                    aria-describedby={priceErrors[`${rule.id}-regularPrice`] ? `err-reg-${rule.id}` : undefined}
                    onChange={(e) => updateRulePrice(rule.id, 'regularPrice', e.target.value)}
                  />
                  {priceErrors[`${rule.id}-regularPrice`] && (
                    <small id={`err-reg-${rule.id}`} className="error-text">{priceErrors[`${rule.id}-regularPrice`]}</small>
                  )}
                </div>
                <div className={`field ${priceErrors[`${rule.id}-proPrice`] ? 'field-error' : ''}`}>
                  <label htmlFor={`pro-price-${rule.id}`}>Đơn giá Gói Pro (VNĐ/h)</label>
                  <input
                    id={`pro-price-${rule.id}`}
                    type="number"
                    step={1000}
                    min={1000}
                    value={rule.proPrice}
                    aria-invalid={!!priceErrors[`${rule.id}-proPrice`]}
                    aria-describedby={priceErrors[`${rule.id}-proPrice`] ? `err-pro-${rule.id}` : undefined}
                    onChange={(e) => updateRulePrice(rule.id, 'proPrice', e.target.value)}
                  />
                  {priceErrors[`${rule.id}-proPrice`] && (
                    <small id={`err-pro-${rule.id}`} className="error-text">{priceErrors[`${rule.id}-proPrice`]}</small>
                  )}
                </div>
              </div>
            </div>
          ))}

          {pricingConfig && (
            <div className="owner-price-card is-regular">
              <div className="owner-price-card-top">
                <div>
                  <span className="badge badge-info">Cấu hình chung (FR-009)</span>
                  <h3 style={{ marginTop: 8, marginBottom: 2 }}>Giờ hoạt động &amp; Phí Gói Pro</h3>
                </div>
                <div className="owner-price-preview">
                  <MoneyText value={pricingConfig.proPlanPrice} />
                  <span className="muted small">/{pricingConfig.proDurationDays} ngày</span>
                </div>
              </div>

              <div className="owner-hour-row">
                <div className="field">
                  <label htmlFor="cfg-open-hour">Giờ mở cửa</label>
                  <input
                    id="cfg-open-hour"
                    type="number"
                    min={5}
                    max={22}
                    value={pricingConfig.openHour}
                    onChange={(e) =>
                      setPricingConfig((prev) => (prev ? { ...prev, openHour: Number(e.target.value) } : prev))
                    }
                  />
                </div>
                <div className="field">
                  <label htmlFor="cfg-close-hour">Giờ đóng cửa</label>
                  <input
                    id="cfg-close-hour"
                    type="number"
                    min={6}
                    max={24}
                    value={pricingConfig.closeHour}
                    onChange={(e) =>
                      setPricingConfig((prev) => (prev ? { ...prev, closeHour: Number(e.target.value) } : prev))
                    }
                  />
                </div>
              </div>

              <div className={`field ${priceErrors.proPlanPrice ? 'field-error' : ''}`}>
                <label htmlFor="cfg-pro-plan-price">Phí Gói Pro ({pricingConfig.proDurationDays} ngày · VNĐ)</label>
                <input
                  id="cfg-pro-plan-price"
                  type="number"
                  step={1000}
                  min={1000}
                  value={pricingConfig.proPlanPrice}
                  aria-invalid={!!priceErrors.proPlanPrice}
                  aria-describedby={priceErrors.proPlanPrice ? 'err-pro-plan-price' : undefined}
                  onChange={(e) => updateProPlanPrice(e.target.value)}
                />
                {priceErrors.proPlanPrice && (
                  <small id="err-pro-plan-price" className="error-text">{priceErrors.proPlanPrice}</small>
                )}
              </div>
            </div>
          )}
        </div>
      </section>

      {/* Modal cập nhật sân */}
      <Modal
        open={!!editingCourt}
        title={editingCourt ? `Chỉnh sửa ${editingCourt.name}` : 'Chỉnh sửa sân'}
        onClose={() => setEditingCourt(null)}
        footer={
          <>
            <Button variant="ghost" onClick={() => setEditingCourt(null)}>
              Hủy
            </Button>
            <Button loading={savingCourt} onClick={handleSaveCourt}>
              Lưu thay đổi
            </Button>
          </>
        }
      >
        <form className="stack" onSubmit={handleSaveCourt}>
          <Field
            label="Tên hiển thị của sân"
            value={courtName}
            onChange={(e) => setCourtName(e.target.value)}
            required
          />
          <Field
            label="Mô tả khu vực & chất liệu thảm"
            value={courtDesc}
            onChange={(e) => setCourtDesc(e.target.value)}
            placeholder="Ví dụ: Dãy A · Gần sảnh · Thảm Yonex 4.5mm"
          />
          <label className="owner-switch-row">
            <input
              type="checkbox"
              checked={courtActive}
              onChange={(e) => setCourtActive(e.target.checked)}
            />
            <span>Cho phép khách hàng đặt trực tuyến sân này (Đang hoạt động)</span>
          </label>
        </form>
      </Modal>
    </div>
  );
}
