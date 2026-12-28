import { Button } from './ui';

interface PaginationProps {
  page: number;
  totalPages: number;
  totalCount: number;
  itemLabel?: string;
  onPageChange: (nextPage: number) => void;
}

/**
 * Component phân trang dùng chung theo 05-UI-UX mục 4:
 * nằm trong <nav aria-label="Phân trang">, trang đang xem có aria-current="page".
 */
export function Pagination({
  page,
  totalPages,
  totalCount,
  itemLabel = 'mục',
  onPageChange,
}: PaginationProps) {
  if (totalPages <= 1) return null;

  return (
    <nav className="row-between" aria-label="Phân trang">
      <span className="muted small">
        Trang <strong aria-current="page">{page}</strong> / {totalPages} · Tổng {totalCount} {itemLabel}
      </span>
      <div className="row-gap">
        <Button
          variant="secondary"
          disabled={page <= 1}
          onClick={() => onPageChange(Math.max(1, page - 1))}
        >
          ← Trang trước
        </Button>
        <Button
          variant="secondary"
          disabled={page >= totalPages}
          onClick={() => onPageChange(Math.min(totalPages, page + 1))}
        >
          Trang sau →
        </Button>
      </div>
    </nav>
  );
}
