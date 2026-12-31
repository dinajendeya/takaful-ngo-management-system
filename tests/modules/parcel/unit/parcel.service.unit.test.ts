import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  transaction: vi.fn(),
  findByName: vi.fn(),
  findById: vi.fn(),
  create: vi.fn(),
  update: vi.fn(),
  archive: vi.fn(),
  findItemById: vi.fn(),
  findCategoryById: vi.fn(),
  recordAudit: vi.fn(),
}));

vi.mock("../../../../src/lib/prisma.js", () => ({
  prisma: { $transaction: mocks.transaction },
}));
vi.mock("../../../../src/modules/parcels/parcel.repository.js", () => ({
  findByName: mocks.findByName,
  findById: mocks.findById,
  create: mocks.create,
  update: mocks.update,
  archive: mocks.archive,
}));
vi.mock("../../../../src/modules/catalog/items/item.repository.js", () => ({
  findById: mocks.findItemById,
}));
vi.mock("../../../../src/modules/catalog/categories/category.repository.js", () => ({
  findById: mocks.findCategoryById,
}));
vi.mock("../../../../src/common/utils/audit.js", () => ({
  recordAudit: mocks.recordAudit,
}));

import { PrincipalType } from "../../../../src/common/types/auth-user.js";
import { AppError } from "../../../../src/common/utils/AppError.js";
import {
  AuditAction,
  AuditEntityType,
  ParcelTemplateStatus,
  UserRole,
} from "../../../../src/generated/prisma/enums.js";
import * as parcelService from "../../../../src/modules/parcels/parcel.service.js";

const actor = {
  sub: "10",
  principalType: PrincipalType.USER,
  sessionVersion: 0,
  role: UserRole.ADMIN,
};
const tx = {};

describe("parcel template service", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    mocks.transaction.mockImplementation(async (callback) => callback(tx));
  });

  it("returns 404 when an item used by a template does not exist", async () => {
    mocks.findByName.mockResolvedValue(null);
    mocks.findItemById.mockResolvedValue(null);

    await expect(parcelService.create({
      name: "Missing Item Kit",
      categoryId: "1",
      items: [{ itemId: "77", quantity: 1 }],
    }, actor)).rejects.toMatchObject({
      name: "AppError",
      message: "Item with ID 77 not found",
      statusCode: 404,
    } satisfies Partial<AppError>);

    expect(mocks.findItemById).toHaveBeenCalledWith(77n);
    expect(mocks.transaction).not.toHaveBeenCalled();
  });

  it("rejects duplicate names before starting a create transaction", async () => {
    mocks.findByName.mockResolvedValue({ id: 20n });

    await expect(parcelService.create({
      name: "Existing Kit",
      categoryId: "1",
      items: [{ itemId: "1", quantity: 1 }],
    }, actor)).rejects.toMatchObject({
      name: "AppError",
      message: "A parcel template with this name already exists",
      statusCode: 409,
    } satisfies Partial<AppError>);

    expect(mocks.transaction).not.toHaveBeenCalled();
    expect(mocks.findItemById).not.toHaveBeenCalled();
  });

  it("rejects a missing category before creating a template", async () => {
    mocks.findByName.mockResolvedValue(null);
    mocks.findItemById.mockResolvedValue({ id: 1n });
    mocks.findCategoryById.mockResolvedValue(null);

    await expect(parcelService.create({
      name: "Uncategorized Kit",
      categoryId: "77",
      items: [{ itemId: "1", quantity: 1 }],
    }, actor)).rejects.toMatchObject({
      name: "AppError",
      message: "Category not found",
      statusCode: 404,
    } satisfies Partial<AppError>);

    expect(mocks.findCategoryById).toHaveBeenCalledWith(77n);
    expect(mocks.transaction).not.toHaveBeenCalled();
  });

  it("rejects an update when another template already has the requested name", async () => {
    mocks.findById.mockResolvedValue({ id: 1n, status: ParcelTemplateStatus.ACTIVE });
    mocks.findByName.mockResolvedValue({ id: 2n });

    await expect(parcelService.update("1", { name: "Taken Name" }, actor)).rejects.toMatchObject({
      name: "AppError",
      message: "A parcel template with this name already exists",
      statusCode: 409,
    } satisfies Partial<AppError>);

    expect(mocks.transaction).not.toHaveBeenCalled();
  });

  it("allows an update when the matching name belongs to the same template", async () => {
    const existing = { id: 1n, name: "Same Name", status: ParcelTemplateStatus.ACTIVE };
    const updated = { ...existing };
    mocks.findById.mockResolvedValue(existing);
    mocks.findByName.mockResolvedValue({ id: existing.id });
    mocks.update.mockResolvedValue(updated);

    await expect(parcelService.update("1", { name: existing.name }, actor)).resolves.toBe(updated);

    expect(mocks.transaction).toHaveBeenCalledOnce();
    expect(mocks.update).toHaveBeenCalledWith(1n, { name: existing.name }, tx);
  });

  it("archives a template and records only the status transition in the audit", async () => {
    const existing = { id: 4n, status: ParcelTemplateStatus.ACTIVE };
    const archived = { id: 4n, status: ParcelTemplateStatus.ARCHIVED };
    mocks.findById.mockResolvedValue(existing);
    mocks.archive.mockResolvedValue(archived);

    await parcelService.archive("4", actor);

    expect(mocks.recordAudit).toHaveBeenCalledWith({
      userId: 10n,
      principalType: PrincipalType.USER,
      action: AuditAction.ARCHIVE,
      entityType: AuditEntityType.PARCEL,
      entityId: 4n,
      oldValues: { status: ParcelTemplateStatus.ACTIVE },
      newValues: { status: ParcelTemplateStatus.ARCHIVED },
    }, tx);
  });
});
