import { describe, expect, it } from "vitest";
import request from "supertest";
import app from "../../../../../src/app.js";
import {
  AuditEntityType,
  InventoryTransactionType,
  UserRole,
} from "../../../../../src/generated/prisma/enums.js";
import { prisma } from "../../../../../src/lib/prisma.js";
import { createTestBranch } from "../../../../builders/branch.builder.js";
import { createTestInventory, createTestInventoryItem } from "../../../../builders/inventory.builder.js";
import { createTestCategory, createTestItem } from "../../../../builders/item.builder.js";
import { createTestParcelTemplate } from "../../../../builders/parcel.builder.js";
import { createTestAccessToken, createTestUser } from "../../../../builders/user.builder.js";

const createPackingFixture = async () => {
  const [admin, inventoryManager, researcher] = await Promise.all([
    createTestUser({ role: UserRole.ADMIN }),
    createTestUser({ role: UserRole.INVENTORY_MANAGER }),
    createTestUser({ role: UserRole.FIELD_RESEARCHER }),
  ]);
  const branch = await createTestBranch();
  const inventory = await createTestInventory(branch.id, admin.id);
  const category = await createTestCategory();
  const item = await createTestItem(category.id);
  const parcelTemplate = await createTestParcelTemplate(admin.id, {
    items: [{ itemId: item.id, quantity: 1 }],
  });
  await createTestInventoryItem(inventory.id, item.id, 100);

  const payload = {
    inventoryId: inventory.id.toString(),
    parcelTemplateId: parcelTemplate.id.toString(),
    quantityToPack: 10,
  };

  return { admin, inventoryManager, researcher, inventory, item, parcelTemplate, payload };
};

describe("parcel packing lifecycle", () => {
  it("enforces role access for packing", async () => {
    const fixture = await createPackingFixture();

    const denied = await request(app)
      .post("/api/inventory-transactions/packing")
      .set("Authorization", `Bearer ${createTestAccessToken(fixture.researcher)}`)
      .send(fixture.payload)
      .expect(403);
    expect(denied.body).toMatchObject({ success: false });

    const accepted = await request(app)
      .post("/api/inventory-transactions/packing")
      .set("Authorization", `Bearer ${createTestAccessToken(fixture.inventoryManager)}`)
      .send(fixture.payload)
      .expect(201);
    expect(accepted.body.data.transactionType).toBe(InventoryTransactionType.PACKING);
  });

  it("rejects non-positive packing quantities through validation middleware", async () => {
    const fixture = await createPackingFixture();

    const response = await request(app)
      .post("/api/inventory-transactions/packing")
      .set("Authorization", `Bearer ${createTestAccessToken(fixture.inventoryManager)}`)
      .send({ ...fixture.payload, quantityToPack: -1 })
      .expect(400);

    expect(response.body).toMatchObject({
      success: false,
      message: "validation failed",
      errors: expect.any(Array),
    });
  });

  it("deducts loose stock, adds finished parcels, and records the transaction audit", async () => {
    const fixture = await createPackingFixture();

    const response = await request(app)
      .post("/api/inventory-transactions/packing")
      .set("Authorization", `Bearer ${createTestAccessToken(fixture.inventoryManager)}`)
      .send(fixture.payload)
      .expect(201);

    const transactionId = BigInt(response.body.data.id);
    const [itemStock, parcelStock, transaction, audit] = await Promise.all([
      prisma.inventoryItem.findUniqueOrThrow({
        where: {
          inventoryId_itemId: {
            inventoryId: fixture.inventory.id,
            itemId: fixture.item.id,
          },
        },
      }),
      prisma.inventoryParcel.findUniqueOrThrow({
        where: {
          inventoryId_parcelTemplateId: {
            inventoryId: fixture.inventory.id,
            parcelTemplateId: fixture.parcelTemplate.id,
          },
        },
      }),
      prisma.inventoryTransaction.findUniqueOrThrow({ where: { id: transactionId } }),
      prisma.auditLog.findFirstOrThrow({
        where: {
          entityType: AuditEntityType.INVENTORY_TRANSACTION,
          entityId: transactionId,
        },
      }),
    ]);

    expect(Number(itemStock.quantity)).toBe(90);
    expect(parcelStock.quantity).toBe(10);
    expect(transaction.transactionType).toBe(InventoryTransactionType.PACKING);
    expect(audit.oldValues).toMatchObject({
      inventoryItems: [{ quantity: "100" }],
      inventoryParcel: null,
    });
    expect(audit.newValues).toMatchObject({
      inventoryItems: [{ quantity: "90" }],
      inventoryParcel: { quantity: 10 },
      inventoryTransaction: { transactionType: InventoryTransactionType.PACKING },
    });
  });
});
