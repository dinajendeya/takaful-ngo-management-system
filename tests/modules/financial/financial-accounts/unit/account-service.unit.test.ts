import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  withTransaction: vi.fn(),
  findByNameAndCurrency: vi.fn(),
  createAccount: vi.fn(),
  calculateBalance: vi.fn(),
  calculateTotalReceived: vi.fn(),
  calculateTotalSpent: vi.fn(),
  recordAudit: vi.fn(),
}));

vi.mock("../../../../../src/lib/prisma.js", () => ({
  prisma: { $transaction: mocks.withTransaction },
}));
vi.mock("../../../../../src/modules/financial/accounts/account.repository.js", () => ({
  findByNameAndCurrency: mocks.findByNameAndCurrency,
  create: mocks.createAccount,
  calculateBalance: mocks.calculateBalance,
  calculateTotalReceived: mocks.calculateTotalReceived,
  calculateTotalSpent: mocks.calculateTotalSpent,
}));
vi.mock("../../../../../src/modules/financial/transactions/transaction.repository.js", () => ({
  hasAccountTransactions: vi.fn(),
}));
vi.mock("../../../../../src/common/utils/audit.js", () => ({
  recordAudit: mocks.recordAudit,
}));

import * as accountService from "../../../../../src/modules/financial/accounts/account.service.js";
import { Prisma } from "../../../../../src/generated/prisma/client.js";
import { PrincipalType } from "../../../../../src/common/types/auth-user.js";
import { UserRole } from "../../../../../src/generated/prisma/enums.js";

const financeManager = {
  sub: "10",
  principalType: PrincipalType.USER,
  role: UserRole.FINANCE_MANAGER,
};

describe("financial account service authorization", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    mocks.withTransaction.mockImplementation(async (callback) => callback({} as never));
    mocks.findByNameAndCurrency.mockResolvedValue(null);
    mocks.createAccount.mockResolvedValue({
      id: 2n,
      name: "Main",
      currency: "USD",
    });
    mocks.calculateBalance.mockResolvedValue(new Prisma.Decimal(0));
    mocks.calculateTotalReceived.mockResolvedValue(new Prisma.Decimal(0));
    mocks.calculateTotalSpent.mockResolvedValue(new Prisma.Decimal(0));
  });

  it("allows finance managers to create accounts", async () => {
    const account = await accountService.create({
      name: "Main",
      currency: "USD",
    }, financeManager);

    expect(account.id).toBe(2n);
    expect(mocks.createAccount).toHaveBeenCalledOnce();
  });

  it("rejects account creation by roles outside admin and finance manager", async () => {
    await expect(accountService.create(
      { name: "Main", currency: "USD" },
      { ...financeManager, role: UserRole.BRANCH_MANAGER },
    )).rejects.toThrow("Forbidden");

    expect(mocks.withTransaction).not.toHaveBeenCalled();
  });
});
