/**
 * Ma trận mã lỗi chuẩn theo tài liệu SRS v1.10 (02-SRS-SportHub-Dac-Ta-Logic.md, mục 6).
 * Thông báo hiển thị trên UI bám đúng bảng này và luôn kèm hành động tiếp theo khi có cách xử lý.
 */
export const SRS_ERRORS = {
  'E-SportHub-001': 'Khung giờ đã qua thời điểm hiện tại, vui lòng chọn khung giờ khác.',
  'E-SportHub-002': 'Khung giờ đã chọn trên sân vừa có người đặt, vui lòng chọn lại.',
  'E-SportHub-003': 'Tài khoản Gói Thường không được đặt xen kẽ bỏ trống 1 giờ trên cùng sân trong ngày.',
  'E-SportHub-004': 'Các khung giờ của một hạng mục sân phải liền kề liên tiếp nhau.',
  'E-SportHub-005': 'Khung giờ vừa được người khác hoàn tất đặt trước, giao dịch chưa thu cọc, vui lòng chọn lại.',
  'E-SportHub-006': 'Giao dịch quét mã QR chưa được xác nhận hoàn tất, chưa phát sinh khóa sân hay thu tiền.',
  'E-SportHub-007': 'Mã nhận sân không tồn tại hoặc không còn hạng mục sân chờ nhận.',
  'E-SportHub-008': 'Chưa tới thời gian nhận sân hợp lệ, chỉ nhận sân trước giờ bắt đầu tối đa 15 phút.',
  'E-SportHub-009': 'Tài khoản không đủ quyền thực hiện.',
  'E-SportHub-010': 'Đơn chưa xác nhận thu đủ phần tiền còn lại tại quầy nên chưa thể hoàn tất.',
  'E-SportHub-011': 'Hạng mục sân đã tự động hủy do quá hạn nhận sân 15 phút.',
  'E-SportHub-012': 'Email, số điện thoại hoặc mật khẩu không đúng.',
  'E-SportHub-013': 'Đã quá thời hạn cho phép hủy hạng mục sân này.',
  'E-SportHub-014': 'Đơn giá phải là số nguyên dương và là bội số của 1.000 VNĐ.',
  'E-SportHub-015': 'Số điện thoại hoặc email đã được đăng ký.',
  'E-SportHub-016': 'Tài khoản tạm khóa do đăng nhập sai nhiều lần, vui lòng thử lại sau 5 phút.',
  'E-SportHub-017': 'Phiên đăng nhập đã hết hạn, vui lòng đăng nhập lại.',
  'E-SportHub-018': 'Dữ liệu nhập chưa hợp lệ, vui lòng kiểm tra các trường được đánh dấu.',
  'E-SportHub-019': 'Hệ thống đang bảo trì, vui lòng quay lại sau.',
  'E-SportHub-020': 'Mã QR đã hết hiệu lực do hệ thống vừa cập nhật, vui lòng tạo lại mã QR.',
  'E-SportHub-021': 'Chỉ cập nhật được khi đang bảo trì, và chỉ bật bảo trì ngoài giờ hoạt động.',
  'E-SportHub-022': 'Chỉ được đặt sân trong vòng 7 ngày tính cả hôm nay.',
  'E-SportHub-500': 'Hệ thống đang gặp sự cố, vui lòng thử lại sau.',
} as const;

export type SrsErrorCode = keyof typeof SRS_ERRORS;

export function isValidPriceMultiple(value: number): boolean {
  return Number.isInteger(value) && value > 0 && value % 1000 === 0;
}
