import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  transaction: vi.fn(),
  findForInventoryAllocation: vi.fn(),
  calculateAllocatedQuantity: vi.fn(),
  addInventoryAllocation: vi.fn(),
}));

vi.mock("../../../../../src/lib/prisma.js", () => ({
  prisma: { $transaction: mocks.transaction },
}));

vi.mock("../../../../../src/modules/project/parcel-aids/parcel-aid.repository.js", () => ({
  findForInventoryAllocation: mocks.findForInventoryAllocation,
  calculateAllocatedQuantity: mocks.calculateAllocatedQuantity,
  addInventoryAllocation: mocks.addInventoryAllocation,
}));

import type { Prisma } from "../../../../../src/generated/prisma/client.js";
import { AppError } from "../../../../../src/common/utils/AppError.js";
import {
  InventoryTransactionType,
  ProjectParcelStatus,
  ProjectStatus,
} from "../../../../../src/generated/prisma/enums.js";
import * as transactionRepository from "../../../../../src/modules/inventory/transactions/transaction.repository.js";

const tx = {
  $queryRaw: vi.fn().mockResolvedValue([]),
  inventoryItem: {
    findUnique: vi.fn(),
  },
  inventoryParcel: {
    findUnique: vi.fn(),
    upsert: vi.fn(),
    update: vi.fn(),
  },
  inventoryTransaction: {
    create: vi.fn(),
  },
  project: {
    findUnique: vi.fn(),
    update: vi.fn(),
  },
} as unknown as Prisma.TransactionClient;

const transactionData = {
  transactionType: InventoryTransactionType.TRANSFER,
  sourceInventoryId: 1n,
  destinationInventoryId: 2n,
  createdById: 3n,
  items: [{ itemId: 4n, quantity: 5 }],
  parcels: [],
};

const configureAllocation = () => {
  mocks.findForInventoryAllocation.mockResolvedValue({
    id: 8n,
    status: ProjectParcelStatus.PENDING,
  });
  mocks.calculateAllocatedQuantity.mockResolvedValue(0);
  vi.mocked(tx.project.findUnique).mockResolvedValue({
    id: 7n,
    status: ProjectStatus.ACTIVE,
  } as never);
  vi.mocked(tx.inventoryParcel.findUnique).mockResolvedValue({ quantity: 10 } as never);
  vi.mocked(tx.inventoryTransaction.create).mockResolvedValue({ id: 12n } as never);
  vi.mocked(tx.inventoryParcel.update).mockResolvedValue({ quantity: 5 } as never);
  vi.mocked(tx.inventoryParcel.upsert).mockResolvedValue({ quantity: 5 } as never);
};

describe("inventory transaction repository", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    mocks.transaction.mockImplementation((callback) => callback(tx));
    vi.mocked(tx.$queryRaw).mockResolvedValue([]);
  });

  it("rejects a transfer when source item stock is insufficient", async () => {
    vi.mocked(tx.inventoryItem.findUnique).mockResolvedValue({ quantity: 2 } as never);

    await expect(transactionRepository.execute(transactionData)).rejects.toMatchObject({
      name: "AppError",
      message: "Insufficient stock for item ID 4",
      statusCode: 400,
    } satisfies Partial<AppError>);
    expect(tx.inventoryTransaction.create).not.toHaveBeenCalled();
  });

  it("rejects a project allocation when unallocated parcel stock is insufficient", async () => {
    mocks.findForInventoryAllocation.mockResolvedValue({
      id: 8n,
      status: ProjectParcelStatus.PENDING,
    });
    mocks.calculateAllocatedQuantity.mockResolvedValue(0);
    vi.mocked(tx.project.findUnique).mockResolvedValue({
      id: 7n,
      status: ProjectStatus.ACTIVE,
    } as never);
    vi.mocked(tx.inventoryParcel.findUnique).mockResolvedValue({ quantity: 3 } as never);

    await expect(transactionRepository.execute({
      transactionType: InventoryTransactionType.PROJECT_ALLOCATION,
      sourceInventoryId: 1n,
      destinationInventoryId: 2n,
      projectId: 7n,
      createdById: 3n,
      items: [],
      parcels: [{ parcelTemplateId: 9n, quantity: 5 }],
    })).rejects.toMatchObject({
      name: "AppError",
      message: "Insufficient unallocated stock for parcel ID 9",
      statusCode: 400,
    } satisfies Partial<AppError>);
    expect(tx.inventoryTransaction.create).not.toHaveBeenCalled();
  });

  it("moves source stock to the destination and creates the project allocation", async () => {
    configureAllocation();

    await transactionRepository.execute({
      transactionType: InventoryTransactionType.PROJECT_ALLOCATION,
      sourceInventoryId: 1n,
      destinationInventoryId: 2n,
      projectId: 7n,
      createdById: 3n,
      items: [],
      parcels: [{ parcelTemplateId: 9n, quantity: 5 }],
    });

    expect(tx.inventoryParcel.update).toHaveBeenCalledWith(expect.objectContaining({
      where: {
        inventoryId_parcelTemplateId: { inventoryId: 1n, parcelTemplateId: 9n },
      },
      data: { quantity: { decrement: 5 } },
    }));
    expect(tx.inventoryParcel.upsert).toHaveBeenCalledWith(expect.objectContaining({
      where: {
        inventoryId_parcelTemplateId: { inventoryId: 2n, parcelTemplateId: 9n },
      },
      update: { quantity: { increment: 5 } },
    }));
    expect(mocks.addInventoryAllocation).toHaveBeenCalledWith(8n, 2n, 5, tx);
  });

  it("leaves physical stock unchanged when allocation has no destination inventory", async () => {
    configureAllocation();

    await transactionRepository.execute({
      transactionType: InventoryTransactionType.PROJECT_ALLOCATION,
      sourceInventoryId: 1n,
      projectId: 7n,
      createdById: 3n,
      items: [],
      parcels: [{ parcelTemplateId: 9n, quantity: 5 }],
    });

    expect(tx.inventoryParcel.update).not.toHaveBeenCalled();
    expect(tx.inventoryParcel.upsert).not.toHaveBeenCalled();
    expect(mocks.addInventoryAllocation).toHaveBeenCalledWith(8n, 1n, 5, tx);
  });

  it("adds adjustment parcels to the destination inventory without a source", async () => {
    vi.mocked(tx.inventoryTransaction.create).mockResolvedValue({ id: 12n } as never);
    vi.mocked(tx.inventoryParcel.upsert).mockResolvedValue({ quantity: 4 } as never);

    await transactionRepository.execute({
      transactionType: InventoryTransactionType.ADJUSTMENT,
      destinationInventoryId: 2n,
      createdById: 3n,
      items: [],
      parcels: [{ parcelTemplateId: 9n, quantity: 4 }],
    });

    expect(tx.inventoryParcel.upsert).toHaveBeenCalledWith(expect.objectContaining({
      where: {
        inventoryId_parcelTemplateId: { inventoryId: 2n, parcelTemplateId: 9n },
      },
      update: { quantity: { increment: 4 } },
      create: { inventoryId: 2n, parcelTemplateId: 9n, quantity: 4 },
    }));
  });
});
