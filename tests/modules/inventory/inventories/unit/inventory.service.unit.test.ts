import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  findBranch: vi.fn(),
  findByNameAndBranch: vi.fn(),
  findInventory: vi.fn(),
  recordAudit: vi.fn(),
  transaction: vi.fn(),
}));

vi.mock("../../../../../src/lib/prisma.js", () => ({
  prisma: { $transaction: mocks.transaction },
}));

vi.mock("../../../../../src/modules/branches/branch.repository.js", () => ({
  findById: mocks.findBranch,
}));

vi.mock("../../../../../src/modules/inventory/inventories/inventory.repository.js", () => ({
  findByNameAndBranch: mocks.findByNameAndBranch,
  findById: mocks.findInventory,
  create: vi.fn(),
}));

vi.mock("../../../../../src/common/utils/audit.js", () => ({
  recordAudit: mocks.recordAudit,
}));

import { PrincipalType } from "../../../../../src/common/types/auth-user.js";
import { AppError } from "../../../../../src/common/utils/AppError.js";
import { UserRole } from "../../../../../src/generated/prisma/enums.js";
import * as inventoryService from "../../../../../src/modules/inventory/inventories/inventory.service.js";

const actor = {
  sub: "10",
  principalType: PrincipalType.USER,
  sessionVersion: 0,
  role: UserRole.ADMIN,
  branchId: null,
};

describe("inventory service", () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  it("rejects a duplicate inventory name in the same branch", async () => {
    mocks.findBranch.mockResolvedValue({ id: 2n });
    mocks.findByNameAndBranch.mockResolvedValue({ id: 5n });

    await expect(inventoryService.create({
      name: "Central Store",
      branchId: "2",
    }, actor)).rejects.toMatchObject({
      name: "AppError",
      message: "An inventory with this name already exists in this branch",
      statusCode: 409,
    } satisfies Partial<AppError>);
  });

  it("returns not found when fetching a missing inventory", async () => {
    mocks.findInventory.mockResolvedValue(null);

    await expect(inventoryService.getById("99", actor)).rejects.toMatchObject({
      name: "AppError",
      message: "Inventory not found",
      statusCode: 404,
    } satisfies Partial<AppError>);
  });
});
