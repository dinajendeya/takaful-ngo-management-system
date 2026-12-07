import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  withTransaction: vi.fn(),
  lockForPosting: vi.fn(),
  findAccountById: vi.fn(),
  calculateBalance: vi.fn(),
  createTransaction: vi.fn(),
  findProject: vi.fn(),
  recordAudit: vi.fn(),
}));

vi.mock("../../../../../src/lib/prisma.js", () => ({
  prisma: { $transaction: mocks.withTransaction },
}));
vi.mock("../../../../../src/modules/financial/accounts/account.repository.js", () => ({
  lockForPosting: mocks.lockForPosting,
  findById: mocks.findAccountById,
  calculateBalance: mocks.calculateBalance,
  calculateAvailableForAllocation: vi.fn(),
  calculateTotalReceived: vi.fn(),
  calculateTotalSpent: vi.fn(),
}));
vi.mock("../../../../../src/modules/financial/transactions/transaction.repository.js", () => ({
  create: mocks.createTransaction,
}));
vi.mock("../../../../../src/modules/project/project-funds/fund.repository.js", () => ({
  findByProjectFinancialAccount: vi.fn(),
  upsertForDonation: vi.fn(),
  lockForPosting: vi.fn(),
  findById: vi.fn(),
  calculateBalance: vi.fn(),
  calculateTotalReceived: vi.fn(),
  calculateTotalSpent: vi.fn(),
  touch: vi.fn(),
}));
vi.mock("../../../../../src/modules/project/projects/project.repository.js", () => ({
  findById: mocks.findProject,
}));
vi.mock("../../../../../src/common/utils/audit.js", () => ({
  recordAudit: mocks.recordAudit,
}));

import * as transactionService from "../../../../../src/modules/financial/transactions/transaction.service.js";
import { createTransactionSchema } from "../../../../../src/modules/financial/transactions/transaction.schema.js";
import type { CreateTransactionDto } from "../../../../../src/modules/financial/transactions/transaction.type.js";
import { PrincipalType } from "../../../../../src/common/types/auth-user.js";
import { FinancialTransactionType, UserRole } from "../../../../../src/generated/prisma/enums.js";

const admin = {
  sub: "10",
  principalType: PrincipalType.USER,
  role: UserRole.ADMIN,
};

describe("financial transaction validation", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    mocks.withTransaction.mockImplementation(async (callback) => callback({} as never));
    mocks.lockForPosting.mockResolvedValue(undefined);
    mocks.findAccountById.mockImplementation(async (id: bigint) => ({
      id,
      currency: id === 1n ? "USD" : "ILS",
      isActive: true,
    }));
  });

  it.each([
    FinancialTransactionType.DONATION,
    FinancialTransactionType.EXPENSE,
  ])("rejects %s through the generic transaction service", async (transactionType) => {
    const data = {
      transactionType,
      amount: 100,
      sourceAccountId: "1",
    } as unknown as CreateTransactionDto;

    await expect(transactionService.create(data, admin))
      .rejects.toThrow(`${transactionType} transactions must be created by their dedicated module`);
    expect(mocks.withTransaction).not.toHaveBeenCalled();
  });

  it("rejects a transfer whose source and destination account IDs match", () => {
    const result = createTransactionSchema.safeParse({
      transactionType: FinancialTransactionType.TRANSFER,
      amount: 100,
      sourceAccountId: "1",
      destinationAccountId: "1",
    });

    expect(result.success).toBe(false);
  });

  it("rejects transfers between accounts with different currencies", async () => {
    await expect(transactionService.create({
      transactionType: FinancialTransactionType.TRANSFER,
      amount: 100,
      sourceAccountId: "1",
      destinationAccountId: "2",
    }, admin)).rejects.toThrow("Source and destination accounts must use the same currency");

    expect(mocks.createTransaction).not.toHaveBeenCalled();
  });
});
