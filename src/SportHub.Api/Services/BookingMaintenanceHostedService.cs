using SportHub.Application.Features.Uc16AutoCancelNoShow;
using SportHub.Application.Features.Uc17AutoComplete;

namespace SportHub.Api.Services;

/// <summary>
/// Bộ định thời nền chạy chu kỳ 10 giây (NFR-007): tạo scope mới rồi gọi UC-16 và UC-17, không chứa logic nghiệp vụ.
/// </summary>
public sealed class BookingMaintenanceHostedService : BackgroundService
{
    private static readonly TimeSpan Interval = TimeSpan.FromSeconds(10);

    private readonly IServiceScopeFactory _scopeFactory;
    private readonly ILogger<BookingMaintenanceHostedService> _logger;

    public BookingMaintenanceHostedService(IServiceScopeFactory scopeFactory,
        ILogger<BookingMaintenanceHostedService> logger)
    {
        _scopeFactory = scopeFactory;
        _logger = logger;
    }

    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        using var timer = new PeriodicTimer(Interval);
        while (await timer.WaitForNextTickAsync(stoppingToken))
        {
            try
            {
                using var scope = _scopeFactory.CreateScope();
                await scope.ServiceProvider.GetRequiredService<AutoCancelNoShowUseCase>().RunAsync(stoppingToken);
                await scope.ServiceProvider.GetRequiredService<AutoCompleteUseCase>().RunAsync(stoppingToken);
            }
            catch (OperationCanceledException) when (stoppingToken.IsCancellationRequested)
            {
                break;
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Lỗi trong chu kỳ quét tự hủy quá hạn và tự đóng ca.");
            }
        }
    }
}
