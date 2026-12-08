import { randomUUID } from "node:crypto";
import { describe, expect, it } from "vitest";
import request from "supertest";
import app from "../../../../../src/app.js";
import {
  ExpenseCategoryEnum,
  FinancialTransactionType,
  UserRole,
} from "../../../../../src/generated/prisma/enums.js";
import * as accountRepository from "../../../../../src/modules/financial/accounts/account.repository.js";
import { prisma } from "../../../../../src/lib/prisma.js";
import { createTestAccessToken, createTestUser } from "../../../../builders/user.builder.js";

describe("financial expense concurrency", () => {
  it("allows only one of two simultaneous expenses to spend the remaining balance", async () => {
    const admin = await createTestUser({ role: UserRole.ADMIN });
    const account = await prisma.financialAccount.create({
      data: { name: `Concurrent expense ${randomUUID()}`, currency: "USD" },
    });
    await prisma.$transaction((tx) => tx.financialTransaction.create({
      data: {
        transactionType: FinancialTransactionType.DONATION,
        amount: 100,
        currency: "USD",
        destinationAccountId: account.id,
        createdById: admin.id,
      },
    }));

    const createExpense = () =>
      request(app)
        .post("/api/financial/expenses")
        .set("Authorization", `Bearer ${createTestAccessToken(admin)}`)
        .send({
          category: ExpenseCategoryEnum.FUEL,
          amount: 100,
          financialAccountId: account.id.toString(),
        });
    const settled = await Promise.allSettled([createExpense(), createExpense()]);
    const responses = settled.map((result) => {
      if (result.status === "rejected") throw result.reason;
      return result.value;
    });
    const statuses = responses.map((response) => response.status);

    expect(statuses.filter((status) => status === 201)).toHaveLength(1);
    expect(statuses.filter((status) => status === 400)).toHaveLength(1);
    expect(responses.find((response) => response.status === 400)?.body)
      .toEqual({ success: false, message: "Insufficient funds" });
    expect((await accountRepository.calculateBalance(account.id)).toNumber()).toBe(0);
    expect(await prisma.expense.count({ where: { financialAccountId: account.id } })).toBe(1);
  });
});
