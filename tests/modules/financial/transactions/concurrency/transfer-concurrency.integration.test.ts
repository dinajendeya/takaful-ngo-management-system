import { randomUUID } from "node:crypto";
import { describe, expect, it } from "vitest";
import request from "supertest";
import app from "../../../../../src/app.js";
import {
  FinancialTransactionType,
  UserRole,
} from "../../../../../src/generated/prisma/enums.js";
import * as accountRepository from "../../../../../src/modules/financial/accounts/account.repository.js";
import { prisma } from "../../../../../src/lib/prisma.js";
import { createTestAccessToken, createTestUser } from "../../../../builders/user.builder.js";

describe("financial transfer concurrency", () => {
  it("prevents two simultaneous transfers from double-spending an account", async () => {
    const admin = await createTestUser({ role: UserRole.ADMIN });
    const source = await prisma.financialAccount.create({
      data: { name: `Concurrent source ${randomUUID()}`, currency: "USD" },
    });
    const destination = await prisma.financialAccount.create({
      data: { name: `Concurrent destination ${randomUUID()}`, currency: "USD" },
    });
    await prisma.$transaction((tx) => tx.financialTransaction.create({
      data: {
        transactionType: FinancialTransactionType.DONATION,
        amount: 100,
        currency: "USD",
        destinationAccountId: source.id,
        createdById: admin.id,
      },
    }));

    const token = createTestAccessToken(admin);
    const transfer = () =>
      request(app)
        .post("/api/financial/transactions")
        .set("Authorization", `Bearer ${token}`)
        .send({
          transactionType: FinancialTransactionType.TRANSFER,
          amount: 80,
          sourceAccountId: source.id.toString(),
          destinationAccountId: destination.id.toString(),
        });
    const settled = await Promise.allSettled([transfer(), transfer()]);
    const responses = settled.map((result) => {
      if (result.status === "rejected") throw result.reason;
      return result.value;
    });
    const statuses = responses.map((response) => response.status);

    expect(statuses.filter((status) => status === 201)).toHaveLength(1);
    expect(statuses.filter((status) => status === 400)).toHaveLength(1);
    expect(responses.find((response) => response.status === 400)?.body)
      .toEqual({ success: false, message: "Insufficient funds" });
    expect((await accountRepository.calculateBalance(source.id)).toNumber()).toBe(20);
    expect((await accountRepository.calculateBalance(destination.id)).toNumber()).toBe(80);
    expect(await prisma.financialTransaction.count({
      where: { transactionType: FinancialTransactionType.TRANSFER },
    })).toBe(1);
  });
});
