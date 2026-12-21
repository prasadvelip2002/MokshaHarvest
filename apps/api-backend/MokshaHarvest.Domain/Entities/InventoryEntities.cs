using System.ComponentModel.DataAnnotations;
using MokshaHarvest.Domain.Common;
using MokshaHarvest.Domain.Enums;

namespace MokshaHarvest.Domain.Entities;

public class Inventory : BaseEntity
{
    public Guid ProductVariantId { get; set; }
    public ProductVariant ProductVariant { get; set; } = null!;

    public int AvailableStock { get; set; }
    public int ReservedStock { get; set; }
    public int DamagedStock { get; set; }

    [Timestamp]
    public byte[]? RowVersion { get; set; }

    public ICollection<InventoryBatch> Batches { get; set; } = new List<InventoryBatch>();
    public ICollection<InventoryTransaction> Transactions { get; set; } = new List<InventoryTransaction>();
}

public class InventoryBatch : BaseEntity
{
    public Guid InventoryId { get; set; }
    public Inventory Inventory { get; set; } = null!;

    public string BatchNumber { get; set; } = string.Empty;
    public DateOnly? ManufacturingDate { get; set; }
    public DateOnly? ExpiryDate { get; set; }
    public int QuantityReceived { get; set; }
    public int QuantityRemaining { get; set; }
    public string? Notes { get; set; }
}

public class InventoryTransaction : BaseEntity
{
    public Guid InventoryId { get; set; }
    public Inventory Inventory { get; set; } = null!;

    public Guid? BatchId { get; set; }
    public InventoryBatch? Batch { get; set; }

    public InventoryTransactionType TransactionType { get; set; }
    public int QuantityDelta { get; set; }
    public int AvailableAfter { get; set; }
    public int ReservedAfter { get; set; }
    public string? ReferenceType { get; set; }
    public string? ReferenceId { get; set; }
    public string? Notes { get; set; }
    public Guid? PerformedByUserId { get; set; }
}
