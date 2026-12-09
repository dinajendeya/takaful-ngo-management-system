import { describe, expect, it } from "vitest";
import request from "supertest";
import app from "../../../../../src/app.js";
import {
  AuditEntityType,
  FinancialTransactionType,
  ProjectExpenseCategory,
  UserRole,
} from "../../../../../src/generated/prisma/enums.js";
import * as accountRepository from "../../../../../src/modules/financial/accounts/account.repository.js";
import * as transactionService from "../../../../../src/modules/financial/transactions/transaction.service.js";
import * as projectFundRepository from "../../../../../src/modules/project/project-funds/fund.repository.js";
import { prisma } from "../../../../../src/lib/prisma.js";
import { createTestFinancialAccount } from "../../../../builders/financial-account.builder.js";
import { createTestFinancialTransaction } from "../../../../builders/financial-transaction.builder.js";
import { createTestProject } from "../../../../builders/project.builder.js";
import { createTestAccessToken, createTestAuthUser, createTestUser } from "../../../../builders/user.builder.js";

const expectApiError = (response: { body: unknown }) => {
  expect(response.body).toEqual({
    success: false,
    message: expect.any(String),
  });
};

describe("project expense ledger", () => {
  it("posts an expense atomically and records the before-and-after ledger audit", async () => {
    const admin = await createTestUser({ role: UserRole.ADMIN, fullName: "Test Finance Admin" });
    const manager = await createTestUser({ role: UserRole.PROJECT_MANAGER, fullName: "Test Project Manager" });
    const account = await createTestFinancialAccount();
    const project = await createTestProject(admin.id, { projectManagerId: manager.id });
    await createTestFinancialTransaction(admin.id, {
      transactionType: FinancialTransactionType.DONATION,
      amount: 1_000,
      destinationAccountId: account.id,
    });

    await transactionService.create({
      transactionType: FinancialTransactionType.ALLOCATION,
      amount: 100,
      sourceAccountId: account.id.toString(),
      projectId: project.id.toString(),
    }, createTestAuthUser(admin));

    const fund = await prisma.projectFund.findUniqueOrThrow({
      where: { projectId_financialAccountId: { projectId: project.id, financialAccountId: account.id } },
    });
    expect((await accountRepository.calculateBalance(account.id)).toNumber()).toBe(1_000);
    expect((await projectFundRepository.calculateBalance(fund.id)).toNumber()).toBe(100);

    await request(app)
      .post("/api/project-expenses")
      .set("Authorization", `Bearer ${createTestAccessToken(manager)}`)
      .send({
        projectFundId: fund.id.toString(),
        category: ProjectExpenseCategory.DIRECT_AID,
        amount: 40,
        description: "Test project aid expense",
      })
      .expect(201);

    expect((await accountRepository.calculateBalance(account.id)).toNumber()).toBe(960);
    expect((await accountRepository.calculateTotalReceived(account.id)).toNumber()).toBe(1_000);
    expect((await accountRepository.calculateTotalSpent(account.id)).toNumber()).toBe(40);
    expect((await projectFundRepository.calculateBalance(fund.id)).toNumber()).toBe(60);
    expect((await projectFundRepository.calculateTotalReceived(fund.id)).toNumber()).toBe(100);
    expect((await projectFundRepository.calculateTotalSpent(fund.id)).toNumber()).toBe(40);

    const expense = await prisma.projectExpense.findFirstOrThrow({
      where: { description: "Test project aid expense" },
      include: { financialTransaction: true },
    });
    if (!expense.financialTransaction) throw new Error("Expense financial transaction was not created");
    const audit = await prisma.auditLog.findFirstOrThrow({
      where: {
        userId: manager.id,
        entityType: AuditEntityType.FINANCIAL_TRANSACTION,
        entityId: expense.financialTransaction.id,
      },
    });
    expect(audit.oldValues).toMatchObject({
      financialAccount: { balance: "1000" },
      projectFund: { allocatedBalance: "100" },
      projectExpense: null,
    });
    expect(audit.newValues).toMatchObject({
      financialAccount: { balance: "960" },
      projectFund: { allocatedBalance: "60", totalSpent: "40" },
      projectExpense: { amount: "40" },
    });
  });

  it("returns a 400 without partial records when the fund ledger is insufficient", async () => {
    const admin = await createTestUser({ role: UserRole.ADMIN });
    const account = await createTestFinancialAccount();
    const project = await createTestProject(admin.id);
    await createTestFinancialTransaction(admin.id, {
      transactionType: FinancialTransactionType.DONATION,
      amount: 100,
      destinationAccountId: account.id,
    });
    await transactionService.create({
      transactionType: FinancialTransactionType.ALLOCATION,
      amount: 60,
      sourceAccountId: account.id.toString(),
      projectId: project.id.toString(),
    }, createTestAuthUser(admin));

    const fund = await prisma.projectFund.findUniqueOrThrow({
      where: { projectId_financialAccountId: { projectId: project.id, financialAccountId: account.id } },
    });
    expect((await projectFundRepository.calculateBalance(fund.id)).toNumber()).toBe(60);

    const response = await request(app)
      .post("/api/project-expenses")
      .set("Authorization", `Bearer ${createTestAccessToken(admin)}`)
      .send({
        projectFundId: fund.id.toString(),
        category: ProjectExpenseCategory.OTHER,
        amount: 80,
      })
      .expect(400);

    expectApiError(response);
    expect(response.body.message).toBe("Project fund has insufficient allocated funds (USD)");
    expect(await prisma.projectExpense.count()).toBe(0);
    expect(await prisma.financialTransaction.count({
      where: { transactionType: FinancialTransactionType.PROJECT_EXPENSE },
    })).toBe(0);
    expect((await projectFundRepository.calculateBalance(fund.id)).toNumber()).toBe(60);
  });
});
