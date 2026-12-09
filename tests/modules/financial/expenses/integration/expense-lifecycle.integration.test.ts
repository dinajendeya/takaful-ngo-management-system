import { describe, expect, it } from "vitest";
import { randomUUID } from "node:crypto";
import request from "supertest";
import app from "../../../../../src/app.js";
import { ExpenseCategoryEnum, FinancialTransactionType, UserRole } from "../../../../../src/generated/prisma/enums.js";
import { prisma } from "../../../../../src/lib/prisma.js";
import { createTestAccessToken, createTestUser } from "../../../../builders/user.builder.js";
import * as accountRepository from "../../../../../src/modules/financial/accounts/account.repository.js";

const createFundedAccount = async (
  createdById: bigint,
  options: { balance?: number; currency?: string } = {},
) => {
  const account = await prisma.financialAccount.create({
    data: {
      name: `Expense account ${randomUUID()}`,
      currency: options.currency ?? "USD",
    },
  });
  await prisma.financialTransaction.create({
    data: {
      transactionType: FinancialTransactionType.DONATION,
      amount: options.balance ?? 1000,
      currency: account.currency,
      destinationAccountId: account.id,
      createdById,
    },
  });
  return account;
};

const postExpense = (
  token: string,
  financialAccountId: bigint,
  data: {
    category: ExpenseCategoryEnum;
    amount: number;
    description?: string;
  },
) =>
  request(app)
    .post("/api/financial/expenses")
    .set("Authorization", `Bearer ${token}`)
    .send({ ...data, financialAccountId: financialAccountId.toString() });

describe("financial expense lifecycle", () => {
  it("creates an expense and ledger transaction atomically and updates the derived balance", async () => {
    const user = await createTestUser({ role: UserRole.ADMIN });
    const account = await createFundedAccount(user.id);
    const response = await postExpense(
      createTestAccessToken(user),
      account.id,
      { category: ExpenseCategoryEnum.FUEL, amount: 200 },
    ).expect(201);
    const expenseId = BigInt(response.body.data.id);

    const expense = await prisma.expense.findUnique({ where: { id: expenseId } });
    const transaction = await prisma.financialTransaction.findUnique({
      where: { expenseCategoryId: expenseId },
    });

    expect(expense).toMatchObject({
      category: ExpenseCategoryEnum.FUEL,
      financialAccountId: account.id,
      createdById: user.id,
    });
    expect(transaction).toMatchObject({
      transactionType: FinancialTransactionType.EXPENSE,
      sourceAccountId: account.id,
      expenseCategoryId: expenseId,
    });
    expect(transaction?.amount.toNumber()).toBe(200);
    expect((await accountRepository.calculateBalance(account.id)).toNumber()).toBe(800);
  });

  it("rejects OTHER without a description", async () => {
    const user = await createTestUser({ role: UserRole.ADMIN });
    const account = await createFundedAccount(user.id);

    const response = await postExpense(
      createTestAccessToken(user),
      account.id,
      { category: ExpenseCategoryEnum.OTHER, amount: 20 },
    ).expect(400);

    expect(response.body).toMatchObject({
      success: false,
      message: "validation failed",
    });
    expect(response.body.errors).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ field: "description" }),
      ]),
    );
  });

  it("denies expense creation to roles outside admin and finance manager", async () => {
    const distributor = await createTestUser({ role: UserRole.DISTRIBUTOR });
    const response = await postExpense(
      createTestAccessToken(distributor),
      1n,
      { category: ExpenseCategoryEnum.FUEL, amount: 20 },
    ).expect(403);

    expect(response.body).toEqual({ success: false, message: "Forbidden" });
  });

  it("rejects an expense greater than the available account balance", async () => {
    const user = await createTestUser({ role: UserRole.FINANCE_MANAGER });
    const account = await createFundedAccount(user.id);

    const response = await postExpense(
      createTestAccessToken(user),
      account.id,
      { category: ExpenseCategoryEnum.FUEL, amount: 2000 },
    ).expect(400);

    expect(response.body).toEqual({ success: false, message: "Insufficient funds" });
    expect(await prisma.expense.count()).toBe(0);
  });

  it("does not expose expense update or delete routes", async () => {
    const user = await createTestUser({ role: UserRole.ADMIN });
    const token = createTestAccessToken(user);

    await request(app)
      .patch("/api/financial/expenses/1")
      .set("Authorization", `Bearer ${token}`)
      .send({ category: ExpenseCategoryEnum.FUEL })
      .expect(404);
    await request(app)
      .delete("/api/financial/expenses/1")
      .set("Authorization", `Bearer ${token}`)
      .expect(404);
  });

  it("filters expenses and supports amount/date sorting with combined filters", async () => {
    const admin = await createTestUser({ role: UserRole.ADMIN });
    const secondUser = await createTestUser({ role: UserRole.FINANCE_MANAGER });
    const usdAccount = await createFundedAccount(admin.id, { balance: 5000, currency: "USD" });
    const ilsAccount = await createFundedAccount(admin.id, { balance: 5000, currency: "ILS" });
    const adminToken = createTestAccessToken(admin);

    const rentResponse = await postExpense(adminToken, usdAccount.id, {
      category: ExpenseCategoryEnum.RENT,
      amount: 300,
    }).expect(201);
    const fuelResponse = await postExpense(adminToken, ilsAccount.id, {
      category: ExpenseCategoryEnum.FUEL,
      amount: 100,
    }).expect(201);
    const maintenanceResponse = await postExpense(createTestAccessToken(secondUser), usdAccount.id, {
      category: ExpenseCategoryEnum.MAINTENANCE,
      amount: 250,
    }).expect(201);

    const filtered = await request(app)
      .get("/api/financial/expenses")
      .set("Authorization", `Bearer ${adminToken}`)
      .query({
        category: ExpenseCategoryEnum.RENT,
        financialAccountId: usdAccount.id.toString(),
        createdById: admin.id.toString(),
        currency: "USD",
        after: new Date(Date.now() - 60_000).toISOString(),
        sortBy: "amount",
        sortOrder: "desc",
      })
      .expect(200);
    expect(filtered.body.data).toHaveLength(1);
    expect(filtered.body.data[0].id).toBe(rentResponse.body.data.id);

    const byAmount = await request(app)
      .get("/api/financial/expenses")
      .set("Authorization", `Bearer ${adminToken}`)
      .query({ sortBy: "amount", sortOrder: "asc" })
      .expect(200);
    expect(byAmount.body.data.map((expense: { amount: string }) => Number(expense.amount)))
      .toEqual([100, 250, 300]);

    const byDate = await request(app)
      .get("/api/financial/expenses")
      .set("Authorization", `Bearer ${adminToken}`)
      .query({ sortBy: "createdAt", sortOrder: "asc" })
      .expect(200);
    const sortedDates = byDate.body.data.map((expense: { createdAt: string }) =>
      new Date(expense.createdAt).getTime());
    expect(sortedDates).toEqual([...sortedDates].sort((a, b) => a - b));
    expect(byDate.body.data.map((expense: { id: string }) => expense.id).sort())
      .toEqual([
        rentResponse.body.data.id,
        fuelResponse.body.data.id,
        maintenanceResponse.body.data.id,
      ].sort());

    const byCreator = await request(app)
      .get("/api/financial/expenses")
      .set("Authorization", `Bearer ${adminToken}`)
      .query({ createdById: secondUser.id.toString() })
      .expect(200);
    expect(byCreator.body.data.map((expense: { id: string }) => expense.id))
      .toEqual([maintenanceResponse.body.data.id]);

    const byDateWindow = await request(app)
      .get("/api/financial/expenses")
      .set("Authorization", `Bearer ${adminToken}`)
      .query({
        after: new Date(Date.now() + 60_000).toISOString(),
        before: new Date(Date.now() + 120_000).toISOString(),
      })
      .expect(200);
    expect(byDateWindow.body.data).toEqual([]);
  });
});
