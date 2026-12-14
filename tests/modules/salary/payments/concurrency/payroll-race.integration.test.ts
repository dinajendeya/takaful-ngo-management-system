import { describe, expect, it } from "vitest";
import request from "supertest";
import app from "../../../../../src/app.js";
import {
  FinancialTransactionType,
  SalaryStatus,
  UserRole,
} from "../../../../../src/generated/prisma/enums.js";
import * as accountRepository from "../../../../../src/modules/financial/accounts/account.repository.js";
import { prisma } from "../../../../../src/lib/prisma.js";
import { createTestFinancialAccount } from "../../../../builders/financial-account.builder.js";
import { createTestFinancialTransaction } from "../../../../builders/financial-transaction.builder.js";
import { createTestSalaryPayment, createTestUserSalary } from "../../../../builders/salary.builder.js";
import { createTestAccessToken, createTestUser } from "../../../../builders/user.builder.js";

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

const runCompetingPayments = (token: string, paymentIds: bigint[], accountId: bigint) =>
  Promise.allSettled(
    paymentIds.map((paymentId) =>
      request(app)
        .patch(`/api/salaries/payments/${paymentId}/pay`)
        .set("Authorization", token)
        .send({ financialAccountId: accountId.toString() })
        .then((response) => response.status === 200 ? response : Promise.reject(response)),
    ),
  );

describe("payroll concurrency", () => {
  it("prevents paying one pending salary twice", async () => {
    const admin = await createTestUser({ role: UserRole.ADMIN });
    const employee = await createTestUser();
    const account = await createTestFinancialAccount({ currency: "USD" });
    await createTestFinancialTransaction(admin.id, {
      transactionType: FinancialTransactionType.DONATION,
      amount: 5_000,
      currency: "USD",
      destinationAccountId: account.id,
    });
    const contract = await createTestUserSalary(employee.id, admin.id, {
      baseAmount: 1_000,
      currency: "USD",
    });
    const payment = await createTestSalaryPayment(contract.id, admin.id, {
      baseAmount: 1_000,
      netAmount: 1_000,
      status: SalaryStatus.PENDING,
    });

    const results = await runCompetingPayments(
      `Bearer ${createTestAccessToken(admin)}`,
      [payment.id, payment.id],
      account.id,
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
      message: "Only pending salary payments can be paid",
    });

    expect((await accountRepository.calculateBalance(account.id)).toNumber()).toBe(4_000);
    expect(await prisma.financialTransaction.count({
      where: {
        transactionType: FinancialTransactionType.SALARY,
        salaryPaymentId: payment.id,
      },
    })).toBe(1);
    expect((await prisma.salaryPayment.findUniqueOrThrow({ where: { id: payment.id } })).status)
      .toBe(SalaryStatus.PAID);
  }, 30_000);

  it("serializes payments against a financial account with insufficient total funds", async () => {
    const admin = await createTestUser({ role: UserRole.ADMIN });
    const employeeA = await createTestUser();
    const employeeB = await createTestUser();
    const account = await createTestFinancialAccount({ currency: "USD" });
    await createTestFinancialTransaction(admin.id, {
      transactionType: FinancialTransactionType.DONATION,
      amount: 1_000,
      currency: "USD",
      destinationAccountId: account.id,
    });
    const contractA = await createTestUserSalary(employeeA.id, admin.id, {
      baseAmount: 800,
      currency: "USD",
    });
    const contractB = await createTestUserSalary(employeeB.id, admin.id, {
      baseAmount: 800,
      currency: "USD",
    });
    const paymentA = await createTestSalaryPayment(contractA.id, admin.id, {
      baseAmount: 800,
      netAmount: 800,
    });
    const paymentB = await createTestSalaryPayment(contractB.id, admin.id, {
      baseAmount: 800,
      netAmount: 800,
    });

    const results = await runCompetingPayments(
      `Bearer ${createTestAccessToken(admin)}`,
      [paymentA.id, paymentB.id],
      account.id,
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
      message: "Financial account has insufficient funds",
    });

    expect((await accountRepository.calculateBalance(account.id)).toNumber()).toBe(200);
    expect(await prisma.financialTransaction.count({
      where: {
        transactionType: FinancialTransactionType.SALARY,
        sourceAccountId: account.id,
      },
    })).toBe(1);
  }, 30_000);
});
