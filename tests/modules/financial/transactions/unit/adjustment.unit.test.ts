import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  transaction: vi.fn(),
  lockAccount: vi.fn(),
  findAccount: vi.fn(),
  calculateBalance: vi.fn(),
  calculateReceived: vi.fn(),
  calculateSpent: vi.fn(),
  createTransaction: vi.fn(),
  recordAudit: vi.fn(),
}));

vi.mock("../../../../../src/lib/prisma.js", () => ({
  prisma: { $transaction: mocks.transaction },
}));
vi.mock("../../../../../src/modules/financial/accounts/account.repository.js", () => ({
  lockForPosting: mocks.lockAccount,
  findById: mocks.findAccount,
  calculateBalance: mocks.calculateBalance,
  calculateTotalReceived: mocks.calculateReceived,
  calculateTotalSpent: mocks.calculateSpent,
}));
vi.mock("../../../../../src/modules/financial/transactions/transaction.repository.js", () => ({
  create: mocks.createTransaction,
}));
vi.mock("../../../../../src/modules/project/project-funds/fund.repository.js", () => ({
  touch: vi.fn(),
}));
vi.mock("../../../../../src/modules/project/projects/project.repository.js", () => ({}));
vi.mock("../../../../../src/common/utils/audit.js", () => ({
  recordAudit: mocks.recordAudit,
}));

import { Prisma } from "../../../../../src/generated/prisma/client.js";
import { PrincipalType } from "../../../../../src/common/types/auth-user.js";
import { AppError } from "../../../../../src/common/utils/AppError.js";
import { AuditAction, FinancialTransactionType, UserRole } from "../../../../../src/generated/prisma/enums.js";
import { createAdjustmentSchema } from "../../../../../src/modules/financial/transactions/transaction.schema.js";
import * as transactionService from "../../../../../src/modules/financial/transactions/transaction.service.js";

const tx = {} as Prisma.TransactionClient;
const actor = {
  sub: "10",
  principalType: PrincipalType.USER,
  sessionVersion: 0,
  role: UserRole.ADMIN,
  branchId: null,
};

describe("createAdjustment", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    mocks.transaction.mockImplementation((callback) => callback(tx));
    mocks.lockAccount.mockResolvedValue(undefined);
    mocks.findAccount.mockImplementation(async (id: bigint) => ({
      id,
      currency: "USD",
      isActive: true,
    }));
    mocks.calculateBalance
      .mockResolvedValueOnce(new Prisma.Decimal(0))
      .mockResolvedValueOnce(new Prisma.Decimal(25));
    mocks.calculateReceived.mockResolvedValue(new Prisma.Decimal(25));
    mocks.calculateSpent.mockResolvedValue(new Prisma.Decimal(0));
    mocks.createTransaction.mockResolvedValue({ id: 20n });
  });

  it("requires notes and creates a destination-only adjustment with an audit", async () => {
    expect(createAdjustmentSchema.safeParse({
      destinationAccountId: "1",
      amount: 25,
    }).success).toBe(false);

    await transactionService.createAdjustment({
      destinationAccountId: "1",
      amount: 25,
      notes: "Opening balance",
    }, actor);

    expect(mocks.lockAccount).toHaveBeenCalledWith(1n, tx);
    expect(mocks.createTransaction).toHaveBeenCalledWith(
      expect.objectContaining({
        transactionType: FinancialTransactionType.ADJUSTMENT,
        destinationAccountId: 1n,
      }),
      tx,
    );
    expect(mocks.createTransaction.mock.calls[0]?.[0]).not.toHaveProperty("sourceAccountId");
    expect(mocks.recordAudit).toHaveBeenCalledWith(
      expect.objectContaining({ action: AuditAction.ADJUSTMENT }),
      tx,
    );
  });

  it("rejects adjustments to inactive destination accounts", async () => {
    mocks.findAccount.mockResolvedValue({ id: 1n, currency: "USD", isActive: false });

    await expect(transactionService.createAdjustment({
      destinationAccountId: "1",
      amount: 25,
      notes: "Opening balance",
    }, actor)).rejects.toMatchObject({
      name: "AppError",
      message: "Destination financial account is inactive",
      statusCode: 400,
    } satisfies Partial<AppError>);
    expect(mocks.createTransaction).not.toHaveBeenCalled();
  });
});
