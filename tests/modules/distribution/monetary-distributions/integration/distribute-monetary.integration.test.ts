import { describe, expect, it } from "vitest";
import request from "supertest";
import app from "../../../../../src/app.js";
import {
  AuditAction,
  AuditEntityType,
  FinancialTransactionType,
  ProjectExpenseCategory,
  UserRole,
} from "../../../../../src/generated/prisma/enums.js";
import * as financialAccountRepository from "../../../../../src/modules/financial/accounts/account.repository.js";
import * as projectFundRepository from "../../../../../src/modules/project/project-funds/fund.repository.js";
import * as distributionService from "../../../../../src/modules/distribution/monetary-distributions/monetary-distribution.service.js";
import { prisma } from "../../../../../src/lib/prisma.js";
import { createTestBranch } from "../../../../builders/branch.builder.js";
import { createTestFamily } from "../../../../builders/family.builder.js";
import { createTestFinancialAccount } from "../../../../builders/financial-account.builder.js";
import { createTestFinancialTransaction } from "../../../../builders/financial-transaction.builder.js";
import { createTestProject } from "../../../../builders/project.builder.js";
import { createTestProjectFund } from "../../../../builders/project-fund.builder.js";
import { createTestProjectMonetaryAid } from "../../../../builders/project-monetary-aid.builder.js";
import { createTestAuthUser, createTestAccessToken, createTestUser } from "../../../../builders/user.builder.js";

describe("monetary aid distribution", () => {
  it("posts the receipt and expense to the ledger and prevents repeat aid", async () => {
    const admin = await createTestUser({ role: UserRole.ADMIN });
    const branch = await createTestBranch();
    const distributor = await createTestUser({
      role: UserRole.DISTRIBUTOR,
      branchId: branch.id,
    });
    const otherDistributor = await createTestUser({
      role: UserRole.DISTRIBUTOR,
      branchId: branch.id,
    });
    const family = await createTestFamily(distributor.id, branch.id);
    const project = await createTestProject(admin.id);
    const account = await createTestFinancialAccount({ currency: "USD" });
    const fund = await createTestProjectFund(project.id, account.id);
    await createTestFinancialTransaction(admin.id, {
      transactionType: FinancialTransactionType.PROJECT_DESIGNATED_DONATION,
      amount: 1_000,
      currency: "USD",
      destinationAccountId: account.id,
      projectFundId: fund.id,
    });
    const aid = await createTestProjectMonetaryAid(project.id, fund.id, {
      amount: 100,
      currency: "USD",
      description: "Cash assistance",
    });

    const response = await request(app)
      .post("/api/distributions/monetary")
      .set("Authorization", `Bearer ${createTestAccessToken(distributor)}`)
      .send({
        projectId: project.id.toString(),
        familyId: family.id.toString(),
        monetaries: [{ projectMonetaryAidId: aid.id.toString() }],
      })
      .expect(201);
    const distributionId = BigInt(response.body.data.id);
    expect(response.body.data.receivedMonetaries).toHaveLength(1);
    expect(response.body.data.receivedMonetaries[0]).toMatchObject({
      familyId: family.id.toString(),
      projectMonetaryAid: {
        amount: "100",
        currency: "USD",
        projectFund: { id: fund.id.toString() },
      },
      projectExpense: {
        category: ProjectExpenseCategory.DIRECT_AID,
        financialTransaction: {
          transactionType: FinancialTransactionType.PROJECT_EXPENSE,
        },
      },
    });
    await request(app)
      .get(`/api/distributions/monetary/${distributionId}`)
      .set("Authorization", `Bearer ${createTestAccessToken(distributor)}`)
      .expect(200);
    await request(app)
      .get(`/api/distributions/monetary/distributor/${distributor.id}`)
      .set("Authorization", `Bearer ${createTestAccessToken(distributor)}`)
      .expect(200);
    await request(app)
      .get(`/api/distributions/monetary/distributor/${otherDistributor.id}`)
      .set("Authorization", `Bearer ${createTestAccessToken(distributor)}`)
      .expect(403);
    const listResponse = await request(app)
      .get(`/api/distributions/monetary/project/${project.id}`)
      .set("Authorization", `Bearer ${createTestAccessToken(distributor)}`)
      .expect(200);
    expect(listResponse.body.data).toHaveLength(1);
    expect(listResponse.body.data[0].receivedMonetaries[0].projectMonetaryAid.projectFund)
      .toMatchObject({ id: fund.id.toString(), financialAccount: { id: account.id.toString() } });

    const receipt = await prisma.familyReceivedMonetary.findUniqueOrThrow({
      where: {
        familyId_projectMonetaryAidId: {
          familyId: family.id,
          projectMonetaryAidId: aid.id,
        },
      },
    });
    const expense = await prisma.projectExpense.findUniqueOrThrow({
      where: { familyReceivedMonetaryId: receipt.id },
    });
    const transaction = await prisma.financialTransaction.findUniqueOrThrow({
      where: { projectExpenseId: expense.id },
    });
    const [fundBalance, accountBalance, audit] = await Promise.all([
      projectFundRepository.calculateBalance(fund.id),
      financialAccountRepository.calculateBalance(account.id),
      prisma.auditLog.findFirstOrThrow({
        where: {
          action: AuditAction.DISTRIBUTE,
          entityType: AuditEntityType.DISTRIBUTION,
          entityId: distributionId,
        },
      }),
    ]);

    expect(fundBalance.toString()).toBe("900");
    expect(accountBalance.toString()).toBe("900");
    expect(expense).toMatchObject({
      projectFundId: fund.id,
      familyReceivedMonetaryId: receipt.id,
      category: ProjectExpenseCategory.DIRECT_AID,
    });
    expect(expense.amount.toString()).toBe("100");
    expect(transaction).toMatchObject({
      transactionType: FinancialTransactionType.PROJECT_EXPENSE,
      sourceAccountId: account.id,
      projectFundId: fund.id,
      projectExpenseId: expense.id,
    });
    expect(transaction.amount.toString()).toBe("100");
    expect(audit.oldValues).toMatchObject({
      projectFunds: [{ allocatedBalance: "1000" }],
      financialAccounts: [{ balance: "1000" }],
    });
    expect(audit.newValues).toMatchObject({
      projectFunds: [{ allocatedBalance: "900" }],
      financialAccounts: [{ balance: "900" }],
      distribution: { id: distributionId.toString() },
    });

    await expect(distributionService.create({
      projectId: project.id.toString(),
      familyId: family.id.toString(),
      monetaries: [{ projectMonetaryAidId: aid.id.toString() }],
    }, createTestAuthUser({ ...distributor, branchId: branch.id })))
      .rejects.toThrow("Family has already received this monetary aid");
  });

  it("rejects distribution when the project fund has no available balance", async () => {
    const admin = await createTestUser({ role: UserRole.ADMIN });
    const branch = await createTestBranch();
    const distributor = await createTestUser({
      role: UserRole.DISTRIBUTOR,
      branchId: branch.id,
    });
    const family = await createTestFamily(distributor.id, branch.id);
    const project = await createTestProject(admin.id);
    const account = await createTestFinancialAccount({ currency: "USD" });
    const fund = await createTestProjectFund(project.id, account.id);
    const aid = await createTestProjectMonetaryAid(project.id, fund.id, { amount: 100 });

    await expect(distributionService.create({
      projectId: project.id.toString(),
      familyId: family.id.toString(),
      monetaries: [{ projectMonetaryAidId: aid.id.toString() }],
    }, createTestAuthUser({ ...distributor, branchId: branch.id })))
      .rejects.toThrow("Insufficient funds in Project Fund");

    await expect(prisma.distribution.count()).resolves.toBe(0);
    await expect(prisma.projectExpense.count()).resolves.toBe(0);
  });

  it("rejects spending when the financial account balance is lower than the aid amount", async () => {
    const admin = await createTestUser({ role: UserRole.ADMIN });
    const branch = await createTestBranch();
    const distributor = await createTestUser({
      role: UserRole.DISTRIBUTOR,
      branchId: branch.id,
    });
    const family = await createTestFamily(distributor.id, branch.id);
    const project = await createTestProject(admin.id);
    const account = await createTestFinancialAccount({ currency: "USD" });
    const fund = await createTestProjectFund(project.id, account.id);
    await createTestFinancialTransaction(admin.id, {
      transactionType: FinancialTransactionType.PROJECT_DESIGNATED_DONATION,
      amount: 1_000,
      currency: "USD",
      destinationAccountId: account.id,
      projectFundId: fund.id,
    });
    await createTestFinancialTransaction(admin.id, {
      transactionType: FinancialTransactionType.EXPENSE,
      amount: 950,
      currency: "USD",
      sourceAccountId: account.id,
    });
    const aid = await createTestProjectMonetaryAid(project.id, fund.id, { amount: 100 });

    await expect(distributionService.create({
      projectId: project.id.toString(),
      familyId: family.id.toString(),
      monetaries: [{ projectMonetaryAidId: aid.id.toString() }],
    }, createTestAuthUser({ ...distributor, branchId: branch.id })))
      .rejects.toThrow("Insufficient funds in Project Fund");
    await expect(prisma.projectFund.count()).resolves.toBe(1);
    await expect(prisma.projectExpense.count()).resolves.toBe(0);
  });

  it("checks the combined amount when multiple aids share a project fund", async () => {
    const admin = await createTestUser({ role: UserRole.ADMIN });
    const branch = await createTestBranch();
    const distributor = await createTestUser({
      role: UserRole.DISTRIBUTOR,
      branchId: branch.id,
    });
    const family = await createTestFamily(distributor.id, branch.id);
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
    const firstAid = await createTestProjectMonetaryAid(project.id, fund.id, { amount: 60 });
    const secondAid = await createTestProjectMonetaryAid(project.id, fund.id, { amount: 60 });

    await expect(distributionService.create({
      projectId: project.id.toString(),
      familyId: family.id.toString(),
      monetaries: [
        { projectMonetaryAidId: firstAid.id.toString() },
        { projectMonetaryAidId: secondAid.id.toString() },
      ],
    }, createTestAuthUser({ ...distributor, branchId: branch.id })))
      .rejects.toThrow("Insufficient funds in Project Fund");
    await expect(prisma.familyReceivedMonetary.count()).resolves.toBe(0);
    await expect(prisma.projectExpense.count()).resolves.toBe(0);
  });

  it("allows finance managers to distribute funded aid across branches", async () => {
    const admin = await createTestUser({ role: UserRole.ADMIN });
    const financeManager = await createTestUser({ role: UserRole.FINANCE_MANAGER });
    const branch = await createTestBranch();
    const family = await createTestFamily(admin.id, branch.id);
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
    const aid = await createTestProjectMonetaryAid(project.id, fund.id, { amount: 100 });

    await request(app)
      .post("/api/distributions/monetary")
      .set("Authorization", `Bearer ${createTestAccessToken(financeManager)}`)
      .send({
        projectId: project.id.toString(),
        familyId: family.id.toString(),
        monetaries: [{ projectMonetaryAidId: aid.id.toString() }],
      })
      .expect(201);
  });

  it.each([UserRole.BRANCH_MANAGER, UserRole.DISTRIBUTOR])(
    "restricts %s to families in their own branch",
    async (role) => {
      const admin = await createTestUser({ role: UserRole.ADMIN });
      const ownBranch = await createTestBranch();
      const familyBranch = await createTestBranch();
      const actor = await createTestUser({ role, branchId: ownBranch.id });
      const family = await createTestFamily(actor.id, familyBranch.id);
      const project = await createTestProject(admin.id);
      const account = await createTestFinancialAccount({ currency: "USD" });
      const fund = await createTestProjectFund(project.id, account.id);
      await createTestFinancialTransaction(admin.id, {
        transactionType: FinancialTransactionType.PROJECT_DESIGNATED_DONATION,
        amount: 1_000,
        currency: "USD",
        destinationAccountId: account.id,
        projectFundId: fund.id,
      });
      const aid = await createTestProjectMonetaryAid(project.id, fund.id, { amount: 100 });

      await expect(distributionService.create({
        projectId: project.id.toString(),
        familyId: family.id.toString(),
        monetaries: [{ projectMonetaryAidId: aid.id.toString() }],
      }, createTestAuthUser({ ...actor, branchId: ownBranch.id })))
        .rejects.toThrow("You can only distribute aid to families within your own branch");
      await expect(prisma.distribution.count()).resolves.toBe(0);
    },
  );
});
