import { describe, expect, it } from "vitest";
import {
  InventoryTransactionType,
  ProjectParcelStatus,
  UserRole,
} from "../../../../src/generated/prisma/enums.js";
import * as transactionService from "../../../../src/modules/inventory/transactions/transaction.service.js";
import { prisma } from "../../../../src/lib/prisma.js";
import { createTestBranch } from "../../../builders/branch.builder.js";
import { createTestInventory, createTestInventoryParcel } from "../../../builders/inventory.builder.js";
import { createTestParcelTemplate } from "../../../builders/parcel.builder.js";
import { createTestProjectParcelAid } from "../../../builders/project-parcel-aid.builder.js";
import { createTestProject } from "../../../builders/project.builder.js";
import { createTestAuthUser, createTestUser } from "../../../builders/user.builder.js";

describe("project inventory allocation", () => {
  it("allocates stock already in the destination inventory without changing warehouse stock", async () => {
    const admin = await createTestUser({ role: UserRole.ADMIN });
    const branch = await createTestBranch();
    const inventory = await createTestInventory(branch.id, admin.id);
    const parcelTemplate = await createTestParcelTemplate(admin.id);
    const project = await createTestProject(admin.id);
    const projectParcelAid = await createTestProjectParcelAid({
      projectId: project.id,
      parcelTemplateId: parcelTemplate.id,
      targetQuantity: 10,
    });
    await createTestInventoryParcel(inventory.id, parcelTemplate.id, 5);

    const transaction = await transactionService.create(
      {
        transactionType: InventoryTransactionType.PROJECT_ALLOCATION,
        projectId: project.id.toString(),
        sourceInventoryId: inventory.id.toString(),
        items: [],
        parcels: [{ parcelTemplateId: parcelTemplate.id.toString(), quantity: 2 }],
      },
      admin.id.toString(),
      createTestAuthUser(admin),
    );

    const [stock, allocation, projectParcel] = await Promise.all([
      prisma.inventoryParcel.findUniqueOrThrow({
        where: {
          inventoryId_parcelTemplateId: {
            inventoryId: inventory.id,
            parcelTemplateId: parcelTemplate.id,
          },
        },
      }),
      prisma.projectParcelAllocation.findUniqueOrThrow({
        where: {
          projectParcelId_inventoryId: {
            projectParcelId: projectParcelAid.id,
            inventoryId: inventory.id,
          },
        },
      }),
      prisma.projectParcelAid.findUniqueOrThrow({
        where: {
          projectId_parcelTemplateId: {
            projectId: project.id,
            parcelTemplateId: parcelTemplate.id,
          },
        },
      }),
    ]);

    expect(stock.quantity).toBe(5);
    expect(allocation.availableQuantity).toBe(2);
    expect(projectParcel.status).toBe(ProjectParcelStatus.ACTIVE);
    expect(transaction.destinationInventoryId).toBe(inventory.id);
  });

  it("moves warehouse stock to the destination and allocates it there", async () => {
    const admin = await createTestUser({ role: UserRole.ADMIN });
    const branch = await createTestBranch();
    const sourceInventory = await createTestInventory(branch.id, admin.id);
    const destinationInventory = await createTestInventory(branch.id, admin.id);
    const parcelTemplate = await createTestParcelTemplate(admin.id);
    const project = await createTestProject(admin.id);
    const projectParcelAid = await createTestProjectParcelAid({
      projectId: project.id,
      parcelTemplateId: parcelTemplate.id,
      targetQuantity: 10,
    });
    await createTestInventoryParcel(sourceInventory.id, parcelTemplate.id, 5);

    await transactionService.create(
      {
        transactionType: InventoryTransactionType.PROJECT_ALLOCATION,
        projectId: project.id.toString(),
        sourceInventoryId: sourceInventory.id.toString(),
        destinationInventoryId: destinationInventory.id.toString(),
        items: [],
        parcels: [{ parcelTemplateId: parcelTemplate.id.toString(), quantity: 2 }],
      },
      admin.id.toString(),
      createTestAuthUser(admin),
    );

    const [sourceStock, destinationStock, allocation] = await Promise.all([
      prisma.inventoryParcel.findUniqueOrThrow({
        where: {
          inventoryId_parcelTemplateId: {
            inventoryId: sourceInventory.id,
            parcelTemplateId: parcelTemplate.id,
          },
        },
      }),
      prisma.inventoryParcel.findUniqueOrThrow({
        where: {
          inventoryId_parcelTemplateId: {
            inventoryId: destinationInventory.id,
            parcelTemplateId: parcelTemplate.id,
          },
        },
      }),
      prisma.projectParcelAllocation.findUniqueOrThrow({
        where: {
          projectParcelId_inventoryId: {
            projectParcelId: projectParcelAid.id,
            inventoryId: destinationInventory.id,
          },
        },
      }),
    ]);

    expect(sourceStock.quantity).toBe(3);
    expect(destinationStock.quantity).toBe(2);
    expect(allocation.availableQuantity).toBe(2);
  });
});
