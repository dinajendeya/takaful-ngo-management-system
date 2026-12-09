import { describe, expect, it } from "vitest";
import { AppError } from "../../../../src/common/utils/AppError.js";
import { FinancialTransactionType, UserRole } from "../../../../src/generated/prisma/enums.js";
import * as financialAccountRepository from "../../../../src/modules/financial/accounts/account.repository.js";
import * as projectFundRepository from "../../../../src/modules/project/project-funds/fund.repository.js";
import * as distributionService from "../../../../src/modules/distribution/monetary-distributions/monetary-distribution.service.js";
import { prisma } from "../../../../src/lib/prisma.js";
import { createTestBranch } from "../../../builders/branch.builder.js";
import { createTestFamily } from "../../../builders/family.builder.js";
import { createTestFinancialAccount } from "../../../builders/financial-account.builder.js";
import { createTestFinancialTransaction } from "../../../builders/financial-transaction.builder.js";
import { createTestProject } from "../../../builders/project.builder.js";
import { createTestProjectFund } from "../../../builders/project-fund.builder.js";
import { createTestProjectMonetaryAid } from "../../../builders/project-monetary-aid.builder.js";
import { createTestAuthUser, createTestUser } from "../../../builders/user.builder.js";

describe("monetary distribution concurrency", () => {
  it("allows one of two $80 distributions against a $100 fund and keeps the remaining $20", async () => {
    const admin = await createTestUser({ role: UserRole.ADMIN });
    const branch = await createTestBranch();
    const distributor = await createTestUser({ role: UserRole.DISTRIBUTOR, branchId: branch.id });
    const families = await Promise.all([
      createTestFamily(distributor.id, branch.id),
      createTestFamily(distributor.id, branch.id),
    ]);
    const project = await createTestProject(admin.id);
    const account = await createTestFinancialAccount({ currency: "USD" });
    const fund = await createTestProjectFund(project.id, account.id);
    await createTestFinancialTransaction(admin.id, {
      transactionType: FinancialTransactionType.PROJECT_DESIGNATED_DONATION,
      amount: 100,
      currency: "USD",
      destinationAccountId: account.id,
      projectFundId: fund.id,
    });
    const aid = await createTestProjectMonetaryAid(project.id, null, {
      amount: 80,
      currency: "USD",
      targetQuantity: 2,
    });
    const actor = createTestAuthUser({ ...distributor, branchId: branch.id });

    const results = await Promise.allSettled(
      families.map((family) => distributionService.create({
        familyId: family.id.toString(),
        projectMonetaryAidId: aid.id.toString(),
        financialAccountId: account.id.toString(),
      }, actor)),
    );
    const successful = results.filter((result) => result.status === "fulfilled");
    const rejected = results.filter(
      (result): result is PromiseRejectedResult => result.status === "rejected",
    );

    expect(successful).toHaveLength(1);
    expect(rejected).toHaveLength(1);
    expect(rejected[0]?.reason).toBeInstanceOf(AppError);
    expect(rejected[0]?.reason).toMatchObject({
      message: "Insufficient funds in Project Fund",
      statusCode: 400,
    });
    const [fundBalance, accountBalance] = await Promise.all([
      projectFundRepository.calculateBalance(fund.id),
      financialAccountRepository.calculateBalance(account.id),
    ]);
    expect(fundBalance.toString()).toBe("20");
    expect(accountBalance.toString()).toBe("20");
    await expect(prisma.projectExpense.count()).resolves.toBe(1);
    await expect(prisma.familyReceivedMonetary.count()).resolves.toBe(1);
  });
});
