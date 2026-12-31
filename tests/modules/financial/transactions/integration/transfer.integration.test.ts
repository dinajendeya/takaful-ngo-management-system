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

const postTransfer = (token: string, body: Record<string, unknown>) =>
  request(app)
    .post("/api/financial/transactions/transfer")
    .set("Authorization", `Bearer ${token}`)
    .send(body);

const expectApiError = (response: { body: unknown }) => {
  expect(response.body).toEqual({ success: false, message: expect.any(String) });
};

describe("financial account transfers", () => {
  it("transfers money between same-currency accounts and records an audit log", async () => {
    const admin = await createTestUser({ role: UserRole.ADMIN });
    const source = await createTestFinancialAccount({ currency: "USD" });
    const destination = await createTestFinancialAccount({ currency: "USD" });
    await fundAccount(admin.id, source.id, 1_000);

    const response = await postTransfer(createTestAccessToken(admin), {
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

  it("allows finance managers to transfer and rejects branch managers and unrelated roles", async () => {
    const admin = await createTestUser({ role: UserRole.ADMIN });
    const branchManager = await createTestUser({ role: UserRole.BRANCH_MANAGER });
    const financeManager = await createTestUser({ role: UserRole.FINANCE_MANAGER });
    const projectManager = await createTestUser({ role: UserRole.PROJECT_MANAGER });
    const source = await createTestFinancialAccount({ currency: "USD" });
    const destination = await createTestFinancialAccount({ currency: "USD" });
    await fundAccount(admin.id, source.id, 100);

    const branchManagerResponse = await postTransfer(createTestAccessToken(branchManager), {
      amount: 10,
      sourceAccountId: source.id.toString(),
      destinationAccountId: destination.id.toString(),
    }).expect(403);
    expectApiError(branchManagerResponse);

    await postTransfer(createTestAccessToken(financeManager), {
      amount: 10,
      sourceAccountId: source.id.toString(),
      destinationAccountId: destination.id.toString(),
    }).expect(201);

    const denied = await postTransfer(createTestAccessToken(projectManager), {
      amount: 10,
      sourceAccountId: source.id.toString(),
      destinationAccountId: destination.id.toString(),
    }).expect(403);
    expectApiError(denied);
  });

  it("preserves ledger totals for inbound allocations and subsequent transfer-out", async () => {
    const admin = await createTestUser({ role: UserRole.ADMIN });
    const account = await createTestFinancialAccount({ currency: "USD" });
    const allocationSource = await createTestFinancialAccount({ currency: "USD" });
    const transferDestination = await createTestFinancialAccount({ currency: "USD" });
    const project = await createTestProject(admin.id);
    await fundAccount(admin.id, allocationSource.id, 1_000);

    await prisma.$transaction((tx) => tx.financialTransaction.create({
      data: {
        transactionType: FinancialTransactionType.EXPENSE,
        amount: 200,
        currency: "USD",
        sourceAccountId: account.id,
        createdById: admin.id,
      },
    }));
    expect((await accountRepository.calculateBalance(account.id)).toNumber()).toBe(-200);

    await request(app)
      .post("/api/financial/transactions/allocation")
      .set("Authorization", `Bearer ${createTestAccessToken(admin)}`)
      .send({
        amount: 1_000,
        sourceAccountId: allocationSource.id.toString(),
        destinationAccountId: account.id.toString(),
        projectId: project.id.toString(),
      })
      .expect(201);
    expect((await accountRepository.calculateTotalReceived(account.id)).toNumber()).toBe(1_000);
    expect((await accountRepository.calculateBalance(account.id)).toNumber()).toBe(800);

    await postTransfer(createTestAccessToken(admin), {
      amount: 300,
      sourceAccountId: account.id.toString(),
      destinationAccountId: transferDestination.id.toString(),
    }).expect(201);

    expect((await accountRepository.calculateTotalSpent(account.id)).toNumber()).toBe(500);
    expect((await accountRepository.calculateBalance(account.id)).toNumber()).toBe(500);
  });
});
