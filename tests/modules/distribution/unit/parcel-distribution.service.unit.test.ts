import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  withTransaction: vi.fn(),
  findProjectForDistribution: vi.fn(),
  lockDistributionRows: vi.fn(),
  findParcel: vi.fn(),
  findParcelsForDistribution: vi.fn(),
  findExistingReceipt: vi.fn(),
  createDistribution: vi.fn(),
  createInventoryDistributionTransaction: vi.fn(),
  decrementInventoryStock: vi.fn(),
  decrementAllocation: vi.fn(),
  recalculateParcelStatus: vi.fn(),
  findStatuses: vi.fn(),
  evaluateProjectStatus: vi.fn(),
  setProjectStatus: vi.fn(),
  findProjectParcels: vi.fn(),
  findInventoryStocks: vi.fn(),
  recordDistributionAudit: vi.fn(),
  getFamilyForDistribution: vi.fn(),
}));

vi.mock("../../../../src/modules/distribution/distributions/distribution.repository.js", () => ({
  recordDistributionAudit: mocks.recordDistributionAudit,
  findById: vi.fn(),
}));
vi.mock("../../../../src/modules/distribution/parcel-distributions/parcel-distribution.repository.js", () => ({
  withTransaction: mocks.withTransaction,
  findProjectForDistribution: mocks.findProjectForDistribution,
  lockDistributionRows: mocks.lockDistributionRows,
  findParcel: mocks.findParcel,
  findParcelsForDistribution: mocks.findParcelsForDistribution,
  findExistingReceipt: mocks.findExistingReceipt,
  createDistribution: mocks.createDistribution,
  createInventoryDistributionTransaction: mocks.createInventoryDistributionTransaction,
  decrementInventoryStock: mocks.decrementInventoryStock,
  decrementAllocation: mocks.decrementAllocation,
  recalculateParcelStatus: mocks.recalculateParcelStatus,
  findStatuses: mocks.findStatuses,
  evaluateProjectStatus: mocks.evaluateProjectStatus,
  setProjectStatus: mocks.setProjectStatus,
  findProjectParcels: mocks.findProjectParcels,
  findInventoryStocks: mocks.findInventoryStocks,
}));
vi.mock("../../../../src/modules/family/families/family.service.js", () => ({
  getFamilyForDistribution: mocks.getFamilyForDistribution,
}));

import { AppError } from "../../../../src/common/utils/AppError.js";
import { PrincipalType } from "../../../../src/common/types/auth-user.js";
import { ProjectParcelStatus, ProjectStatus, UserRole } from "../../../../src/generated/prisma/enums.js";
import * as parcelDistributionService from "../../../../src/modules/distribution/parcel-distributions/parcel-distribution.service.js";

const actor = {
  sub: "10",
  principalType: PrincipalType.USER,
  sessionVersion: 0,
  role: UserRole.DISTRIBUTOR,
  branchId: "4",
};
const family = { id: 2n, branchId: 4n };
const project = { id: 1n, status: ProjectStatus.ACTIVE };
const input = { projectId: "1", familyId: "2", parcelTemplateIds: ["3"] };

const parcelAid = (allocation: unknown) => ({
  id: 5n,
  parcelTemplateId: 3n,
  status: ProjectParcelStatus.ACTIVE,
  allocations: allocation ? [allocation] : [],
});

const expectAppError = async (
  promise: Promise<unknown>,
  message: string,
  statusCode: number,
) => {
  const error = await promise.then(
    () => {
      throw new Error("Expected the operation to reject");
    },
    (reason: unknown) => reason,
  );
  expect(error).toBeInstanceOf(AppError);
  expect(error).toMatchObject({ message, statusCode });
};

describe("parcel distribution service", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    mocks.withTransaction.mockImplementation(async (work) => work({} as never));
    mocks.getFamilyForDistribution.mockResolvedValue(family);
    mocks.findProjectForDistribution.mockResolvedValue(project);
    mocks.findParcel.mockResolvedValue(null);
    mocks.findParcelsForDistribution.mockResolvedValue([parcelAid(null)]);
  });

  it("fails when the project parcel has no allocation", async () => {
    await expectAppError(
      parcelDistributionService.create(input, actor),
      "Insufficient stock for selected parcel",
      400,
    );
  });

  it("fails when the allocation has no available quantity", async () => {
    mocks.findParcelsForDistribution.mockResolvedValue([
      parcelAid({
        id: 6n,
        inventoryId: 7n,
        availableQuantity: 0,
        inventory: { inventoryParcels: [{ parcelTemplateId: 3n, quantity: 5 }] },
      }),
    ]);

    await expectAppError(
      parcelDistributionService.create(input, actor),
      "Insufficient stock for selected parcel",
      400,
    );
  });

  it("fails when the inventory parcel has no stock", async () => {
    mocks.findParcelsForDistribution.mockResolvedValue([
      parcelAid({
        id: 6n,
        inventoryId: 7n,
        availableQuantity: 5,
        inventory: { inventoryParcels: [{ parcelTemplateId: 3n, quantity: 0 }] },
      }),
    ]);

    await expectAppError(
      parcelDistributionService.create(input, actor),
      "Insufficient stock for selected parcel",
      400,
    );
  });

  it("fails when the project is not active", async () => {
    mocks.findProjectForDistribution.mockResolvedValue({
      ...project,
      status: ProjectStatus.COMPLETED,
    });

    await expectAppError(
      parcelDistributionService.create(input, actor),
      "Only active projects can distribute parcels",
      400,
    );
  });
});
