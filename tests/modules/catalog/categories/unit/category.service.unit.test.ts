import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  transaction: vi.fn(),
  findById: vi.fn(),
  update: vi.fn(),
  countItemsInCategory: vi.fn(),
  countParcelTemplatesInCategory: vi.fn(),
  softDelete: vi.fn(),
  recordAudit: vi.fn(),
}));

vi.mock("../../../../../src/lib/prisma.js", () => ({
  prisma: { $transaction: mocks.transaction },
}));
vi.mock("../../../../../src/modules/catalog/categories/category.repository.js", () => ({
  findById: mocks.findById,
  update: mocks.update,
  countItemsInCategory: mocks.countItemsInCategory,
  countParcelTemplatesInCategory: mocks.countParcelTemplatesInCategory,
  softDelete: mocks.softDelete,
  findMany: vi.fn(),
  count: vi.fn(),
}));
vi.mock("../../../../../src/common/utils/audit.js", () => ({
  recordAudit: mocks.recordAudit,
}));

import { PrincipalType } from "../../../../../src/common/types/auth-user.js";
import { AppError } from "../../../../../src/common/utils/AppError.js";
import { AuditAction, AuditEntityType, CategoryType, UserRole } from "../../../../../src/generated/prisma/enums.js";
import * as categoryService from "../../../../../src/modules/catalog/categories/category.service.js";

const actor = {
  sub: "10",
  principalType: PrincipalType.USER,
  sessionVersion: 0,
  role: UserRole.ADMIN,
};
const tx = {};

describe("category service", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    mocks.transaction.mockImplementation(async (callback) => callback(tx));
  });

  it("returns 404 when a category does not exist", async () => {
    mocks.findById.mockResolvedValue(null);

    await expect(categoryService.getById("5")).rejects.toMatchObject({
      name: "AppError",
      message: "Category not found",
      statusCode: 404,
    } satisfies Partial<AppError>);
  });

  it("blocks deletion when items or parcel templates exist", async () => {
    mocks.findById.mockResolvedValue({ id: 3n, name: CategoryType.FOOD, deletedAt: null });
    mocks.countItemsInCategory.mockResolvedValue(1);
    mocks.countParcelTemplatesInCategory.mockResolvedValue(0);

    await expect(categoryService.softDelete("3", actor)).rejects.toMatchObject({
      name: "AppError",
      message: "Cannot delete a category with associated items or parcel templates",
      statusCode: 409,
    } satisfies Partial<AppError>);

    expect(mocks.countItemsInCategory).toHaveBeenCalledWith(3n, tx);
    expect(mocks.countParcelTemplatesInCategory).toHaveBeenCalledWith(3n, tx);
    expect(mocks.softDelete).not.toHaveBeenCalled();
    expect(mocks.recordAudit).not.toHaveBeenCalled();
  });

  it("soft-deletes an empty category and audits the deletion", async () => {
    const category = { id: 3n, name: CategoryType.FOOD, deletedAt: null };
    const deletedAt = new Date("2026-01-01T00:00:00.000Z");
    mocks.findById.mockResolvedValue(category);
    mocks.countItemsInCategory.mockResolvedValue(0);
    mocks.countParcelTemplatesInCategory.mockResolvedValue(0);
    mocks.softDelete.mockResolvedValue({ ...category, deletedAt });

    await categoryService.softDelete("3", actor);

    expect(mocks.softDelete).toHaveBeenCalledWith(3n, tx);
    expect(mocks.recordAudit).toHaveBeenCalledWith({
      userId: 10n,
      principalType: PrincipalType.USER,
      action: AuditAction.DELETE,
      entityType: AuditEntityType.CATEGORY,
      entityId: 3n,
      oldValues: { deletedAt: null },
      newValues: { deletedAt: deletedAt.toISOString() },
    }, tx);
  });

  it("blocks deletion when parcel templates exist", async () => {
    mocks.findById.mockResolvedValue({ id: 3n, name: CategoryType.FOOD, deletedAt: null });
    mocks.countItemsInCategory.mockResolvedValue(0);
    mocks.countParcelTemplatesInCategory.mockResolvedValue(1);

    await expect(categoryService.softDelete("3", actor)).rejects.toMatchObject({
      message: "Cannot delete a category with associated items or parcel templates",
      statusCode: 409,
    } satisfies Partial<AppError>);
    expect(mocks.softDelete).not.toHaveBeenCalled();
  });
});
