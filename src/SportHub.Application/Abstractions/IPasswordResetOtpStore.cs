namespace SportHub.Application.Abstractions;

/// <summary>Lưu trữ mã OTP đặt lại mật khẩu tạm thời (có thời hạn và giới hạn số lần nhập sai).</summary>
public interface IPasswordResetOtpStore
{
    string IssueOtp(string normalizedEmail, DateTimeOffset now, TimeSpan ttl);
    bool VerifyAndConsume(string normalizedEmail, string otp, DateTimeOffset now);
}
