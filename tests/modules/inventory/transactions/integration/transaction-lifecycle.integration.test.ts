import { describe, expect, it } from "vitest";
import request from "supertest";
import app from "../../../../../src/app.js";
import {
  AuditEntityType,
  InventoryTransactionType,
  ProjectParcelStatus,
  UserRole,
} from "../../../../../src/generated/prisma/enums.js";
import { prisma } from "../../../../../src/lib/prisma.js";
import { createTestBranch } from "../../../../builders/branch.builder.js";
import { createTestInventory, createTestInventoryItem, createTestInventoryParcel } from "../../../../builders/inventory.builder.js";
import { createTestCategory, createTestItem } from "../../../../builders/item.builder.js";
import { createTestParcelTemplate } from "../../../../builders/parcel.builder.js";
import { createTestProjectParcelAid } from "../../../../builders/project-parcel-aid.builder.js";
import { createTestProject } from "../../../../builders/project.builder.js";
import { createTestAccessToken, createTestUser } from "../../../../builders/user.builder.js";

const expectApiError = (response: { body: unknown }) => {
  expect(response.body).toEqual({
    success: false,
    message: expect.any(String),
  });
};

const getInventoryItemQuantity = async (inventoryId: bigint, itemId: bigint) => {
  const stock = await prisma.inventoryItem.findUnique({
    where: { inventoryId_itemId: { inventoryId, itemId } },
  });
  return Number(stock?.quantity ?? 0);
};

describe("inventory transaction commands", () => {
  it("restricts every command to administrators and inventory managers", async () => {
    const branch = await createTestBranch();
    const admin = await createTestUser({ role: UserRole.ADMIN });
    const inventoryManager = await createTestUser({ role: UserRole.INVENTORY_MANAGER });
    const branchManager = await createTestUser({ role: UserRole.BRANCH_MANAGER, branchId: branch.id });
    const distributor = await createTestUser({ role: UserRole.DISTRIBUTOR });
    const inventoryA = await createTestInventory(branch.id, admin.id);
    const inventoryB = await createTestInventory(branch.id, admin.id);

    const payloads = [
      {
        path: "/transfer",
        body: {
          sourceInventoryId: inventoryA.id.toString(),
          destinationInventoryId: inventoryB.id.toString(),
          items: [{ itemId: "1", quantity: 1 }],
          parcels: [],
        },
      },
      {
        path: "/allocation",
        body: {
          sourceInventoryId: inventoryA.id.toString(),
          projectId: "1",
          items: [],
          parcels: [{ parcelTemplateId: "1", quantity: 1 }],
        },
      },
      {
        path: "/adjustment",
        body: {
          destinationInventoryId: inventoryA.id.toString(),
          items: [{ itemId: "1", quantity: 1 }],
          parcels: [],
        },
      },
    ];

    for (const roleUser of [branchManager, distributor]) {
      for (const command of payloads) {
        const response = await request(app)
          .post(`/api/inventory-transactions${command.path}`)
          .set("Authorization", `Bearer ${createTestAccessToken(roleUser)}`)
          .send(command.body)
          .expect(403);
        expectApiError(response);
      }
    }

    const category = await createTestCategory();
    const item = await createTestItem(category.id);
    const response = await request(app)
      .post("/api/inventory-transactions/adjustment")
      .set("Authorization", `Bearer ${createTestAccessToken(inventoryManager)}`)
      .send({
        destinationInventoryId: inventoryA.id.toString(),
        items: [{ itemId: item.id.toString(), quantity: 1 }],
        parcels: [],
      })
      .expect(201);
    expect(response.body.data.transactionType).toBe(InventoryTransactionType.ADJUSTMENT);
  });

  it("rejects malformed command payloads with the validation error response", async () => {
    const admin = await createTestUser({ role: UserRole.ADMIN });
    const responseBodies = await Promise.all([
      request(app)
        .post("/api/inventory-transactions/transfer")
        .set("Authorization", `Bearer ${createTestAccessToken(admin)}`)
        .send({ sourceInventoryId: "1", items: [], parcels: [] })
        .expect(400),
      request(app)
        .post("/api/inventory-transactions/allocation")
        .set("Authorization", `Bearer ${createTestAccessToken(admin)}`)
        .send({
          sourceInventoryId: "1",
          projectId: "2",
          items: [{ itemId: "3", quantity: 1 }],
          parcels: [],
        })
        .expect(400),
      request(app)
        .post("/api/inventory-transactions/adjustment")
        .set("Authorization", `Bearer ${createTestAccessToken(admin)}`)
        .send({ destinationInventoryId: "1", items: [], parcels: [] })
        .expect(400),
    ]);

    for (const response of responseBodies) {
      expect(response.body.success).toBe(false);
      expect(response.body.message).toBe("validation failed");
      expect(response.body.errors).toEqual(expect.any(Array));
    }
  });

  it("adjusts destination stock and records the transaction audit", async () => {
    const admin = await createTestUser({ role: UserRole.ADMIN });
    const branch = await createTestBranch();
    const inventory = await createTestInventory(branch.id, admin.id);
    const category = await createTestCategory();
    const item = await createTestItem(category.id);

    const response = await request(app)
      .post("/api/inventory-transactions/adjustment")
      .set("Authorization", `Bearer ${createTestAccessToken(admin)}`)
      .send({
        destinationInventoryId: inventory.id.toString(),
        items: [{ itemId: item.id.toString(), quantity: 3 }],
        parcels: [],
      })
      .expect(201);

    const transactionId = BigInt(response.body.data.id);
    expect(response.body.data.transactionType).toBe(InventoryTransactionType.ADJUSTMENT);
    expect(await getInventoryItemQuantity(inventory.id, item.id)).toBe(3);

    const audit = await prisma.auditLog.findFirstOrThrow({
      where: {
        entityType: AuditEntityType.INVENTORY_TRANSACTION,
        entityId: transactionId,
        userId: admin.id,
      },
    });
    expect(audit.oldValues).toMatchObject({
      sourceInventory: null,
      destinationInventory: { id: inventory.id.toString() },
    });
    expect(audit.newValues).toMatchObject({
      destinationInventory: { id: inventory.id.toString() },
      inventoryTransaction: { transactionType: InventoryTransactionType.ADJUSTMENT },
    });
  });

  it("transfers stock atomically and records the before-and-after audit", async () => {
    const admin = await createTestUser({ role: UserRole.ADMIN });
    const branch = await createTestBranch();
    const source = await createTestInventory(branch.id, admin.id);
    const destination = await createTestInventory(branch.id, admin.id);
    const category = await createTestCategory();
    const item = await createTestItem(category.id);
    await createTestInventoryItem(source.id, item.id, 10);

    const response = await request(app)
      .post("/api/inventory-transactions/transfer")
      .set("Authorization", `Bearer ${createTestAccessToken(admin)}`)
      .send({
        sourceInventoryId: source.id.toString(),
        destinationInventoryId: destination.id.toString(),
        items: [{ itemId: item.id.toString(), quantity: 5 }],
        parcels: [],
      })
      .expect(201);

    const transactionId = BigInt(response.body.data.id);
    expect(response.body.data.transactionType).toBe(InventoryTransactionType.TRANSFER);
    expect(await getInventoryItemQuantity(source.id, item.id)).toBe(5);
    expect(await getInventoryItemQuantity(destination.id, item.id)).toBe(5);
    const audit = await prisma.auditLog.findFirstOrThrow({
      where: { entityType: AuditEntityType.INVENTORY_TRANSACTION, entityId: transactionId },
    });
    expect(audit.oldValues).toMatchObject({
      sourceInventory: { id: source.id.toString() },
      destinationInventory: { id: destination.id.toString() },
    });
    expect(audit.newValues).toMatchObject({
      inventoryTransaction: { transactionType: InventoryTransactionType.TRANSFER },
    });
  });

  it("allocates project parcels to the destination inventory and updates aid status", async () => {
    const admin = await createTestUser({ role: UserRole.ADMIN });
    const branch = await createTestBranch();
    const source = await createTestInventory(branch.id, admin.id);
    const destination = await createTestInventory(branch.id, admin.id);
    const parcelTemplate = await createTestParcelTemplate(admin.id);
    const project = await createTestProject(admin.id);
    const projectParcel = await createTestProjectParcelAid({
      projectId: project.id,
      parcelTemplateId: parcelTemplate.id,
      targetQuantity: 10,
    });
    await createTestInventoryParcel(source.id, parcelTemplate.id, 10);

    const response = await request(app)
      .post("/api/inventory-transactions/allocation")
      .set("Authorization", `Bearer ${createTestAccessToken(admin)}`)
      .send({
        sourceInventoryId: source.id.toString(),
        destinationInventoryId: destination.id.toString(),
        projectId: project.id.toString(),
        items: [],
        parcels: [{ parcelTemplateId: parcelTemplate.id.toString(), quantity: 5 }],
      })
      .expect(201);

    expect(response.body.data.transactionType).toBe(InventoryTransactionType.PROJECT_ALLOCATION);
    const [sourceStock, destinationStock, allocation, updatedProjectParcel] = await Promise.all([
      prisma.inventoryParcel.findUniqueOrThrow({
        where: { inventoryId_parcelTemplateId: { inventoryId: source.id, parcelTemplateId: parcelTemplate.id } },
      }),
      prisma.inventoryParcel.findUniqueOrThrow({
        where: { inventoryId_parcelTemplateId: { inventoryId: destination.id, parcelTemplateId: parcelTemplate.id } },
      }),
      prisma.projectParcelAllocation.findUniqueOrThrow({
        where: { projectParcelId_inventoryId: { projectParcelId: projectParcel.id, inventoryId: destination.id } },
      }),
      prisma.projectParcelAid.findUniqueOrThrow({
        where: { id: projectParcel.id },
      }),
    ]);
    expect(sourceStock.quantity).toBe(5);
    expect(destinationStock.quantity).toBe(5);
    expect(allocation.availableQuantity).toBe(5);
    expect(updatedProjectParcel.status).toBe(ProjectParcelStatus.ACTIVE);

    const transactionId = BigInt(response.body.data.id);
    const audit = await prisma.auditLog.findFirstOrThrow({
      where: { entityType: AuditEntityType.INVENTORY_TRANSACTION, entityId: transactionId },
    });
    expect(audit.oldValues).toMatchObject({
      project: { id: project.id.toString() },
      projectParcels: [{ id: projectParcel.id.toString() }],
    });
    expect(audit.newValues).toMatchObject({
      inventoryTransaction: { transactionType: InventoryTransactionType.PROJECT_ALLOCATION },
    });
  });
});
