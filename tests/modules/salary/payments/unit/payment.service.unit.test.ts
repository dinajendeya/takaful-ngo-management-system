import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  withTransaction: vi.fn(),
  findActiveForPeriod: vi.fn(),
  createManyPending: vi.fn(),
  lockPayment: vi.fn(),
  findPaymentById: vi.fn(),
  createSalaryTransaction: vi.fn(),
  markPaid: vi.fn(),
  updateAmounts: vi.fn(),
  lockAccount: vi.fn(),
  findAccountById: vi.fn(),
  calculateBalance: vi.fn(),
  calculateTotalReceived: vi.fn(),
  calculateTotalSpent: vi.fn(),
  recordAudit: vi.fn(),
}));

vi.mock("../../../../../src/modules/salary/contracts/contract.repository.js", () => ({
  findActiveForPeriod: mocks.findActiveForPeriod,
}));
vi.mock("../../../../../src/modules/salary/payments/payment.repository.js", () => ({
  withTransaction: mocks.withTransaction,
  createManyPending: mocks.createManyPending,
  lockPayment: mocks.lockPayment,
  findById: mocks.findPaymentById,
  createSalaryTransaction: mocks.createSalaryTransaction,
  markPaid: mocks.markPaid,
  updateAmounts: mocks.updateAmounts,
}));
vi.mock("../../../../../src/modules/financial/accounts/account.repository.js", () => ({
  lockForPosting: mocks.lockAccount,
  findById: mocks.findAccountById,
  calculateBalance: mocks.calculateBalance,
  calculateTotalReceived: mocks.calculateTotalReceived,
  calculateTotalSpent: mocks.calculateTotalSpent,
}));
vi.mock("../../../../../src/common/utils/audit.js", () => ({
  recordAudit: mocks.recordAudit,
}));

import * as paymentService from "../../../../../src/modules/salary/payments/payment.service.js";
import { Prisma } from "../../../../../src/generated/prisma/client.js";
import { AuditAction, SalaryStatus } from "../../../../../src/generated/prisma/enums.js";
import { PrincipalType } from "../../../../../src/common/types/auth-user.js";
import { AppError } from "../../../../../src/common/utils/AppError.js";

const financeActor = {
  sub: "10",
  principalType: PrincipalType.USER,
  sessionVersion: 0,
};

const pendingPayment = {
  id: 5n,
  status: SalaryStatus.PENDING,
  baseAmount: new Prisma.Decimal(100),
  bonuses: new Prisma.Decimal(20),
  deductions: new Prisma.Decimal(5),
  userSalary: { currency: "USD" },
};

const account = { id: 7n, currency: "USD", isActive: true };

describe("salary payments", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    mocks.withTransaction.mockImplementation(async (callback) => callback({} as never));
    mocks.calculateTotalReceived.mockResolvedValue(new Prisma.Decimal(200));
    mocks.calculateTotalSpent.mockResolvedValue(new Prisma.Decimal(50));
    mocks.findAccountById.mockResolvedValue(account);
  });

  it("generates payroll for contracts overlapping the requested month and skips duplicates", async () => {
    mocks.findActiveForPeriod.mockResolvedValue([
      { id: 12n, baseAmount: new Prisma.Decimal(450) },
    ]);
    mocks.createManyPending.mockResolvedValue({ count: 0 });

    const result = await paymentService.generatePayroll({ month: 12, year: 2026 }, financeActor);

    expect(mocks.findActiveForPeriod).toHaveBeenCalledWith(
      new Date(Date.UTC(2026, 11, 1)),
      new Date(Date.UTC(2026, 11, 31)),
      expect.anything(),
    );
    expect(mocks.createManyPending).toHaveBeenCalledWith(
      [expect.objectContaining({
        userSalaryId: 12n,
        month: 12,
        year: 2026,
        netAmount: new Prisma.Decimal(450),
        createdById: 10n,
      })],
      expect.anything(),
    );
    expect(result).toMatchObject({
      eligibleContracts: 1,
      createdPayments: 0,
      skippedExistingPayments: 1,
    });
  });

  it("creates a linked salary transaction, pays the pending record, and audits snapshots", async () => {
    mocks.findPaymentById.mockResolvedValue(pendingPayment);
    mocks.calculateBalance.mockResolvedValue(new Prisma.Decimal(500));
    mocks.createSalaryTransaction.mockResolvedValue({ id: 20n });
    mocks.markPaid.mockResolvedValue({ ...pendingPayment, status: SalaryStatus.PAID });

    await paymentService.paySalary("5", { financialAccountId: "7" }, financeActor);

    const transactionData = mocks.createSalaryTransaction.mock.calls[0]?.[0];
    expect(transactionData).toBeDefined();
    expect(transactionData).toMatchObject({
      salaryPaymentId: 5n,
      sourceAccountId: 7n,
      currency: "USD",
      createdById: 10n,
    });
    expect(transactionData?.amount?.toString()).toBe("115");
    expect(mocks.markPaid).toHaveBeenCalledWith(
      5n,
      7n,
      expect.any(Prisma.Decimal),
      expect.any(Date),
      expect.anything(),
    );
    expect(mocks.recordAudit).toHaveBeenCalledWith(
      expect.objectContaining({ action: AuditAction.PAY_SALARY }),
      expect.anything(),
    );
  });

  it("calculates a pending payment net amount as base amount plus bonus less deduction", async () => {
    mocks.findPaymentById.mockResolvedValue(pendingPayment);
    mocks.updateAmounts.mockResolvedValue({
      ...pendingPayment,
      bonuses: new Prisma.Decimal(30),
      deductions: new Prisma.Decimal(10),
      netAmount: new Prisma.Decimal(120),
    });

    await paymentService.updatePendingPayment(
      "5",
      { bonuses: 30, deductions: 10 },
      financeActor,
    );

    expect(mocks.updateAmounts).toHaveBeenCalledWith(
      5n,
      {
        deductions: new Prisma.Decimal(10),
        bonuses: new Prisma.Decimal(30),
        netAmount: new Prisma.Decimal(120),
      },
      expect.anything(),
    );
  });

  it("rejects changing amounts when a payment is no longer pending", async () => {
    mocks.findPaymentById.mockResolvedValue({
      ...pendingPayment,
      status: SalaryStatus.PAID,
    });

    await expect(paymentService.updatePendingPayment(
      "5",
      { bonuses: 30 },
      financeActor,
    )).rejects.toMatchObject({
      name: "AppError",
      message: "Only pending salary payments can be updated",
      statusCode: 400,
    } satisfies Partial<AppError>);
  });

  it("rejects paying a payment that is no longer pending", async () => {
    mocks.findPaymentById.mockResolvedValue({
      ...pendingPayment,
      status: SalaryStatus.PAID,
    });

    await expect(paymentService.paySalary(
      "5",
      { financialAccountId: "7" },
      financeActor,
    )).rejects.toMatchObject({
      name: "AppError",
      message: "Only pending salary payments can be paid",
      statusCode: 400,
    } satisfies Partial<AppError>);
  });

  it("rejects salary payments when the financial account currency does not match", async () => {
    mocks.findPaymentById.mockResolvedValue(pendingPayment);
    mocks.findAccountById.mockResolvedValue({ ...account, currency: "ILS" });

    await expect(paymentService.paySalary(
      "5",
      { financialAccountId: "7" },
      financeActor,
    )).rejects.toMatchObject({
      name: "AppError",
      message: "Financial account currency must match the salary currency",
      statusCode: 400,
    } satisfies Partial<AppError>);

    expect(mocks.createSalaryTransaction).not.toHaveBeenCalled();
  });

  it("rejects salary payments when the account balance is insufficient", async () => {
    mocks.findPaymentById.mockResolvedValue(pendingPayment);
    mocks.calculateBalance.mockResolvedValue(new Prisma.Decimal(100));

    const error = await paymentService.paySalary(
      "5",
      { financialAccountId: "7" },
      financeActor,
    ).catch((caught: unknown) => caught);

    expect(error).toBeInstanceOf(AppError);
    expect(error).toMatchObject({
      message: "Financial account has insufficient funds",
      statusCode: 400,
    });

    expect(mocks.createSalaryTransaction).not.toHaveBeenCalled();
    expect(mocks.markPaid).not.toHaveBeenCalled();
    expect(mocks.recordAudit).not.toHaveBeenCalled();
  });
});
