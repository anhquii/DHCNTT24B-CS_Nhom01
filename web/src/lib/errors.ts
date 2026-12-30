/**
 * Ma trận mã lỗi chuẩn theo tài liệu SRS (02-SRS-SportHub-Dac-Ta-Logic.md, mục 6).
 * Thông báo hiển thị trên UI phải giữ nguyên văn theo bảng này.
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
  'E-SportHub-012': 'Số điện thoại đã được đăng ký hoặc thông tin đăng nhập không đúng.',
  'E-SportHub-013': 'Đã vào thời gian nhận sân, không thể hủy trực tuyến.',
  'E-SportHub-014': 'Đơn giá phải là số nguyên dương và là bội số của 1.000 VNĐ.',
  'E-SportHub-015': 'Số điện thoại hoặc email đã được đăng ký.',
  'E-SportHub-016': 'Tài khoản tạm khóa do đăng nhập sai nhiều lần, vui lòng thử lại sau 5 phút.',
  'E-SportHub-017': 'Phiên đăng nhập đã hết hạn, vui lòng đăng nhập lại.',
  'E-SportHub-018': 'Dữ liệu nhập chưa hợp lệ, vui lòng kiểm tra các trường được đánh dấu.',
} as const;

export type SrsErrorCode = keyof typeof SRS_ERRORS;

export function isValidPriceMultiple(value: number): boolean {
  return Number.isInteger(value) && value > 0 && value % 1000 === 0;
}
