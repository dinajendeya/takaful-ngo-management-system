import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  withTransaction: vi.fn(),
  createExpense: vi.fn(),
  createTransaction: vi.fn(),
  lockForPosting: vi.fn(),
  findAccountById: vi.fn(),
  calculateBalance: vi.fn(),
  calculateTotalReceived: vi.fn(),
  calculateTotalSpent: vi.fn(),
  recordAudit: vi.fn(),
}));

vi.mock("../../../../../src/modules/financial/expenses/expense.repository.js", () => ({
  withTransaction: mocks.withTransaction,
  create: mocks.createExpense,
}));
vi.mock("../../../../../src/modules/financial/transactions/transaction.repository.js", () => ({
  create: mocks.createTransaction,
}));
vi.mock("../../../../../src/modules/financial/accounts/account.repository.js", () => ({
  lockForPosting: mocks.lockForPosting,
  findById: mocks.findAccountById,
  calculateBalance: mocks.calculateBalance,
  calculateTotalReceived: mocks.calculateTotalReceived,
  calculateTotalSpent: mocks.calculateTotalSpent,
}));
vi.mock("../../../../../src/common/utils/audit.js", () => ({
  recordAudit: mocks.recordAudit,
}));

import * as expenseService from "../../../../../src/modules/financial/expenses/expense.service.js";
import { Prisma } from "../../../../../src/generated/prisma/client.js";
import {
  ExpenseCategoryEnum,
  UserRole,
} from "../../../../../src/generated/prisma/enums.js";
import { PrincipalType } from "../../../../../src/common/types/auth-user.js";

const admin = {
  sub: "10",
  principalType: PrincipalType.USER,
  role: UserRole.ADMIN,
};

const account = {
  id: 2n,
  currency: "USD",
  isActive: true,
};

const baseExpense = {
  category: ExpenseCategoryEnum.FUEL,
  amount: 200,
  financialAccountId: "2",
};

describe("create financial expense", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    mocks.withTransaction.mockImplementation(async (callback) => callback({} as never));
    mocks.findAccountById.mockResolvedValue(account);
    mocks.calculateBalance.mockResolvedValue(new Prisma.Decimal(1000));
    mocks.calculateTotalReceived.mockResolvedValue(new Prisma.Decimal(1000));
    mocks.calculateTotalSpent.mockResolvedValue(new Prisma.Decimal(0));
    mocks.createExpense.mockResolvedValue({ id: 30n, ...baseExpense });
    mocks.createTransaction.mockResolvedValue({ id: 40n, transactionType: "EXPENSE" });
  });

  it("rejects actors other than admins and finance managers", async () => {
    await expect(expenseService.create(baseExpense, {
      ...admin,
      role: UserRole.DISTRIBUTOR,
    })).rejects.toThrow("Forbidden");

    expect(mocks.withTransaction).not.toHaveBeenCalled();
  });

  it("requires a description for OTHER expenses", async () => {
    await expect(expenseService.create({
      ...baseExpense,
      category: ExpenseCategoryEnum.OTHER,
    }, admin)).rejects.toThrow("Description is required for OTHER expenses");

    expect(mocks.withTransaction).not.toHaveBeenCalled();
  });

  it("rejects expenses that exceed the ledger balance", async () => {
    mocks.calculateBalance.mockResolvedValue(new Prisma.Decimal(100));

    await expect(expenseService.create({
      ...baseExpense,
      amount: 200,
    }, admin)).rejects.toThrow("Insufficient funds");

    expect(mocks.createExpense).not.toHaveBeenCalled();
    expect(mocks.createTransaction).not.toHaveBeenCalled();
  });

  it("creates an expense and its linked ledger transaction", async () => {
    const result = await expenseService.create(baseExpense, admin);

    expect(mocks.lockForPosting).toHaveBeenCalledWith(2n, expect.anything());
    expect(mocks.createExpense).toHaveBeenCalledWith(
      expect.objectContaining({
        category: ExpenseCategoryEnum.FUEL,
        amount: 200,
        financialAccountId: 2n,
        createdById: 10n,
      }),
      expect.anything(),
    );
    expect(mocks.createTransaction).toHaveBeenCalledWith(
      expect.objectContaining({
        transactionType: "EXPENSE",
        amount: 200,
        currency: "USD",
        sourceAccountId: 2n,
        expenseCategoryId: 30n,
        createdById: 10n,
      }),
      expect.anything(),
    );
    expect(mocks.recordAudit).toHaveBeenCalledOnce();
    expect(result.financialTransaction).toEqual({ id: 40n, transactionType: "EXPENSE" });
  });
});
