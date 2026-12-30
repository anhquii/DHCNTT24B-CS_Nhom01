using SportHub.Domain.Common;
using SportHub.Domain.Errors;

namespace SportHub.Domain.Entities;

/// <summary>Cấu hình giờ và giá duy nhất của cơ sở (FR-009, file 01 mục 4). Chỉ có 01 dòng.</summary>
public class SystemPricingConfig
{
    public int Id { get; private set; }
    public int OpenHour { get; private set; }
    public int CloseHour { get; private set; }
    public int PeakStartHour { get; private set; }
    public int PeakEndHour { get; private set; }
    public int NormalPriceFree { get; private set; }
    public int PeakPriceFree { get; private set; }
    public int NormalPricePro { get; private set; }
    public int PeakPricePro { get; private set; }
    public int ProPlanPrice { get; private set; }
    public int ProDurationDays { get; private set; }
    public DateTimeOffset UpdatedAt { get; private set; }

    /// <summary>Đang bảo trì thì khách không đặt sân, không thanh toán được (BR-016).</summary>
    public bool IsUnderMaintenance { get; private set; }

    private SystemPricingConfig() { }

    public SystemPricingConfig(
        int id, int openHour, int closeHour, int peakStartHour, int peakEndHour,
        int normalPriceFree, int peakPriceFree, int normalPricePro, int peakPricePro,
        int proPlanPrice, int proDurationDays, DateTimeOffset updatedAt)
    {
        Id = id;
        OpenHour = openHour;
        CloseHour = closeHour;
        PeakStartHour = peakStartHour;
        PeakEndHour = peakEndHour;
        NormalPriceFree = normalPriceFree;
        PeakPriceFree = peakPriceFree;
        NormalPricePro = normalPricePro;
        PeakPricePro = peakPricePro;
        ProPlanPrice = proPlanPrice;
        ProDurationDays = proDurationDays;
        UpdatedAt = updatedAt;
    }

    public void Update(
        int openHour, int closeHour, int peakStartHour, int peakEndHour,
        int normalPriceFree, int peakPriceFree, int normalPricePro, int peakPricePro,
        int proPlanPrice, int proDurationDays, DateTimeOffset updatedAt)
    {
        OpenHour = openHour;
        CloseHour = closeHour;
        PeakStartHour = peakStartHour;
        PeakEndHour = peakEndHour;
        NormalPriceFree = normalPriceFree;
        PeakPriceFree = peakPriceFree;
        NormalPricePro = normalPricePro;
        PeakPricePro = peakPricePro;
        ProPlanPrice = proPlanPrice;
        ProDurationDays = proDurationDays;
        UpdatedAt = updatedAt;
    }

    /// <summary>Bật bảo trì; chỉ được ngoài giờ hoạt động để không cắt ngang khách (BR-016).</summary>
    public void StartMaintenance(DateTimeOffset now)
    {
        var hour = VietnamTime.HourOf(now);
        if (hour >= OpenHour && hour < CloseHour)
            throw new DomainException(ErrorCodes.MaintenanceRequired);
        IsUnderMaintenance = true;
    }

    public void EndMaintenance() => IsUnderMaintenance = false;

    /// <summary>Gọi trước khi khách đặt sân, thanh toán hoặc mua Gói Pro.</summary>
    public void EnsureOpenForCustomers()
    {
        if (IsUnderMaintenance) throw new DomainException(ErrorCodes.UnderMaintenance);
    }

    /// <summary>Gọi trước khi Chủ sân sửa giá, giờ mở cửa hoặc thông tin sân.</summary>
    public void EnsureUnderMaintenance()
    {
        if (!IsUnderMaintenance) throw new DomainException(ErrorCodes.MaintenanceRequired);
    }

    /// <summary>QR báo giá trước lần sửa cấu hình gần nhất thì hết hiệu lực.</summary>
    public void EnsureUnchangedSince(DateTimeOffset quotedAt)
    {
        if (quotedAt < UpdatedAt) throw new DomainException(ErrorCodes.QrOutdated);
    }
}