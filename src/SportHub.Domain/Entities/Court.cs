namespace SportHub.Domain.Entities;

/// <summary>Một trong 06 sân cầu lông (FR-009).</summary>
public class Court
{
    public int Id { get; private set; }

    /// <summary>Số sân 1–6, cũng là chữ số đầu của mã nhận sân đơn 01 sân (BR-008).</summary>
    public int CourtNumber { get; private set; }

    public string Name { get; private set; } = string.Empty;
    public string? Description { get; private set; }

    private Court() { }

    public Court(int id, int courtNumber, string name, string? description = null)
    {
        Id = id;
        CourtNumber = courtNumber;
        Name = name;
        Description = description;
    }

    public void Update(string name, string? description)
    {
        Name = name;
        Description = description;
    }
}