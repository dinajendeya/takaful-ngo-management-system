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
import { createTransferSchema } from "../../../../../src/modules/financial/transactions/transaction.schema.js";
import * as transactionService from "../../../../../src/modules/financial/transactions/transaction.service.js";

const tx = {} as Prisma.TransactionClient;
const actor = {
  sub: "10",
  principalType: PrincipalType.USER,
  sessionVersion: 0,
  role: UserRole.ADMIN,
  branchId: null,
};

describe("createTransfer", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    mocks.transaction.mockImplementation((callback) => callback(tx));
    mocks.lockAccount.mockResolvedValue(undefined);
    mocks.findAccount.mockImplementation(async (id: bigint) => ({
      id,
      currency: "USD",
      isActive: true,
    }));
    mocks.calculateBalance.mockResolvedValue(new Prisma.Decimal(100));
    mocks.calculateReceived.mockResolvedValue(new Prisma.Decimal(100));
    mocks.calculateSpent.mockResolvedValue(new Prisma.Decimal(0));
    mocks.createTransaction.mockResolvedValue({ id: 20n });
  });

  it("validates distinct account IDs and creates an audited transfer", async () => {
    expect(createTransferSchema.safeParse({
      sourceAccountId: "1",
      destinationAccountId: "1",
      amount: 10,
    }).success).toBe(false);

    await transactionService.createTransfer({
      sourceAccountId: "1",
      destinationAccountId: "2",
      amount: 10,
    }, actor);

    expect(mocks.lockAccount.mock.calls.map(([id]) => id)).toEqual([1n, 2n]);
    expect(mocks.createTransaction).toHaveBeenCalledWith(
      expect.objectContaining({ transactionType: FinancialTransactionType.TRANSFER }),
      tx,
    );
    expect(mocks.recordAudit).toHaveBeenCalledWith(
      expect.objectContaining({ action: AuditAction.TRANSFER }),
      tx,
    );
  });

  it("rejects transfers between different currencies", async () => {
    mocks.findAccount.mockImplementation(async (id: bigint) => ({
      id,
      currency: id === 1n ? "USD" : "ILS",
      isActive: true,
    }));

    await expect(transactionService.createTransfer({
      sourceAccountId: "1",
      destinationAccountId: "2",
      amount: 10,
    }, actor)).rejects.toMatchObject({
      name: "AppError",
      message: "Source and destination accounts must use the same currency",
      statusCode: 400,
    } satisfies Partial<AppError>);
    expect(mocks.createTransaction).not.toHaveBeenCalled();
  });

  it("rejects transfers that exceed the source ledger balance", async () => {
    mocks.calculateBalance.mockResolvedValue(new Prisma.Decimal(5));

    await expect(transactionService.createTransfer({
      sourceAccountId: "1",
      destinationAccountId: "2",
      amount: 10,
    }, actor)).rejects.toMatchObject({
      name: "AppError",
      message: "Insufficient funds",
      statusCode: 400,
    } satisfies Partial<AppError>);
    expect(mocks.createTransaction).not.toHaveBeenCalled();
  });
});
