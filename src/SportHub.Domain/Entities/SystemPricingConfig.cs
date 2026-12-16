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
}