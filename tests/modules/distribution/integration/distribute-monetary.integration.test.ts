import { describe, expect, it } from "vitest";
import request from "supertest";
import app from "../../../../src/app.js";
import {
  AuditAction,
  AuditEntityType,
  FinancialTransactionType,
  ProjectExpenseCategory,
  ProjectMonetaryAidStatus,
  UserRole,
} from "../../../../src/generated/prisma/enums.js";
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
import { createTestAuthUser, createTestAccessToken, createTestUser } from "../../../builders/user.builder.js";

const distributionInput = (familyId: bigint, aidId: bigint, accountId: bigint) => ({
  familyId: familyId.toString(),
  projectMonetaryAidId: aidId.toString(),
  financialAccountId: accountId.toString(),
});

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
    const aid = await createTestProjectMonetaryAid(project.id, null, {
      amount: 100,
      currency: "USD",
      targetQuantity: 2,
      description: "Cash assistance",
    });

    const response = await request(app)
      .post("/api/distributions/monetary")
      .set("Authorization", `Bearer ${createTestAccessToken(distributor)}`)
      .send(distributionInput(family.id, aid.id, account.id))
      .expect(201);
    const distributionId = BigInt(response.body.data.id);
    expect(response.body.data.receivedMonetaries).toHaveLength(1);
    expect(response.body.data.receivedMonetaries[0]).toMatchObject({
      familyId: family.id.toString(),
      projectMonetaryAid: {
        amount: "100",
        currency: "USD",
        projectFund: null,
      },
      projectExpense: {
        financialTransaction: {
          projectFund: { id: fund.id.toString() },
          sourceAccount: { id: account.id.toString() },
        },
      },
    });
    expect(response.body.data.receivedMonetaries[0].projectExpense).toMatchObject({
      category: ProjectExpenseCategory.DIRECT_AID,
      financialTransaction: {
        transactionType: FinancialTransactionType.PROJECT_EXPENSE,
      },
    });
    await request(app)
      .get(`/api/distributions/${distributionId}`)
      .set("Authorization", `Bearer ${createTestAccessToken(distributor)}`)
      .expect(200);
    await request(app)
      .get(`/api/distributions?distributorId=${distributor.id}`)
      .set("Authorization", `Bearer ${createTestAccessToken(distributor)}`)
      .expect(200);
    await request(app)
      .get(`/api/distributions?distributorId=${otherDistributor.id}`)
      .set("Authorization", `Bearer ${createTestAccessToken(distributor)}`)
      .expect(200)
      .expect(({ body }) => expect(body.data).toHaveLength(0));
    const listResponse = await request(app)
      .get(`/api/distributions?projectId=${project.id}`)
      .set("Authorization", `Bearer ${createTestAccessToken(distributor)}`)
      .expect(200);
    expect(listResponse.body.data).toHaveLength(1);
    const wrongTypeResponse = await request(app)
      .get("/api/distributions?type=PARCEL")
      .set("Authorization", `Bearer ${createTestAccessToken(distributor)}`)
      .expect(200);
    expect(wrongTypeResponse.body.data).toHaveLength(0);
    expect(listResponse.body.data[0].receivedMonetaries[0].projectExpense.financialTransaction)
      .toMatchObject({
        projectFund: { id: fund.id.toString(), financialAccount: { id: account.id.toString() } },
        sourceAccount: { id: account.id.toString() },
      });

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
          entityType: AuditEntityType.MONETARY_DISTRIBUTION,
          entityId: distributionId,
        },
      }),
    ]);

    expect(fundBalance.toString()).toBe("900");
    expect(accountBalance.toString()).toBe("900");
    expect(audit.branchId).toBe(family.branchId);
    expect(audit.projectId).toBe(project.id);
    await expect(prisma.projectMonetaryAid.findUniqueOrThrow({ where: { id: aid.id } }))
      .resolves.toMatchObject({ status: ProjectMonetaryAidStatus.ACTIVE });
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
      projectFund: { allocatedBalance: "1000" },
      financialAccount: { balance: "1000" },
    });
    expect(audit.newValues).toMatchObject({
      projectFund: { allocatedBalance: "900" },
      financialAccount: { balance: "900" },
      distribution: { id: distributionId.toString() },
    });

    await expect(distributionService.create({
      ...distributionInput(family.id, aid.id, account.id),
    }, createTestAuthUser({ ...distributor, branchId: branch.id })))
      .rejects.toThrow("Family has already received this monetary aid");
  });

  it("completes monetary aid when the beneficiary target is reached and audits the transition", async () => {
    const admin = await createTestUser({ role: UserRole.ADMIN });
    const branch = await createTestBranch();
    const distributor = await createTestUser({ role: UserRole.DISTRIBUTOR, branchId: branch.id });
    const familyA = await createTestFamily(distributor.id, branch.id);
    const familyB = await createTestFamily(distributor.id, branch.id);
    const familyC = await createTestFamily(distributor.id, branch.id);
    const project = await createTestProject(admin.id);
    const account = await createTestFinancialAccount({ currency: "USD" });
    const fund = await createTestProjectFund(project.id, account.id);
    await createTestFinancialTransaction(admin.id, {
      transactionType: FinancialTransactionType.PROJECT_DESIGNATED_DONATION,
      amount: 300,
      currency: "USD",
      destinationAccountId: account.id,
      projectFundId: fund.id,
    });
    const aid = await createTestProjectMonetaryAid(project.id, null, {
      amount: 50,
      currency: "USD",
      targetQuantity: 2,
      status: ProjectMonetaryAidStatus.ACTIVE,
    });
    const token = `Bearer ${createTestAccessToken(distributor)}`;

    await request(app)
      .post("/api/distributions/monetary")
      .set("Authorization", token)
      .send(distributionInput(familyA.id, aid.id, account.id))
      .expect(201);
    await expect(prisma.projectMonetaryAid.findUniqueOrThrow({ where: { id: aid.id } }))
      .resolves.toMatchObject({ status: ProjectMonetaryAidStatus.ACTIVE });

    await request(app)
      .post("/api/distributions/monetary")
      .set("Authorization", token)
      .send(distributionInput(familyB.id, aid.id, account.id))
      .expect(201);
    await expect(prisma.projectMonetaryAid.findUniqueOrThrow({ where: { id: aid.id } }))
      .resolves.toMatchObject({ status: ProjectMonetaryAidStatus.COMPLETED });

    const statusAudit = await prisma.auditLog.findFirstOrThrow({
      where: {
        entityId: aid.id,
        entityType: AuditEntityType.PROJECT_MONETARY_AID,
        action: AuditAction.UPDATE,
      },
    });
    expect(statusAudit.oldValues).toMatchObject({ status: ProjectMonetaryAidStatus.ACTIVE });
    expect(statusAudit.newValues).toMatchObject({ status: ProjectMonetaryAidStatus.COMPLETED });

    const completedAidResponse = await request(app)
      .post("/api/distributions/monetary")
      .set("Authorization", token)
      .send(distributionInput(familyC.id, aid.id, account.id))
      .expect(400);
    expect(completedAidResponse.body.message).toBe("Only active monetary aid can be distributed");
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
    await createTestProjectFund(project.id, account.id);
    const aid = await createTestProjectMonetaryAid(project.id, null, { amount: 100 });

    await expect(distributionService.create({
      ...distributionInput(family.id, aid.id, account.id),
    }, createTestAuthUser({ ...distributor, branchId: branch.id })))
      .rejects.toThrow("Insufficient funds in Project Fund");

    await expect(prisma.distribution.count()).resolves.toBe(0);
    await expect(prisma.projectExpense.count()).resolves.toBe(0);
  });

  it("does not use a different account's project fund", async () => {
    const admin = await createTestUser({ role: UserRole.ADMIN });
    const branch = await createTestBranch();
    const distributor = await createTestUser({ role: UserRole.DISTRIBUTOR, branchId: branch.id });
    const family = await createTestFamily(distributor.id, branch.id);
    const project = await createTestProject(admin.id);
    const fundedAccount = await createTestFinancialAccount({ currency: "USD" });
    const selectedAccount = await createTestFinancialAccount({ currency: "USD" });
    await createTestProjectFund(project.id, fundedAccount.id);
    const aid = await createTestProjectMonetaryAid(project.id, null, { amount: 100 });

    await expect(distributionService.create(
      distributionInput(family.id, aid.id, selectedAccount.id),
      createTestAuthUser({ ...distributor, branchId: branch.id }),
    )).rejects.toThrow(
      "No funds have been allocated to this project for this financial account",
    );
    await expect(prisma.distribution.count()).resolves.toBe(0);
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
    const aid = await createTestProjectMonetaryAid(project.id, null, { amount: 100 });

    await expect(distributionService.create({
      ...distributionInput(family.id, aid.id, account.id),
    }, createTestAuthUser({ ...distributor, branchId: branch.id })))
      .rejects.toThrow("Insufficient funds in Financial Account");
    await expect(prisma.projectFund.count()).resolves.toBe(1);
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
    const aid = await createTestProjectMonetaryAid(project.id, null, { amount: 100 });

    await request(app)
      .post("/api/distributions/monetary")
      .set("Authorization", `Bearer ${createTestAccessToken(financeManager)}`)
      .send(distributionInput(family.id, aid.id, account.id))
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
      const aid = await createTestProjectMonetaryAid(project.id, null, { amount: 100 });

      await expect(distributionService.create({
        ...distributionInput(family.id, aid.id, account.id),
      }, createTestAuthUser({ ...actor, branchId: ownBranch.id })))
        .rejects.toThrow("You can only distribute to families in your branch");
      await expect(prisma.distribution.count()).resolves.toBe(0);
    },
  );
});
