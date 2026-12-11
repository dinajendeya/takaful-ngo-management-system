import { prisma } from "../../src/lib/prisma.js";
import { UserRole } from "../../src/generated/prisma/enums.js";
import { hashPassword } from "../../src/common/utils/password.js"; 

export async function seedUsers() {
  console.log("  -> Seeding Users...");

  // 1. Hash the default password once for all users
  const defaultPassword = "Takaful@2024!";
  const passwordHash = await hashPassword(defaultPassword);

  // 2. Fetch existing branches and map them by name for easy lookup
  const branches = await prisma.branch.findMany();
  const branchMap = new Map<string, bigint>(branches.map((b) => [b.name, b.id]));

  // 3. Define Users
  const usersToSeed = [
    { email: "admin@takaful.org", fullName: "Mohammed Admin", role: UserRole.ADMIN, branch: null, mustChange: false },
    
    // Finance
    { email: "finance1@takaful.org", fullName: "Ahmad Finance", role: UserRole.FINANCE_MANAGER, branch: null, mustChange: false },
    { email: "finance2@takaful.org", fullName: "Sara Finance", role: UserRole.FINANCE_MANAGER, branch: null, mustChange: false },

    // Inventory
    { email: "inventory1@takaful.org", fullName: "Khaled Inventory", role: UserRole.INVENTORY_MANAGER, branch: null, mustChange: false },
    { email: "inventory2@takaful.org", fullName: "Omar Inventory", role: UserRole.INVENTORY_MANAGER, branch: null, mustChange: false },
    { email: "inventory3@takaful.org", fullName: "Yousef Inventory", role: UserRole.INVENTORY_MANAGER, branch: null, mustChange: false },

    // Branch Managers
    { email: "rafah.mgr@takaful.org", fullName: "Tariq Rafah Mgr", role: UserRole.BRANCH_MANAGER, branch: "Rafah Main Branch", mustChange: false },
    { email: "khan.mgr@takaful.org", fullName: "Hana Khan Mgr", role: UserRole.BRANCH_MANAGER, branch: "Khan Younis Branch", mustChange: false },
    { email: "deir.mgr@takaful.org", fullName: "Samir Deir Mgr", role: UserRole.BRANCH_MANAGER, branch: "Deir al-Balah Branch", mustChange: false },

    // Field Researchers
    { email: "res1@takaful.org", fullName: "Nour Researcher", role: UserRole.FIELD_RESEARCHER, branch: "Rafah Main Branch", mustChange: true },
    { email: "res2@takaful.org", fullName: "Layla Researcher", role: UserRole.FIELD_RESEARCHER, branch: "Rafah Main Branch", mustChange: true },
    { email: "res3@takaful.org", fullName: "Yasmin Researcher", role: UserRole.FIELD_RESEARCHER, branch: "Khan Younis Branch", mustChange: true },
    { email: "res4@takaful.org", fullName: "Rania Researcher", role: UserRole.FIELD_RESEARCHER, branch: "Deir al-Balah Branch", mustChange: true },

    // Project Managers
    { email: "pm1@takaful.org", fullName: "Zaid PM", role: UserRole.PROJECT_MANAGER, branch: "Rafah Main Branch", mustChange: false },
    { email: "pm2@takaful.org", fullName: "Mona PM", role: UserRole.PROJECT_MANAGER, branch: "Rafah Main Branch", mustChange: false },
    { email: "pm3@takaful.org", fullName: "Ali PM", role: UserRole.PROJECT_MANAGER, branch: "Khan Younis Branch", mustChange: false },
    { email: "pm4@takaful.org", fullName: "Huda PM", role: UserRole.PROJECT_MANAGER, branch: "Khan Younis Branch", mustChange: false },
    { email: "pm5@takaful.org", fullName: "Fadi PM", role: UserRole.PROJECT_MANAGER, branch: "Deir al-Balah Branch", mustChange: false },

    // Distributors
    { email: "dist1@takaful.org", fullName: "Mustafa Distributor", role: UserRole.DISTRIBUTOR, branch: "Rafah Main Branch", mustChange: true },
    { email: "dist2@takaful.org", fullName: "Rami Distributor", role: UserRole.DISTRIBUTOR, branch: "Rafah Main Branch", mustChange: true },
    { email: "dist3@takaful.org", fullName: "Imad Distributor", role: UserRole.DISTRIBUTOR, branch: "Khan Younis Branch", mustChange: true },
    { email: "dist4@takaful.org", fullName: "Bilal Distributor", role: UserRole.DISTRIBUTOR, branch: "Khan Younis Branch", mustChange: true },
    { email: "dist5@takaful.org", fullName: "Sami Distributor", role: UserRole.DISTRIBUTOR, branch: "Deir al-Balah Branch", mustChange: true },
  ];

  for (const u of usersToSeed) {
    const branchId = u.branch ? branchMap.get(u.branch) : null;
    
    if (u.branch && !branchId) {
      throw new Error(`Branch "${u.branch}" not found. Did you run seedBranches first?`);
    }

    await prisma.user.upsert({
      where: { email: u.email },
      update: {
        fullName: u.fullName,
        role: u.role,
        branchId,
        mustChangePassword: u.mustChange,
      },
      create: {
        email: u.email,
        fullName: u.fullName,
        passwordHash,
        role: u.role,
        branchId,
        mustChangePassword: u.mustChange,
      },
    });
  }

  console.log(`  ✅ Users seeded. Default password: ${defaultPassword}`);
}