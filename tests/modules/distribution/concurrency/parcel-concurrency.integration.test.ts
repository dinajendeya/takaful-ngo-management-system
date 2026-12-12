import { describe, expect, it } from "vitest";
import request from "supertest";
import app from "../../../../src/app.js";
import {
  AuditAction,
  AuditEntityType,
  InventoryTransactionType,
  ProjectParcelStatus,
  UserRole,
} from "../../../../src/generated/prisma/enums.js";
import { prisma } from "../../../../src/lib/prisma.js";
import { createTestBranch } from "../../../builders/branch.builder.js";
import { createTestFamily } from "../../../builders/family.builder.js";
import { createTestInventory, createTestInventoryParcel } from "../../../builders/inventory.builder.js";
import { createTestParcelTemplate } from "../../../builders/parcel.builder.js";
import { createTestProjectParcelAid } from "../../../builders/project-parcel-aid.builder.js";
import { createTestProject } from "../../../builders/project.builder.js";
import { createTestAccessToken, createTestUser } from "../../../builders/user.builder.js";

const isResponseWithStatus = (value: unknown): value is { status: number; body: { message?: string } } =>
  typeof value === "object"
  && value !== null
  && "status" in value
  && typeof value.status === "number"
  && "body" in value
  && typeof value.body === "object"
  && value.body !== null;

describe("parcel distribution concurrency", () => {
  it("allows exactly six of ten family distributions against six stock units", async () => {
    const distributorBranch = await createTestBranch();
    const distributor = await createTestUser({
      role: UserRole.DISTRIBUTOR,
      branchId: distributorBranch.id,
    });
    const inventory = await createTestInventory(distributorBranch.id, distributor.id);
    const project = await createTestProject(distributor.id);
    const parcelTemplate = await createTestParcelTemplate(distributor.id);
    const projectParcelAid = await createTestProjectParcelAid({
      projectId: project.id,
      parcelTemplateId: parcelTemplate.id,
      targetQuantity: 10,
      status: ProjectParcelStatus.ACTIVE,
      allocations: [{ inventoryId: inventory.id, availableQuantity: 6 }],
    });
    await createTestInventoryParcel(inventory.id, parcelTemplate.id, 6);
    const families = await Promise.all(
      Array.from({ length: 10 }, () => createTestFamily(distributor.id, distributorBranch.id)),
    );
    const authorization = `Bearer ${createTestAccessToken({
      ...distributor,
      branchId: distributorBranch.id,
    })}`;

    const results = await Promise.allSettled(
      families.map((family) =>
        request(app)
          .post("/api/distributions/parcels")
          .set("Authorization", authorization)
          .send({
            projectId: project.id.toString(),
            familyId: family.id.toString(),
            parcelTemplateIds: [parcelTemplate.id.toString()],
          })
          .then((response) => response.status === 201 ? response : Promise.reject(response)),
      ),
    );
    const successful = results.filter((result) => result.status === "fulfilled");
    const rejected = results.filter(
      (result): result is PromiseRejectedResult => result.status === "rejected",
    );

    expect(successful).toHaveLength(6);
    expect(rejected).toHaveLength(4);
    for (const { reason } of rejected) {
      expect(isResponseWithStatus(reason)).toBe(true);
      if (!isResponseWithStatus(reason)) continue;
      expect(reason.status).toBe(400);
      expect(reason.body.message).toBe("Insufficient stock for selected parcel");
    }

    const [remainingStock, allocation, receipts, transactions, auditLogs] = await Promise.all([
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
      prisma.familyReceivedParcel.count({
        where: { allocation: { projectParcelId: projectParcelAid.id } },
      }),
      prisma.inventoryTransaction.count({
        where: {
          transactionType: InventoryTransactionType.DISTRIBUTION,
          projectId: project.id,
        },
      }),
      prisma.auditLog.count({
        where: { action: AuditAction.DISTRIBUTE, entityType: AuditEntityType.PARCEL_DISTRIBUTION },
      }),
    ]);

    expect(remainingStock.quantity).toBe(0);
    expect(allocation.availableQuantity).toBe(0);
    expect(allocation.beneficiariesCount).toBe(6);
    expect(receipts).toBe(6);
    expect(transactions).toBe(6);
    expect(auditLogs).toBe(6);
    await expect(prisma.projectParcelAid.findUniqueOrThrow({
      where: { id: projectParcelAid.id },
    })).resolves.toMatchObject({ status: ProjectParcelStatus.ACTIVE });
  }, 30_000);
});
