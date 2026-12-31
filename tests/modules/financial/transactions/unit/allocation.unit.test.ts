import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  transaction: vi.fn(),
  lockAccount: vi.fn(),
  findAccount: vi.fn(),
  calculateBalance: vi.fn(),
  calculateAvailable: vi.fn(),
  calculateReceived: vi.fn(),
  calculateSpent: vi.fn(),
  findProject: vi.fn(),
  findExistingFund: vi.fn(),
  upsertFund: vi.fn(),
  lockFund: vi.fn(),
  findFund: vi.fn(),
  calculateFundBalance: vi.fn(),
  calculateFundReceived: vi.fn(),
  calculateFundSpent: vi.fn(),
  touchFund: vi.fn(),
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
  calculateAvailableForAllocation: mocks.calculateAvailable,
  calculateTotalReceived: mocks.calculateReceived,
  calculateTotalSpent: mocks.calculateSpent,
}));
vi.mock("../../../../../src/modules/financial/transactions/transaction.repository.js", () => ({
  create: mocks.createTransaction,
}));
vi.mock("../../../../../src/modules/project/project-funds/fund.repository.js", () => ({
  findByProjectFinancialAccount: mocks.findExistingFund,
  upsertForDonation: mocks.upsertFund,
  lockForPosting: mocks.lockFund,
  findById: mocks.findFund,
  calculateBalance: mocks.calculateFundBalance,
  calculateTotalReceived: mocks.calculateFundReceived,
  calculateTotalSpent: mocks.calculateFundSpent,
  touch: mocks.touchFund,
}));
vi.mock("../../../../../src/modules/project/projects/project.repository.js", () => ({
  findById: mocks.findProject,
}));
vi.mock("../../../../../src/common/utils/audit.js", () => ({
  recordAudit: mocks.recordAudit,
}));

import { Prisma } from "../../../../../src/generated/prisma/client.js";
import { PrincipalType } from "../../../../../src/common/types/auth-user.js";
import { AppError } from "../../../../../src/common/utils/AppError.js";
import { AuditAction, FinancialTransactionType, UserRole } from "../../../../../src/generated/prisma/enums.js";
import * as transactionService from "../../../../../src/modules/financial/transactions/transaction.service.js";

const tx = {} as Prisma.TransactionClient;
const actor = {
  sub: "10",
  principalType: PrincipalType.USER,
  sessionVersion: 0,
  role: UserRole.ADMIN,
  branchId: null,
};

describe("createAllocation", () => {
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
    mocks.calculateAvailable.mockResolvedValue(new Prisma.Decimal(100));
    mocks.calculateReceived.mockResolvedValue(new Prisma.Decimal(100));
    mocks.calculateSpent.mockResolvedValue(new Prisma.Decimal(0));
    mocks.findProject.mockResolvedValue({ id: 3n });
    mocks.findExistingFund.mockResolvedValue(null);
    mocks.upsertFund.mockResolvedValue({ id: 30n });
    mocks.lockFund.mockResolvedValue(undefined);
    mocks.findFund.mockResolvedValue({ id: 30n });
    mocks.calculateFundBalance.mockResolvedValue(new Prisma.Decimal(0));
    mocks.calculateFundReceived.mockResolvedValue(new Prisma.Decimal(0));
    mocks.calculateFundSpent.mockResolvedValue(new Prisma.Decimal(0));
    mocks.createTransaction.mockResolvedValue({ id: 20n });
  });

  it("creates the project fund and records the allocation as a processing audit", async () => {
    await transactionService.createAllocation({
      sourceAccountId: "1",
      projectId: "3",
      amount: 50,
    }, actor);

    expect(mocks.upsertFund).toHaveBeenCalledWith(3n, 1n, tx);
    expect(mocks.createTransaction).toHaveBeenCalledWith(
      expect.objectContaining({
        transactionType: FinancialTransactionType.ALLOCATION,
        projectFundId: 30n,
      }),
      tx,
    );
    expect(mocks.recordAudit).toHaveBeenCalledWith(
      expect.objectContaining({ action: AuditAction.PROCESS }),
      tx,
    );
  });

  it("rejects allocations above the available account balance", async () => {
    mocks.calculateAvailable.mockResolvedValue(new Prisma.Decimal(5));

    await expect(transactionService.createAllocation({
      sourceAccountId: "1",
      projectId: "3",
      amount: 10,
    }, actor)).rejects.toMatchObject({
      name: "AppError",
      message: "Insufficient funds",
      statusCode: 400,
    } satisfies Partial<AppError>);
    expect(mocks.upsertFund).not.toHaveBeenCalled();
    expect(mocks.createTransaction).not.toHaveBeenCalled();
  });
});
