import { PrismaClient } from "../../src/generated/prisma/client.js";
import { SalaryStatus, UserRole } from "../../src/generated/prisma/enums.js";
import { Prisma } from "../../src/generated/prisma/client.js";

export async function seedSalaries(prisma: PrismaClient) {
  console.log("  -> Seeding Salaries & Contracts...");

  // 1. Fetch all users to link salaries
  const users = await prisma.user.findMany();
  const admin = users.find((u) => u.role === UserRole.ADMIN);

  if (!admin) throw new Error("Admin user must exist to seed salaries.");

  // 2. Define Salary Ranges based on roles
  const salaryMap: Record<UserRole, number> = {
    [UserRole.ADMIN]: 1500,
    [UserRole.FINANCE_MANAGER]: 1200,
    [UserRole.INVENTORY_MANAGER]: 1000,
    [UserRole.BRANCH_MANAGER]: 1100,
    [UserRole.FIELD_RESEARCHER]: 600,
    [UserRole.PROJECT_MANAGER]: 1000,
    [UserRole.DISTRIBUTOR]: 500,
  };

  // 3. Generate Contracts & Payments
  for (const user of users) {
    const baseAmount = salaryMap[user.role] || 500;

    // Check if a contract already exists to make the script idempotent
    let contract = await prisma.userSalary.findFirst({
      where: { userId: user.id },
    });

    if (!contract) {
      // Determine a realistic start date (mix of early 2026 and mid 2026)
      const startMonth = Math.floor(Math.random() * 6); // 0 to 5
      const effectiveFrom = new Date(`202-60${startMonth + 1}-01`);

      contract = await prisma.userSalary.create({
        data: {
          userId: user.id,
          baseAmount,
          currency: "USD",
          effectiveFrom,
          createdById: admin.id,
        },
      });
    }

    // Generate Payments for Nov (11) and Dec (12) 2026
    const monthsToPay = [
      { month: 11, year: 2026 },
      { month: 12, year: 2026 },
    ];

    for (const pay of monthsToPay) {
      // Determine status based on user email (Admin and Finance1 are paid)
      const isPaid = user.email === "admin@takaful.org" || user.email === "finance1@takaful.org";
      
      await prisma.salaryPayment.upsert({
        where: {
          userSalaryId_month_year: {
            userSalaryId: contract.id,
            month: pay.month,
            year: pay.year,
          },
        },
        update: {},
        create: {
          userSalaryId: contract.id,
          month: pay.month,
          year: pay.year,
          baseAmount: new Prisma.Decimal(baseAmount),
          deductions: new Prisma.Decimal(0),
          bonuses: new Prisma.Decimal(0),
          netAmount: new Prisma.Decimal(baseAmount),
          status: isPaid ? SalaryStatus.PAID : SalaryStatus.PENDING,
          paidAt: isPaid ? new Date(`2024-${pay.month}-28`) : null,
          createdById: admin.id,
        },
      });
    }
  }

  console.log("  ✅ Salaries & Payments seeded.");
}