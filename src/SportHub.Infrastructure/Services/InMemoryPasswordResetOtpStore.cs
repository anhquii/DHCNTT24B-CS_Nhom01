using System.Collections.Concurrent;
using System.Security.Cryptography;
using SportHub.Application.Abstractions;

namespace SportHub.Infrastructure.Services;

/// <summary>Lưu trữ OTP 6 chữ số trong bộ nhớ; hết hạn sau TTL, tối đa 5 lần thử sai.</summary>
public sealed class InMemoryPasswordResetOtpStore : IPasswordResetOtpStore
{
    private sealed record Entry(string Otp, DateTimeOffset ExpiresAt, int FailedAttempts);

    private readonly ConcurrentDictionary<string, Entry> _entries = new(StringComparer.OrdinalIgnoreCase);

    public string IssueOtp(string normalizedEmail, DateTimeOffset now, TimeSpan ttl)
    {
        var otp = RandomNumberGenerator.GetInt32(0, 1_000_000).ToString("D6");
        _entries[normalizedEmail] = new Entry(otp, now.Add(ttl), 0);
        return otp;
    }

    public bool VerifyAndConsume(string normalizedEmail, string otp, DateTimeOffset now)
    {
        if (!_entries.TryGetValue(normalizedEmail, out var entry))
            return false;

        if (now > entry.ExpiresAt)
        {
            _entries.TryRemove(normalizedEmail, out _);
            return false;
        }

        if (string.Equals(entry.Otp, otp.Trim(), StringComparison.Ordinal))
        {
            _entries.TryRemove(normalizedEmail, out _);
            return true;
        }

        var nextAttempts = entry.FailedAttempts + 1;
        if (nextAttempts >= 5)
            _entries.TryRemove(normalizedEmail, out _);
        else
            _entries[normalizedEmail] = entry with { FailedAttempts = nextAttempts };

        return false;
    }
}
