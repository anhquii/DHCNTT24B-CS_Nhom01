export const COURT_META: Record<number, { row: string; pos: string; mat: string }> = {
  1: { row: 'Dãy A', pos: 'Đầu dãy', mat: 'Thảm PVC Victor Pro' },
  2: { row: 'Dãy A', pos: 'Trung tâm', mat: 'Thảm PVC Victor Pro' },
  3: { row: 'Dãy A', pos: 'Cuối dãy', mat: 'Thảm PVC Victor Pro' },
  4: { row: 'Dãy B', pos: 'Đầu dãy', mat: 'Thảm PVC Victor Pro' },
  5: { row: 'Dãy B', pos: 'Trung tâm', mat: 'Thảm PVC Victor Pro' },
  6: { row: 'Dãy B', pos: 'Cuối dãy', mat: 'Thảm PVC Victor Pro' },
};

export function getCourtSubtitle(courtId: number): string {
  const meta = COURT_META[courtId];
  return meta ? `${meta.row} · ${meta.pos} · ${meta.mat}` : 'Cụm sân tiêu chuẩn · Thảm PVC Victor Pro';
}
