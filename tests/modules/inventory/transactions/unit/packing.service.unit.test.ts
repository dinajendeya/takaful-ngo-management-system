import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  transaction: vi.fn(),
  recordAudit: vi.fn(),
}));

vi.mock("../../../../../src/lib/prisma.js", () => ({
  prisma: { $transaction: mocks.transaction },
}));

vi.mock("../../../../../src/common/utils/audit.js", () => ({
  recordAudit: mocks.recordAudit,
}));

import { Prisma } from "../../../../../src/generated/prisma/client.js";
import { InventoryTransactionType, PrincipalType } from "../../../../../src/generated/prisma/enums.js";
import * as transactionService from "../../../../../src/modules/inventory/transactions/transaction.service.js";

const tx = {
  $queryRaw: vi.fn().mockResolvedValue([]),
  parcelTemplate: { findUnique: vi.fn() },
  inventory: { findUnique: vi.fn() },
  inventoryItem: {
    findUnique: vi.fn(),
    update: vi.fn(),
  },
  inventoryParcel: {
    findUnique: vi.fn(),
    upsert: vi.fn(),
  },
  inventoryTransaction: { create: vi.fn() },
};

const requestUser = {
  sub: "7",
  principalType: PrincipalType.USER,
  sessionVersion: 0,
};

const packingRequest = {
  inventoryId: "11",
  parcelTemplateId: "13",
  quantityToPack: 10,
};

const configurePacking = (stockQuantity: number) => {
  tx.parcelTemplate.findUnique.mockResolvedValue({
    id: 13n,
    parcelItems: [{
      itemId: 17n,
      quantity: new Prisma.Decimal(2),
      item: { name: "Rice" },
    }],
  });
  tx.inventory.findUnique.mockResolvedValue({
    id: 11n,
    name: "Test warehouse",
    isActive: true,
  });
  tx.inventoryItem.findUnique
    .mockResolvedValueOnce({ quantity: new Prisma.Decimal(stockQuantity) })
    .mockResolvedValueOnce({ quantity: new Prisma.Decimal(stockQuantity - 20) });
  tx.inventoryParcel.findUnique.mockResolvedValue(null);
  tx.inventoryParcel.upsert.mockResolvedValue({ quantity: 10 });
  tx.inventoryTransaction.create.mockResolvedValue({ id: 19n });
};

describe("createPacking", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    mocks.transaction.mockImplementation((callback) => callback(tx));
    tx.$queryRaw.mockResolvedValue([]);
  });

  it("rejects insufficient loose stock before changing inventory", async () => {
    configurePacking(50);

    await expect(transactionService.createPacking(
      { ...packingRequest, quantityToPack: 30 },
      requestUser,
    )).rejects.toMatchObject({
      name: "AppError",
      message: "Insufficient loose stock for item Rice",
      statusCode: 400,
    });

    expect(tx.inventoryItem.update).not.toHaveBeenCalled();
    expect(tx.inventoryParcel.upsert).not.toHaveBeenCalled();
    expect(tx.inventoryTransaction.create).not.toHaveBeenCalled();
  });

  it("decrements recipe stock, adds packed parcels, and records a packing transaction", async () => {
    configurePacking(100);

    await transactionService.createPacking(packingRequest, requestUser);

    const itemUpdate = tx.inventoryItem.update.mock.calls[0]?.[0];
    expect(itemUpdate?.data.quantity.decrement.toString()).toBe("20");
    expect(tx.inventoryParcel.upsert).toHaveBeenCalledWith(expect.objectContaining({
      where: {
        inventoryId_parcelTemplateId: { inventoryId: 11n, parcelTemplateId: 13n },
      },
      update: { quantity: { increment: 10 } },
      create: { inventoryId: 11n, parcelTemplateId: 13n, quantity: 10 },
    }));
    expect(tx.inventoryTransaction.create).toHaveBeenCalledWith(expect.objectContaining({
      data: expect.objectContaining({
        transactionType: InventoryTransactionType.PACKING,
      }),
    }));
  });
});
