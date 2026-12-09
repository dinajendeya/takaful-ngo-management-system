import { describe, expect, it } from "vitest";
import request from "supertest";
import app from "../../../../../src/app.js";
import {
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

const isHttpResponse = (
  value: unknown,
): value is { status: number; body: { success?: unknown; message?: unknown } } =>
  typeof value === "object"
  && value !== null
  && "status" in value
  && typeof value.status === "number"
  && "body" in value
  && typeof value.body === "object"
  && value.body !== null;

describe("project expense concurrency", () => {
  it("allows exactly one of two $80 expenses against a $100 project fund", async () => {
    const admin = await createTestUser({ role: UserRole.ADMIN });
    const account = await createTestFinancialAccount({ currency: "USD" });
    const project = await createTestProject(admin.id);
    await createTestFinancialTransaction(admin.id, {
      transactionType: FinancialTransactionType.DONATION,
      amount: 100,
      currency: "USD",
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
    expect((await projectFundRepository.calculateBalance(fund.id)).toNumber()).toBe(100);

    const token = `Bearer ${createTestAccessToken(admin)}`;
    const results = await Promise.allSettled(
      Array.from({ length: 2 }, () =>
        request(app)
          .post("/api/project-expenses")
          .set("Authorization", token)
          .send({
            projectFundId: fund.id.toString(),
            category: ProjectExpenseCategory.OTHER,
            amount: 80,
            description: "Concurrent project expense",
          })
          .then((response) => response.status === 201 ? response : Promise.reject(response)),
      ),
    );

    const successes = results.filter((result) => result.status === "fulfilled");
    const failures = results.filter(
      (result): result is PromiseRejectedResult => result.status === "rejected",
    );
    expect(successes).toHaveLength(1);
    expect(failures).toHaveLength(1);
    const failedResponse = failures[0]?.reason;
    expect(isHttpResponse(failedResponse)).toBe(true);
    if (!isHttpResponse(failedResponse)) return;
    expect(failedResponse.status).toBe(400);
    expect(failedResponse.body).toEqual({
      success: false,
      message: "Project fund has insufficient allocated funds (USD)",
    });

    expect((await projectFundRepository.calculateBalance(fund.id)).toNumber()).toBe(20);
    expect((await accountRepository.calculateBalance(account.id)).toNumber()).toBe(20);
    await expect(prisma.projectExpense.count({
      where: { projectFundId: fund.id },
    })).resolves.toBe(1);
    await expect(prisma.financialTransaction.count({
      where: {
        projectFundId: fund.id,
        transactionType: FinancialTransactionType.PROJECT_EXPENSE,
      },
    })).resolves.toBe(1);
  }, 30_000);
});
