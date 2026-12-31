import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  transaction: vi.fn(),
  findCategoryById: vi.fn(),
  findByNameAndCategory: vi.fn(),
  findById: vi.fn(),
  create: vi.fn(),
  update: vi.fn(),
  restore: vi.fn(),
  recordAudit: vi.fn(),
}));

vi.mock("../../../../../src/lib/prisma.js", () => ({
  prisma: { $transaction: mocks.transaction },
}));
vi.mock("../../../../../src/modules/catalog/items/item.repository.js", () => ({
  findByNameAndCategory: mocks.findByNameAndCategory,
  findById: mocks.findById,
  create: mocks.create,
  update: mocks.update,
  restore: mocks.restore,
  findMany: vi.fn(),
  count: vi.fn(),
}));
vi.mock("../../../../../src/modules/catalog/categories/category.repository.js", () => ({
  findById: mocks.findCategoryById,
}));
vi.mock("../../../../../src/common/utils/audit.js", () => ({
  recordAudit: mocks.recordAudit,
}));

import { PrincipalType } from "../../../../../src/common/types/auth-user.js";
import { AppError } from "../../../../../src/common/utils/AppError.js";
import { AuditAction, AuditEntityType, Unit, UserRole } from "../../../../../src/generated/prisma/enums.js";
import * as itemService from "../../../../../src/modules/catalog/items/item.service.js";

const actor = {
  sub: "10",
  principalType: PrincipalType.USER,
  sessionVersion: 0,
  role: UserRole.ADMIN,
};
const tx = {};
const itemInput = {
  categoryId: "2",
  name: "Rice",
  unit: Unit.KILOGRAM,
};

describe("item service", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    mocks.transaction.mockImplementation(async (callback) => callback(tx));
  });

  it("returns 404 when creating an item for a missing category", async () => {
    mocks.findCategoryById.mockResolvedValue(null);

    await expect(itemService.create(itemInput, actor)).rejects.toMatchObject({
      name: "AppError",
      message: "Category not found",
      statusCode: 404,
    } satisfies Partial<AppError>);

    expect(mocks.transaction).not.toHaveBeenCalled();
  });

  it("rejects duplicate item names within the same category", async () => {
    mocks.findCategoryById.mockResolvedValue({ id: 2n });
    mocks.findByNameAndCategory.mockResolvedValue({ id: 8n });

    await expect(itemService.create(itemInput, actor)).rejects.toMatchObject({
      name: "AppError",
      message: "An item with this name already exists in this category",
      statusCode: 409,
    } satisfies Partial<AppError>);
    expect(mocks.transaction).not.toHaveBeenCalled();
  });

  it("allows an update when the matching name belongs to the same item", async () => {
    const existing = { id: 5n, categoryId: 2n, name: "Rice", deletedAt: null };
    const updated = { ...existing };
    mocks.findById.mockResolvedValue(existing);
    mocks.findByNameAndCategory.mockResolvedValue({ id: existing.id });
    mocks.update.mockResolvedValue(updated);

    await expect(itemService.update("5", { name: "Rice" }, actor)).resolves.toBe(updated);

    expect(mocks.update).toHaveBeenCalledWith(5n, { name: "Rice" }, tx);
    expect(mocks.recordAudit).toHaveBeenCalledWith(expect.objectContaining({
      action: AuditAction.UPDATE,
      entityType: AuditEntityType.ITEM,
      oldValues: existing,
      newValues: updated,
    }), tx);
  });

  it("rejects an update when a different item has the requested name", async () => {
    mocks.findById.mockResolvedValue({ id: 5n, categoryId: 2n, name: "Rice" });
    mocks.findByNameAndCategory.mockResolvedValue({ id: 6n });

    await expect(itemService.update("5", { name: "Rice" }, actor)).rejects.toMatchObject({
      name: "AppError",
      message: "An item with this name already exists in this category",
      statusCode: 409,
    } satisfies Partial<AppError>);
    expect(mocks.transaction).not.toHaveBeenCalled();
  });

  it("blocks restoring an item when another active item has the same name", async () => {
    const deletedItem = {
      id: 5n,
      categoryId: 2n,
      name: "Rice",
      deletedAt: new Date("2026-01-01T00:00:00.000Z"),
    };
    mocks.findById.mockResolvedValue(deletedItem);
    mocks.findByNameAndCategory.mockResolvedValue({
      id: 6n,
      categoryId: 2n,
      name: "Rice",
      deletedAt: null,
    });

    await expect(itemService.restore("5", actor)).rejects.toMatchObject({
      name: "AppError",
      message: "An active item with this name already exists in this category",
      statusCode: 409,
    } satisfies Partial<AppError>);

    expect(mocks.findByNameAndCategory).toHaveBeenCalledWith(2n, "Rice", tx);
    expect(mocks.restore).not.toHaveBeenCalled();
    expect(mocks.recordAudit).not.toHaveBeenCalled();
  });

  it("restores a deleted item and audits the deletedAt transition", async () => {
    const deletedAt = new Date("2026-01-01T00:00:00.000Z");
    const existing = { id: 5n, categoryId: 2n, name: "Rice", deletedAt };
    const restored = { ...existing, deletedAt: null };
    mocks.findById.mockResolvedValue(existing);
    mocks.findByNameAndCategory.mockResolvedValue(null);
    mocks.restore.mockResolvedValue(restored);

    await expect(itemService.restore("5", actor)).resolves.toBe(restored);

    expect(mocks.restore).toHaveBeenCalledWith(5n, tx);
    expect(mocks.recordAudit).toHaveBeenCalledWith({
      userId: 10n,
      principalType: PrincipalType.USER,
      action: AuditAction.UPDATE,
      entityType: AuditEntityType.ITEM,
      entityId: 5n,
      oldValues: { deletedAt: deletedAt.toISOString() },
      newValues: { deletedAt: null },
    }, tx);
  });
});
