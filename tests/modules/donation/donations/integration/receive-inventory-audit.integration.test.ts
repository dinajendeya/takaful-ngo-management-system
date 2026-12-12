import { describe, expect, it } from "vitest";
import {
  AuditEntityType,
  DonationDetailStatus,
  InventoryTransactionType,
  ProjectParcelStatus,
  UserRole,
} from "../../../../../src/generated/prisma/enums.js";
import * as donationService from "../../../../../src/modules/donation/donations/donation.service.js";
import { prisma } from "../../../../../src/lib/prisma.js";
import { createTestBranch } from "../../../../builders/branch.builder.js";
import { createTestDonation } from "../../../../builders/donation.builder.js";
import { createTestDonor } from "../../../../builders/donor.builder.js";
import { createTestInventory } from "../../../../builders/inventory.builder.js";
import { createTestParcelTemplate } from "../../../../builders/parcel.builder.js";
import { createTestProjectParcelAid } from "../../../../builders/project-parcel-aid.builder.js";
import { createTestProject } from "../../../../builders/project.builder.js";
import { createTestAuthUser, createTestUser } from "../../../../builders/user.builder.js";

describe("inventory donation receipt audit", () => {
  it("records complete inventory, project parcel, and transaction snapshots", async () => {
    const admin = await createTestUser({ role: UserRole.ADMIN });
    const branch = await createTestBranch();
    const inventory = await createTestInventory(branch.id, admin.id);
    const donor = await createTestDonor();
    const parcelTemplate = await createTestParcelTemplate(admin.id);
    const project = await createTestProject(admin.id);
    await createTestProjectParcelAid({
      projectId: project.id,
      parcelTemplateId: parcelTemplate.id,
      targetQuantity: 10,
    });
    const donation = await createTestDonation(donor.id, {
      projectId: project.id,
      pledgedParcels: [{ parcelTemplateId: parcelTemplate.id, quantity: 3 }],
    });

    await donationService.receiveInventory(
      donation.id.toString(),
      { destinationInventoryId: inventory.id.toString() },
      createTestAuthUser(admin),
    );

    const audit = await prisma.auditLog.findFirstOrThrow({
      where: {
        entityType: AuditEntityType.PARCEL_DONATION,
        entityId: donation.id,
      },
    });

    expect(audit.branchId).toBe(branch.id);
    expect(audit.projectId).toBe(project.id);
    expect(audit.oldValues).toMatchObject({
      inventory: {
        id: inventory.id.toString(),
        inventoryParcels: [],
      },
      projectParcels: [{
        projectId: project.id.toString(),
        parcelTemplateId: parcelTemplate.id.toString(),
        status: ProjectParcelStatus.PENDING,
        allocations: [],
        parcelTemplate: { id: parcelTemplate.id.toString(), name: parcelTemplate.name },
      }],
      inventoryTransaction: null,
    });
    expect(audit.newValues).toMatchObject({
      inventory: {
        id: inventory.id.toString(),
        inventoryParcels: [{
          inventoryId: inventory.id.toString(),
          parcelTemplateId: parcelTemplate.id.toString(),
          quantity: 3,
          parcelTemplate: { id: parcelTemplate.id.toString(), name: parcelTemplate.name },
        }],
      },
      projectParcels: [{
        projectId: project.id.toString(),
        parcelTemplateId: parcelTemplate.id.toString(),
        status: ProjectParcelStatus.ACTIVE,
        allocations: [{
          inventoryId: inventory.id.toString(),
          availableQuantity: 3,
          beneficiariesCount: 0,
        }],
      }],
      inventoryTransaction: {
        transactionType: InventoryTransactionType.DONATION,
        donationId: donation.id.toString(),
        destinationInventoryId: inventory.id.toString(),
        parcels: [{
          parcelTemplateId: parcelTemplate.id.toString(),
          quantity: 3,
          parcelTemplate: { id: parcelTemplate.id.toString(), name: parcelTemplate.name },
        }],
      },
    });

    const receivedDonation = await prisma.donation.findUniqueOrThrow({
      where: { id: donation.id },
      include: { pledgedParcels: true },
    });
    expect(receivedDonation.pledgedParcels[0]?.status).toBe(DonationDetailStatus.RECEIVED);
  });
});
