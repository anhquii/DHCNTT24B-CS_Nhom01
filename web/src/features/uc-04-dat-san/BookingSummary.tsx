import { X } from '@phosphor-icons/react';
import type { CourtScheduleDto } from '../../lib/types';
import { formatMoney, hourRange, pad2 } from '../../lib/format';
import { MoneyText } from '../../shared/ui';
import { computeDepositTotal, groupSelectedByCourt } from './onlineBookingApi';
import type { SelectedSlot } from '../uc-03-lich-san/SlotGrid';
import styles from './BookingSummary.module.css';

interface BookingSummaryProps {
  courts: CourtScheduleDto[];
  selected: SelectedSlot[];
  payInFull: boolean;
  submitting?: boolean;
  onChangePayInFull: (payInFull: boolean) => void;
  onRemoveCourt: (courtId: number) => void;
  onClearAll: () => void;
  onAddMatchingCourt: () => void;
  canAddMatchingCourt: boolean;
  onContinue: () => void;
}

export function BookingSummary({
  courts,
  selected,
  payInFull,
  submitting = false,
  onChangePayInFull,
  onRemoveCourt,
  onClearAll,
  onAddMatchingCourt,
  canAddMatchingCourt,
  onContinue,
}: BookingSummaryProps) {
  const groups = groupSelectedByCourt(selected);
  const totalCourts = courts.length || 6;

  if (groups.length === 0) {
    return (
      <aside className={`${styles.summaryCard} ${styles.summaryEmptyCard}`} aria-label="Đơn đang chọn">
        <h2 className={styles.title}>Đơn đang chọn</h2>
        <p className={styles.emptyDesc}>
          Chưa có khung giờ nào. Bấm chọn một hoặc nhiều ô Trống liền kề trên bảng lịch bên trái để xem báo giá.
        </p>
        <button type="button" className={styles.disabledNoticeBtn} disabled>
          Chọn ít nhất 01 khung giờ để tiếp tục
        </button>
      </aside>
    );
  }

  const totalHours = selected.length;
  const totalAmount = groups.reduce((sum, g) => sum + g.subtotal, 0);
  const depositAmount = computeDepositTotal(groups);
  const payNowAmount = payInFull ? totalAmount : depositAmount;
  const remainingAmount = totalAmount - depositAmount;
  const hasNonContiguous = groups.some((g) => !g.isContiguous);

  return (
    <>
      <aside className={styles.summaryCard} aria-label="Đơn đang chọn">
        <div className={styles.headRow}>
          <h2 className={styles.title}>Đơn đang chọn</h2>
          <span className={styles.counter}>
            {groups.length}/{totalCourts} sân · {totalHours} giờ
          </span>
        </div>

        <div className={styles.itemsList} aria-live="polite">
          {groups.map((g) => {
            const firstHour = g.hours[0];
            const lastHour = g.hours[g.hours.length - 1] + 1;
            const rangeText = g.isContiguous
              ? `${hourRange(firstHour, lastHour)} (${g.hours.length} giờ${g.peakHours === g.hours.length && g.peakHours > 0 ? ' cao điểm' : ''})`
              : `Giờ rời rạc (${g.hours.map((h) => `${pad2(h)}:00`).join(', ')}) — cần chọn liền kề`;

            return (
              <div
                key={g.courtId}
                className={`${styles.courtItem} ${!g.isContiguous ? styles.courtItemInvalid : ''}`}
              >
                <div className={styles.courtMeta}>
                  <span className={styles.courtName}>{g.courtName}</span>
                  <span className={g.isContiguous ? styles.courtHours : styles.courtHoursWarn}>
                    {rangeText}
                  </span>
                </div>
                <div className={styles.priceAndRemove}>
                  <MoneyText value={g.subtotal} className={styles.itemPrice} />
                  <button
                    type="button"
                    className={styles.removeBtn}
                    aria-label={`Bỏ chọn ${g.courtName}`}
                    onClick={() => onRemoveCourt(g.courtId)}
                  >
                    <X size={14} aria-hidden="true" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>

        {groups.length < totalCourts && (
          <button
            type="button"
            className={styles.addCourtBtn}
            disabled={!canAddMatchingCourt}
            title={
              canAddMatchingCourt
                ? 'Tự động chọn thêm 1 sân còn trống cùng dải giờ'
                : 'Không còn sân trống cùng dải giờ để gộp nhanh'
            }
            onClick={onAddMatchingCourt}
          >
            + Thêm sân cùng khung giờ
          </button>
        )}

        <div className={styles.divider} />

        <div className={styles.paySection} role="radiogroup" aria-label="Hình thức thanh toán">
          <p className={styles.payLabel}>Hình thức thanh toán</p>

          <button
            type="button"
            role="radio"
            aria-checked={!payInFull}
            className={`${styles.payOption} ${!payInFull ? styles.payOptionActive : ''}`}
            onClick={() => onChangePayInFull(false)}
          >
            <div className={styles.payOptionTop}>
              <span className={styles.payOptionTitle}>
                {!payInFull ? '●' : '○'} Đặt cọc trước 20%
              </span>
              <span className={styles.payOptionAmount}>{formatMoney(depositAmount)}</span>
            </div>
            <span className={styles.payOptionHint}>
              Còn lại {formatMoney(remainingAmount)} thanh toán tại quầy khi nhận sân
            </span>
          </button>

          <button
            type="button"
            role="radio"
            aria-checked={payInFull}
            className={`${styles.payOption} ${payInFull ? styles.payOptionActive : ''}`}
            onClick={() => onChangePayInFull(true)}
          >
            <div className={styles.payOptionTop}>
              <span className={styles.payOptionTitle}>
                {payInFull ? '●' : '○'} Thanh toán đủ 100%
              </span>
              <span className={styles.payOptionAmount}>{formatMoney(totalAmount)}</span>
            </div>
          </button>
        </div>

        <div className={styles.divider} />

        <div className={styles.totalsBlock}>
          <div className={styles.totalRow}>
            <span>Tổng thành tiền ({totalHours} giờ)</span>
            <span className={styles.totalRowValue}>{formatMoney(totalAmount)}</span>
          </div>
          <div className={styles.payNowRow}>
            <span className={styles.payNowLabel}>Thanh toán ngay</span>
            <span className={styles.payNowValue}>{formatMoney(payNowAmount)}</span>
          </div>
        </div>

        <button
          type="button"
          className={styles.submitBtn}
          disabled={submitting || hasNonContiguous}
          aria-busy={submitting || undefined}
          onClick={onContinue}
        >
          {submitting
            ? 'Đang kiểm tra lịch...'
            : hasNonContiguous
              ? 'Cần chọn các khung giờ liền kề'
              : 'Tiếp tục thanh toán'}
        </button>

        <button type="button" className={styles.clearBtn} onClick={onClearAll}>
          Bỏ chọn tất cả
        </button>
      </aside>

      <div className={styles.mobileStickyBar} role="region" aria-label="Thanh thanh toán nhanh">
        <div className={styles.mobileBarMeta}>
          <span className={styles.mobileBarSub}>
            {groups.length} sân · {totalHours} giờ · {payInFull ? 'Trả đủ 100%' : 'Cọc 20%'}
          </span>
          <span className={styles.mobileBarAmount}>{formatMoney(payNowAmount)}</span>
        </div>
        <button
          type="button"
          className={styles.mobileBarCta}
          disabled={submitting || hasNonContiguous}
          onClick={onContinue}
        >
          {submitting ? 'Đang kiểm tra...' : 'Thanh toán'}
        </button>
      </div>
    </>
  );
}
