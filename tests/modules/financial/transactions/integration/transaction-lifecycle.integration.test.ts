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

const postTransaction = (
  token: string,
  body: Record<string, unknown>,
) =>
  request(app)
    .post("/api/financial/transactions")
    .set("Authorization", `Bearer ${token}`)
    .send(body);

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

describe("financial transaction lifecycle", () => {
  it("transfers money between same-currency accounts and records an audit log", async () => {
    const admin = await createTestUser({ role: UserRole.ADMIN });
    const source = await createTestFinancialAccount({ currency: "USD" });
    const destination = await createTestFinancialAccount({ currency: "USD" });
    await fundAccount(admin.id, source.id, 1000);

    const response = await postTransaction(createTestAccessToken(admin), {
      transactionType: FinancialTransactionType.TRANSFER,
      amount: 100,
      sourceAccountId: source.id.toString(),
      destinationAccountId: destination.id.toString(),
    }).expect(201);

    expect(response.body.data).toMatchObject({
      transactionType: FinancialTransactionType.TRANSFER,
      amount: "100",
      sourceAccountId: source.id.toString(),
      destinationAccountId: destination.id.toString(),
    });
    expect((await accountRepository.calculateBalance(source.id)).toNumber()).toBe(900);
    expect((await accountRepository.calculateBalance(destination.id)).toNumber()).toBe(100);

    const audit = await prisma.auditLog.findFirstOrThrow({
      where: {
        entityType: AuditEntityType.FINANCIAL_TRANSACTION,
        entityId: BigInt(response.body.data.id),
        action: AuditAction.TRANSFER,
      },
    });
    expect(audit.newValues).toMatchObject({
      financialTransaction: { transactionType: FinancialTransactionType.TRANSFER },
    });
  });

  it("allocates internally without changing the source account balance", async () => {
    const admin = await createTestUser({ role: UserRole.ADMIN });
    const account = await createTestFinancialAccount({ currency: "USD" });
    const project = await createTestProject(admin.id);
    await fundAccount(admin.id, account.id, 1000);

    await postTransaction(createTestAccessToken(admin), {
      transactionType: FinancialTransactionType.ALLOCATION,
      amount: 500,
      sourceAccountId: account.id.toString(),
      projectId: project.id.toString(),
    }).expect(201);

    const fund = await prisma.projectFund.findUniqueOrThrow({
      where: {
        projectId_financialAccountId: {
          projectId: project.id,
          financialAccountId: account.id,
        },
      },
    });
    expect((await accountRepository.calculateBalance(account.id)).toNumber()).toBe(1000);
    expect((await projectFundRepository.calculateBalance(fund.id)).toNumber()).toBe(500);
  });

  it("allocates to a destination account and moves the balance between accounts", async () => {
    const admin = await createTestUser({ role: UserRole.ADMIN });
    const source = await createTestFinancialAccount({ currency: "USD" });
    const destination = await createTestFinancialAccount({ currency: "USD" });
    const project = await createTestProject(admin.id);
    await fundAccount(admin.id, source.id, 1000);

    await postTransaction(createTestAccessToken(admin), {
      transactionType: FinancialTransactionType.ALLOCATION,
      amount: 500,
      sourceAccountId: source.id.toString(),
      destinationAccountId: destination.id.toString(),
      projectId: project.id.toString(),
    }).expect(201);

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
  });

});

describe("financial account ledger balance calculations", () => {
  it("calculates initial, expense, inbound allocation, and transfer-out balances", async () => {
    const admin = await createTestUser({ role: UserRole.ADMIN });
    const account = await createTestFinancialAccount({ currency: "USD" });
    const allocationSource = await createTestFinancialAccount({ currency: "USD" });
    const transferDestination = await createTestFinancialAccount({ currency: "USD" });
    const project = await createTestProject(admin.id);

    expect((await accountRepository.calculateBalance(account.id)).toNumber()).toBe(0);

    await prisma.$transaction((tx) => tx.financialTransaction.create({
      data: {
        transactionType: FinancialTransactionType.EXPENSE,
        amount: 200,
        currency: "USD",
        sourceAccountId: account.id,
        createdById: admin.id,
      },
    }));
    expect((await accountRepository.calculateTotalSpent(account.id)).toNumber()).toBe(200);
    expect((await accountRepository.calculateBalance(account.id)).toNumber()).toBe(-200);

    await fundAccount(admin.id, allocationSource.id, 1000);
    await postTransaction(createTestAccessToken(admin), {
      transactionType: FinancialTransactionType.ALLOCATION,
      amount: 1000,
      sourceAccountId: allocationSource.id.toString(),
      destinationAccountId: account.id.toString(),
      projectId: project.id.toString(),
    }).expect(201);

    expect((await accountRepository.calculateTotalReceived(account.id)).toNumber()).toBe(1000);
    expect((await accountRepository.calculateBalance(account.id)).toNumber()).toBe(800);

    await postTransaction(createTestAccessToken(admin), {
      transactionType: FinancialTransactionType.TRANSFER,
      amount: 300,
      sourceAccountId: account.id.toString(),
      destinationAccountId: transferDestination.id.toString(),
    }).expect(201);

    expect((await accountRepository.calculateTotalSpent(account.id)).toNumber()).toBe(500);
    expect((await accountRepository.calculateBalance(account.id)).toNumber()).toBe(500);
  });
});
