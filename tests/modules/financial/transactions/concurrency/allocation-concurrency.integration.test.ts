import { randomUUID } from "node:crypto";
import { describe, expect, it } from "vitest";
import request from "supertest";
import app from "../../../../../src/app.js";
import {
  FinancialTransactionType,
  UserRole,
} from "../../../../../src/generated/prisma/enums.js";
import * as accountRepository from "../../../../../src/modules/financial/accounts/account.repository.js";
import * as projectFundRepository from "../../../../../src/modules/project/project-funds/fund.repository.js";
import { prisma } from "../../../../../src/lib/prisma.js";
import { createTestProject } from "../../../../builders/project.builder.js";
import { createTestAccessToken, createTestUser } from "../../../../builders/user.builder.js";

describe("financial allocation concurrency", () => {
  it("prevents two simultaneous allocations from over-allocating a project fund", async () => {
    const admin = await createTestUser({ role: UserRole.ADMIN });
    const account = await prisma.financialAccount.create({
      data: { name: `Concurrent allocation ${randomUUID()}`, currency: "USD" },
    });
    const project = await createTestProject(admin.id);
    await prisma.$transaction((tx) => tx.financialTransaction.create({
      data: {
        transactionType: FinancialTransactionType.DONATION,
        amount: 100,
        currency: "USD",
        destinationAccountId: account.id,
        createdById: admin.id,
      },
    }));

    const token = createTestAccessToken(admin);
    const allocate = () =>
      request(app)
        .post("/api/financial/transactions")
        .set("Authorization", `Bearer ${token}`)
        .send({
          transactionType: FinancialTransactionType.ALLOCATION,
          amount: 80,
          sourceAccountId: account.id.toString(),
          projectId: project.id.toString(),
        });
    const settled = await Promise.allSettled([allocate(), allocate()]);
    const responses = settled.map((result) => {
      if (result.status === "rejected") throw result.reason;
      return result.value;
    });
    const statuses = responses.map((response) => response.status);

    expect(statuses.filter((status) => status === 201)).toHaveLength(1);
    expect(statuses.filter((status) => status === 400)).toHaveLength(1);
    expect(responses.find((response) => response.status === 400)?.body)
      .toEqual({ success: false, message: "Insufficient funds" });

    const fund = await prisma.projectFund.findUniqueOrThrow({
      where: {
        projectId_financialAccountId: {
          projectId: project.id,
          financialAccountId: account.id,
        },
      },
    });
    expect((await accountRepository.calculateBalance(account.id)).toNumber()).toBe(100);
    expect((await projectFundRepository.calculateBalance(fund.id)).toNumber()).toBe(80);
    expect(await prisma.financialTransaction.count({
      where: {
        transactionType: FinancialTransactionType.ALLOCATION,
        projectFundId: fund.id,
      },
    })).toBe(1);
  });
});
