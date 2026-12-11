import { describe, expect, it } from "vitest";
import request from "supertest";
import app from "../../../../../src/app.js";
import {
  AuditAction,
  AuditEntityType,
  FinancialTransactionType,
  UserRole,
} from "../../../../../src/generated/prisma/enums.js";
import * as accountRepository from "../../../../../src/modules/financial/accounts/account.repository.js";
import * as projectFundRepository from "../../../../../src/modules/project/project-funds/fund.repository.js";
import { prisma } from "../../../../../src/lib/prisma.js";
import { createTestFinancialAccount } from "../../../../builders/financial-account.builder.js";
import { createTestProject } from "../../../../builders/project.builder.js";
import { createTestAccessToken, createTestUser } from "../../../../builders/user.builder.js";

const fundAccount = (createdById: bigint, accountId: bigint, amount: number) =>
  prisma.$transaction((tx) => tx.financialTransaction.create({
    data: {
      transactionType: FinancialTransactionType.DONATION,
      amount,
      currency: "USD",
      destinationAccountId: accountId,
      createdById,
    },
  }));

const expectApiError = (response: { body: unknown }) => {
  expect(response.body).toEqual({ success: false, message: expect.any(String) });
};

describe("project funding allocations", () => {
  it("creates an allocation and project fund without changing the source account balance", async () => {
    const admin = await createTestUser({ role: UserRole.ADMIN });
    const account = await createTestFinancialAccount({ currency: "USD" });
    const project = await createTestProject(admin.id);
    await fundAccount(admin.id, account.id, 1_000);

    const response = await request(app)
      .post("/api/financial/transactions/allocation")
      .set("Authorization", `Bearer ${createTestAccessToken(admin)}`)
      .send({
        amount: 500,
        sourceAccountId: account.id.toString(),
        projectId: project.id.toString(),
      })
      .expect(201);

    const fund = await prisma.projectFund.findUniqueOrThrow({
      where: {
        projectId_financialAccountId: {
          projectId: project.id,
          financialAccountId: account.id,
        },
      },
    });
    expect(response.body.data).toMatchObject({
      transactionType: FinancialTransactionType.ALLOCATION,
      projectFundId: fund.id.toString(),
    });
    expect((await accountRepository.calculateBalance(account.id)).toNumber()).toBe(1_000);
    expect((await projectFundRepository.calculateBalance(fund.id)).toNumber()).toBe(500);

    const audit = await prisma.auditLog.findFirstOrThrow({
      where: {
        entityType: AuditEntityType.FINANCIAL_TRANSACTION,
        entityId: BigInt(response.body.data.id),
      },
    });
    expect(audit.action).toBe(AuditAction.PROCESS);
  });

  it("allocates into a destination account and rejects unauthorized roles", async () => {
    const admin = await createTestUser({ role: UserRole.ADMIN });
    const financeManager = await createTestUser({ role: UserRole.FINANCE_MANAGER });
    const branchManager = await createTestUser({ role: UserRole.BRANCH_MANAGER });
    const source = await createTestFinancialAccount({ currency: "USD" });
    const destination = await createTestFinancialAccount({ currency: "USD" });
    const project = await createTestProject(admin.id);
    await fundAccount(admin.id, source.id, 1_000);

    await request(app)
      .post("/api/financial/transactions/allocation")
      .set("Authorization", `Bearer ${createTestAccessToken(admin)}`)
      .send({
        amount: 500,
        sourceAccountId: source.id.toString(),
        destinationAccountId: destination.id.toString(),
        projectId: project.id.toString(),
      })
      .expect(201);

    const fund = await prisma.projectFund.findUniqueOrThrow({
      where: {
        projectId_financialAccountId: {
          projectId: project.id,
          financialAccountId: destination.id,
        },
      },
    });
    expect((await accountRepository.calculateBalance(source.id)).toNumber()).toBe(500);
    expect((await accountRepository.calculateBalance(destination.id)).toNumber()).toBe(500);
    expect((await projectFundRepository.calculateBalance(fund.id)).toNumber()).toBe(500);

    await request(app)
      .post("/api/financial/transactions/allocation")
      .set("Authorization", `Bearer ${createTestAccessToken(financeManager)}`)
      .send({
        amount: 50,
        sourceAccountId: source.id.toString(),
        projectId: project.id.toString(),
      })
      .expect(201);

    const denied = await request(app)
      .post("/api/financial/transactions/allocation")
      .set("Authorization", `Bearer ${createTestAccessToken(branchManager)}`)
      .send({
        amount: 10,
        sourceAccountId: source.id.toString(),
        projectId: project.id.toString(),
      })
      .expect(403);
    expectApiError(denied);
  });
});
