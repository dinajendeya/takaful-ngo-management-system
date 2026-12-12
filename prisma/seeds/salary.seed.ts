import { PrismaClient } from "../../src/generated/prisma/client.js";
import { Prisma } from "../../src/generated/prisma/client.js";
import {
  AuditAction,
  AuditEntityType,
  PrincipalType,
  SalaryStatus,
  UserRole,
} from "../../src/generated/prisma/enums.js";
import { recordAudit } from "../../src/common/utils/audit.js";

const hasSalaryAudit = async (tx: Prisma.TransactionClient, entityId: bigint, marker: string) => {
  const audits = await tx.auditLog.findMany({
    where: { entityType: AuditEntityType.SALARY, entityId },
    select: { newValues: true },
  });
  return audits.some(({ newValues }) =>
    typeof newValues === "object"
    && newValues !== null
    && !Array.isArray(newValues)
    && newValues.seedMarker === marker
  );
};

export async function seedSalaries(prisma: PrismaClient) {
  console.log("  -> Seeding Salaries & Contracts...");

  const salaryMap: Record<UserRole, number> = {
    [UserRole.ADMIN]: 1500,
    [UserRole.HR]: 1200,
    [UserRole.FINANCE_MANAGER]: 1200,
    [UserRole.INVENTORY_MANAGER]: 1000,
    [UserRole.BRANCH_MANAGER]: 1100,
    [UserRole.FIELD_RESEARCHER]: 600,
    [UserRole.PROJECT_MANAGER]: 1000,
    [UserRole.DISTRIBUTOR]: 500,
  };

  await prisma.$transaction(async (tx) => {
    const users = await tx.user.findMany({ orderBy: { id: "asc" } });
    const admin = users.find((user) => user.role === UserRole.ADMIN);
    if (!admin) throw new Error("Admin user must exist to seed salaries.");

    for (const user of users) {
      const baseAmount = salaryMap[user.role];
      let contract = await tx.userSalary.findFirst({
        where: { userId: user.id },
        orderBy: { id: "asc" },
      });

      if (!contract) {
        contract = await tx.userSalary.create({
          data: {
            userId: user.id,
            baseAmount: new Prisma.Decimal(baseAmount),
            currency: "USD",
            effectiveFrom: new Date(Date.UTC(2026, Number(user.id % 6n), 1)),
            createdById: admin.id,
          },
        });
      }

      const contractAuditMarker = `salary-contract:${contract.id}`;
      if (!await hasSalaryAudit(tx, contract.id, contractAuditMarker)) {
        await recordAudit({
          userId: admin.id,
          principalType: PrincipalType.USER,
          action: AuditAction.CREATE,
          entityType: AuditEntityType.SALARY,
          entityId: contract.id,
          newValues: { userSalary: contract, seedMarker: contractAuditMarker },
        }, tx);
      }

      for (const pay of [{ month: 11, year: 2026 }, { month: 12, year: 2026 }]) {
        const isPaid = user.email === "admin@takaful.org" || user.email === "finance1@takaful.org";
        const existingPayment = await tx.salaryPayment.findUnique({
          where: {
            userSalaryId_month_year: {
              userSalaryId: contract.id,
              month: pay.month,
              year: pay.year,
            },
          },
        });
        const payment = await tx.salaryPayment.upsert({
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
            paidAt: isPaid
              ? new Date(Date.UTC(pay.year, pay.month - 1, pay.month === 12 ? 10 : 28))
              : null,
            createdById: admin.id,
          },
        });

        const paymentAuditMarker = `salary-payment:${payment.id}`;
        if (!await hasSalaryAudit(tx, payment.id, paymentAuditMarker)) {
          await recordAudit({
            userId: admin.id,
            principalType: PrincipalType.USER,
            action: existingPayment ? AuditAction.UPDATE : AuditAction.CREATE,
            entityType: AuditEntityType.SALARY,
            entityId: payment.id,
            ...(existingPayment && { oldValues: existingPayment }),
            newValues: { salaryPayment: payment, seedMarker: paymentAuditMarker },
          }, tx);
        }
      }
    }
  }, { timeout: 60_000 });

  console.log("  ✅ Salaries & Payments seeded.");
}