import type { PrismaClient } from "../../src/generated/prisma/client.js";
import {
  AuditAction,
  AuditEntityType,
  PrincipalType,
  UserRole,
} from "../../src/generated/prisma/enums.js";
import { recordAudit } from "../../src/common/utils/audit.js";
import { hashPassword } from "../../src/common/utils/password.js";

const defaultPassword = "Takaful@2024!";

export async function seedUsers(prisma: PrismaClient) {
  console.log("  -> Seeding Users...");

  const passwordHash = await hashPassword(defaultPassword);
  const branches = await prisma.branch.findMany();
  const branchMap = new Map<string, bigint>(branches.map((branch) => [branch.name, branch.id]));

  const usersToSeed = [
    { email: "admin@takaful.org", fullName: "Mohammed Admin", role: UserRole.ADMIN, branch: null, mustChange: false },
    { email: "hr@takaful.org", fullName: "Takaful HR", role: UserRole.HR, branch: null, mustChange: false },
    { email: "finance1@takaful.org", fullName: "Ahmad Finance", role: UserRole.FINANCE_MANAGER, branch: null, mustChange: false },
    { email: "finance2@takaful.org", fullName: "Sara Finance", role: UserRole.FINANCE_MANAGER, branch: null, mustChange: false },
    { email: "inventory1@takaful.org", fullName: "Khaled Inventory", role: UserRole.INVENTORY_MANAGER, branch: null, mustChange: false },
    { email: "inventory2@takaful.org", fullName: "Omar Inventory", role: UserRole.INVENTORY_MANAGER, branch: null, mustChange: false },
    { email: "inventory3@takaful.org", fullName: "Yousef Inventory", role: UserRole.INVENTORY_MANAGER, branch: null, mustChange: false },
    { email: "rafah.mgr@takaful.org", fullName: "Tariq Rafah Mgr", role: UserRole.BRANCH_MANAGER, branch: "Rafah Main Branch", mustChange: false },
    { email: "khan.mgr@takaful.org", fullName: "Hana Khan Mgr", role: UserRole.BRANCH_MANAGER, branch: "Khan Younis Branch", mustChange: false },
    { email: "deir.mgr@takaful.org", fullName: "Samir Deir Mgr", role: UserRole.BRANCH_MANAGER, branch: "Deir al-Balah Branch", mustChange: false },
    { email: "res1@takaful.org", fullName: "Nour Researcher", role: UserRole.FIELD_RESEARCHER, branch: "Rafah Main Branch", mustChange: true },
    { email: "res2@takaful.org", fullName: "Layla Researcher", role: UserRole.FIELD_RESEARCHER, branch: "Rafah Main Branch", mustChange: true },
    { email: "res3@takaful.org", fullName: "Yasmin Researcher", role: UserRole.FIELD_RESEARCHER, branch: "Khan Younis Branch", mustChange: true },
    { email: "res4@takaful.org", fullName: "Rania Researcher", role: UserRole.FIELD_RESEARCHER, branch: "Deir al-Balah Branch", mustChange: true },
    { email: "pm1@takaful.org", fullName: "Zaid PM", role: UserRole.PROJECT_MANAGER, branch: "Rafah Main Branch", mustChange: false },
    { email: "pm2@takaful.org", fullName: "Mona PM", role: UserRole.PROJECT_MANAGER, branch: "Rafah Main Branch", mustChange: false },
    { email: "pm3@takaful.org", fullName: "Ali PM", role: UserRole.PROJECT_MANAGER, branch: "Khan Younis Branch", mustChange: false },
    { email: "pm4@takaful.org", fullName: "Huda PM", role: UserRole.PROJECT_MANAGER, branch: "Khan Younis Branch", mustChange: false },
    { email: "pm5@takaful.org", fullName: "Fadi PM", role: UserRole.PROJECT_MANAGER, branch: "Deir al-Balah Branch", mustChange: false },
    { email: "dist1@takaful.org", fullName: "Mustafa Distributor", role: UserRole.DISTRIBUTOR, branch: "Rafah Main Branch", mustChange: true },
    { email: "dist2@takaful.org", fullName: "Rami Distributor", role: UserRole.DISTRIBUTOR, branch: "Rafah Main Branch", mustChange: true },
    { email: "dist3@takaful.org", fullName: "Imad Distributor", role: UserRole.DISTRIBUTOR, branch: "Khan Younis Branch", mustChange: true },
    { email: "dist4@takaful.org", fullName: "Bilal Distributor", role: UserRole.DISTRIBUTOR, branch: "Khan Younis Branch", mustChange: true },
    { email: "dist5@takaful.org", fullName: "Sami Distributor", role: UserRole.DISTRIBUTOR, branch: "Deir al-Balah Branch", mustChange: true },
  ];

  await prisma.$transaction(async (tx) => {
    let seedActorId: bigint | null = null;

    for (const userData of usersToSeed) {
      const branchId = userData.branch ? branchMap.get(userData.branch) : null;
      if (userData.branch && branchId === undefined) {
        throw new Error(`Branch "${userData.branch}" not found. Run seedBranches first.`);
      }

      const existing = await tx.user.findUnique({ where: { email: userData.email } });
      if (userData.email === "admin@takaful.org" && existing) seedActorId = existing.id;

      const seededUser = await tx.user.upsert({
        where: { email: userData.email },
        update: {
          fullName: userData.fullName,
          role: userData.role,
          branchId,
          isActive: true,
          mustChangePassword: userData.mustChange,
        },
        create: {
          email: userData.email,
          fullName: userData.fullName,
          passwordHash,
          role: userData.role,
          branchId,
          isActive: true,
          mustChangePassword: userData.mustChange,
        },
      });

      const changed = !existing
        || existing.fullName !== seededUser.fullName
        || existing.role !== seededUser.role
        || existing.branchId !== seededUser.branchId
        || existing.isActive !== seededUser.isActive
        || existing.mustChangePassword !== seededUser.mustChangePassword;
      const existingAudit = await tx.auditLog.findFirst({
        where: { entityType: AuditEntityType.USER, entityId: seededUser.id },
        select: { id: true },
      });
      if (changed || !existingAudit) {
        await recordAudit({
          userId: seedActorId,
          principalType: seedActorId === null ? null : PrincipalType.USER,
          action: existing ? AuditAction.UPDATE : AuditAction.CREATE,
          entityType: AuditEntityType.USER,
          entityId: seededUser.id,
          ...(seededUser.branchId !== null && { branchId: seededUser.branchId }),
          ...(existing && { oldValues: existing }),
          newValues: seededUser,
        }, tx);
      }

      if (userData.email === "admin@takaful.org") seedActorId = seededUser.id;
    }
  });

  console.log("✅ Users seeded successfully.");
}
