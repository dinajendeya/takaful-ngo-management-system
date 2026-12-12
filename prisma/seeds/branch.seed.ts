import { PrismaClient } from "../../src/generated/prisma/client.js";
import { AuditAction, AuditEntityType, GazaGovernorate } from "../../src/generated/prisma/enums.js";
import { recordAudit } from "../../src/common/utils/audit.js";

export async function seedBranches(prisma: PrismaClient) {
  console.log("  -> Seeding Branches...");

  const branches = [
    {
      name: "North Gaza Hub",
      governorate: GazaGovernorate.NORTH_GAZA,
      address: "Jabalia Camp, Main Street",
      phone: "+970 59 111 2233",
      isActive: true,
    },
    {
      name: "Gaza City Center",
      governorate: GazaGovernorate.GAZA,
      address: "Omar Al-Mukhtar Street, Rimal",
      phone: "+970 59 222 3344",
      isActive: true,
    },
    {
      name: "Deir al-Balah Branch",
      governorate: GazaGovernorate.DEIR_AL_BALAH,
      address: "Al-Khader Street, Near Al-Aqsa Hospital",
      phone: "+970 59 333 4455",
      isActive: true,
    },
    {
      name: "Khan Younis Branch",
      governorate: GazaGovernorate.KHAN_YOUNIS,
      address: "Al-Bahr Street, Near Nasser Hospital",
      phone: "+970 59 444 5566",
      isActive: true,
    },
    {
      name: "Rafah Main Branch",
      governorate: GazaGovernorate.RAFAH,
      address: "Tel al-Sultan, Near Kuwaiti Hospital",
      phone: "+970 59 555 6677",
      isActive: false,
    },
  ];

  await prisma.$transaction(async (tx) => {
    for (const branch of branches) {
      const existing = await tx.branch.findUnique({ where: { name: branch.name } });
      const seededBranch = await tx.branch.upsert({
        where: { name: branch.name },
        update: {
          governorate: branch.governorate,
          address: branch.address,
          phone: branch.phone,
          isActive: branch.isActive,
        },
        create: branch,
      });

      const changed = !existing
        || existing.governorate !== seededBranch.governorate
        || existing.address !== seededBranch.address
        || existing.phone !== seededBranch.phone
        || existing.isActive !== seededBranch.isActive;
      const existingAudit = await tx.auditLog.findFirst({
        where: { entityType: AuditEntityType.BRANCH, entityId: seededBranch.id },
        select: { id: true },
      });
      if (changed || !existingAudit) {
        await recordAudit({
          userId: null,
          principalType: null,
          action: existing ? AuditAction.UPDATE : AuditAction.CREATE,
          entityType: AuditEntityType.BRANCH,
          entityId: seededBranch.id,
          branchId: seededBranch.id,
          ...(existing && { oldValues: existing }),
          newValues: seededBranch,
        }, tx);
      }
    }
  });

  console.log("✅ Branches seeded successfully.");
}