import { describe, expect, it } from "vitest";
import request from "supertest";
import app from "../../../../../src/app.js";
import {
  AuditEntityType,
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

const expectApiError = (response: { body: unknown }) => {
  expect(response.body).toEqual({
    success: false,
    message: expect.any(String),
  });
};

describe("salary payment lifecycle", () => {
  it("generates payroll idempotently for active contracts", async () => {
    const admin = await createTestUser({ role: UserRole.ADMIN });
    const userA = await createTestUser();
    const userB = await createTestUser();
    await createTestUserSalary(userA.id, admin.id, {
      baseAmount: 1_000,
      effectiveFrom: new Date("2024-01-01T00:00:00.000Z"),
    });
    await createTestUserSalary(userB.id, admin.id, {
      baseAmount: 2_000,
      effectiveFrom: new Date("2024-01-01T00:00:00.000Z"),
    });
    const token = `Bearer ${createTestAccessToken(admin)}`;

    const first = await request(app)
      .post("/api/salaries/payments/generate")
      .set("Authorization", token)
      .send({ month: 12, year: 2024 })
      .expect(201);
    expect(first.body.data).toMatchObject({
      eligibleContracts: 2,
      createdPayments: 2,
      skippedExistingPayments: 0,
    });

    const second = await request(app)
      .post("/api/salaries/payments/generate")
      .set("Authorization", token)
      .send({ month: 12, year: 2024 })
      .expect(201);
    expect(second.body.data).toMatchObject({
      eligibleContracts: 2,
      createdPayments: 0,
      skippedExistingPayments: 2,
    });
    expect(await prisma.salaryPayment.count({ where: { month: 12, year: 2024 } })).toBe(2);
    expect(await prisma.salaryPayment.count({
      where: { month: 12, year: 2024, status: SalaryStatus.PENDING },
    })).toBe(2);
  });

  it("allows HR to generate payroll and view pending payments only", async () => {
    const admin = await createTestUser({ role: UserRole.ADMIN });
    const hr = await createTestUser({ role: UserRole.HR });
    const employee = await createTestUser();
    const contract = await createTestUserSalary(employee.id, admin.id, {
      baseAmount: 1_000,
      effectiveFrom: new Date("2024-01-01T00:00:00.000Z"),
    });

    const generated = await request(app)
      .post("/api/salaries/payments/generate")
      .set("Authorization", `Bearer ${createTestAccessToken(hr)}`)
      .send({ month: 12, year: 2024 })
      .expect(201);
    expect(generated.body).toMatchObject({
      success: true,
      data: { eligibleContracts: 1, createdPayments: 1, skippedExistingPayments: 0 },
    });

    const pending = await request(app)
      .get("/api/salaries/payments?status=PENDING")
      .set("Authorization", `Bearer ${createTestAccessToken(hr)}`)
      .expect(200);
    expect(pending.body.data).toHaveLength(1);
    expect(pending.body.data[0]).toMatchObject({
      userSalaryId: contract.id.toString(),
      status: SalaryStatus.PENDING,
    });

    const paidPayment = await createTestSalaryPayment(contract.id, admin.id, {
      month: 11,
      year: 2024,
      status: SalaryStatus.PAID,
      paidAt: new Date("2024-11-30T12:00:00.000Z"),
    });
    const paidFiltered = await request(app)
      .get("/api/salaries/payments?status=PAID")
      .set("Authorization", `Bearer ${createTestAccessToken(hr)}`)
      .expect(403);
    expect(paidFiltered.body).toEqual({
      success: false,
      message: "HR can only view pending salary payments",
    });

    const pendingIndividual = await request(app)
      .get(`/api/salaries/payments/${pending.body.data[0].id}`)
      .set("Authorization", `Bearer ${createTestAccessToken(hr)}`)
      .expect(200);
    expect(pendingIndividual.body.data.status).toBe(SalaryStatus.PENDING);

    const paidIndividual = await request(app)
      .get(`/api/salaries/payments/${paidPayment.id}`)
      .set("Authorization", `Bearer ${createTestAccessToken(hr)}`)
      .expect(403);
    expect(paidIndividual.body).toEqual({
      success: false,
      message: "HR can only view pending salary payments",
    });
  });

  it("pays salary once, deducts the ledger balance, and records the payment audit", async () => {
    const admin = await createTestUser({ role: UserRole.ADMIN });
    const financeManager = await createTestUser({ role: UserRole.FINANCE_MANAGER });
    const employee = await createTestUser();
    const account = await createTestFinancialAccount({ currency: "USD" });
    await createTestFinancialTransaction(admin.id, {
      transactionType: FinancialTransactionType.DONATION,
      amount: 10_000,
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
      month: 12,
      year: 2024,
    });

    const response = await request(app)
      .patch(`/api/salaries/payments/${payment.id}/pay`)
      .set("Authorization", `Bearer ${createTestAccessToken(financeManager)}`)
      .send({ financialAccountId: account.id.toString() })
      .expect(200);

    expect(response.body.data.status).toBe(SalaryStatus.PAID);
    expect(response.body.data.paidAt).toEqual(expect.any(String));
    expect((await accountRepository.calculateBalance(account.id)).toNumber()).toBe(9_000);
    const transaction = await prisma.financialTransaction.findUniqueOrThrow({
      where: { salaryPaymentId: payment.id },
    });
    expect(transaction.transactionType).toBe(FinancialTransactionType.SALARY);
    expect(transaction.amount.toNumber()).toBe(1_000);

    const audit = await prisma.auditLog.findFirstOrThrow({
      where: {
        entityType: AuditEntityType.SALARY,
        entityId: payment.id,
        userId: financeManager.id,
      },
    });
    expect(audit.oldValues).toMatchObject({
      salaryPayment: { status: SalaryStatus.PENDING },
      financialTransaction: null,
    });
    expect(audit.newValues).toMatchObject({
      salaryPayment: { status: SalaryStatus.PAID },
      financialTransaction: { transactionType: FinancialTransactionType.SALARY },
    });
  });

  it("applies payment status, period, and user filters individually and together", async () => {
    const admin = await createTestUser({ role: UserRole.ADMIN });
    const userA = await createTestUser();
    const userB = await createTestUser();
    const contractA = await createTestUserSalary(userA.id, admin.id);
    const secondContractA = await createTestUserSalary(userA.id, admin.id);
    const contractB = await createTestUserSalary(userB.id, admin.id);
    await createTestSalaryPayment(contractA.id, admin.id, { status: SalaryStatus.PENDING });
    await createTestSalaryPayment(secondContractA.id, admin.id, {
      status: SalaryStatus.PAID,
      paidAt: new Date("2024-12-31T12:00:00.000Z"),
    });
    await createTestSalaryPayment(contractB.id, admin.id, { month: 11 });
    await createTestSalaryPayment(contractB.id, admin.id, { month: 12 });
    const token = `Bearer ${createTestAccessToken(admin)}`;

    const filteredCounts = await Promise.all([
      request(app).get("/api/salaries/payments?status=PENDING").set("Authorization", token).expect(200),
      request(app).get("/api/salaries/payments?month=12").set("Authorization", token).expect(200),
      request(app).get("/api/salaries/payments?year=2024").set("Authorization", token).expect(200),
      request(app).get(`/api/salaries/payments?userId=${userA.id}`).set("Authorization", token).expect(200),
      request(app)
        .get(`/api/salaries/payments?status=PENDING&month=12&year=2024&userId=${userA.id}`)
        .set("Authorization", token)
        .expect(200),
    ]);

    expect(filteredCounts.map((response) => response.body.data.length)).toEqual([3, 3, 4, 2, 1]);
  });

  it("restricts payroll and payment endpoints to administrators and finance managers", async () => {
    const admin = await createTestUser({ role: UserRole.ADMIN });
    const employee = await createTestUser();
    const distributor = await createTestUser({ role: UserRole.DISTRIBUTOR });
    const hr = await createTestUser({ role: UserRole.HR });
    const contract = await createTestUserSalary(employee.id, admin.id);
    const payment = await createTestSalaryPayment(contract.id, admin.id);
    const response = await request(app)
      .post("/api/salaries/payments/generate")
      .set("Authorization", `Bearer ${createTestAccessToken(distributor)}`)
      .send({ month: 12, year: 2024 })
      .expect(403);
    expectApiError(response);

    const payResponse = await request(app)
      .patch(`/api/salaries/payments/${payment.id}/pay`)
      .set("Authorization", `Bearer ${createTestAccessToken(distributor)}`)
      .send({ financialAccountId: "1" })
      .expect(403);
    expectApiError(payResponse);

    const hrPayResponse = await request(app)
      .patch(`/api/salaries/payments/${payment.id}/pay`)
      .set("Authorization", `Bearer ${createTestAccessToken(hr)}`)
      .send({ financialAccountId: "1" })
      .expect(403);
    expect(hrPayResponse.body).toEqual({
      success: false,
      message: "Forbidden",
    });
  });
});
