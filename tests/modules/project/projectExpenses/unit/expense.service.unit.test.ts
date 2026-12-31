import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  transaction: vi.fn(),
  findForPosting: vi.fn(),
  lockForPosting: vi.fn(),
  calculateFundBalance: vi.fn(),
  calculateFundReceived: vi.fn(),
  calculateFundSpent: vi.fn(),
  touchFund: vi.fn(),
  lockAccount: vi.fn(),
  findAccount: vi.fn(),
  calculateAccountBalance: vi.fn(),
  calculateAccountReceived: vi.fn(),
  calculateAccountSpent: vi.fn(),
  lockProject: vi.fn(),
  createExpense: vi.fn(),
  findExpense: vi.fn(),
  createFinancialTransaction: vi.fn(),
  findFinancialTransaction: vi.fn(),
  recordAudit: vi.fn(),
}));

vi.mock("../../../../../src/lib/prisma.js", () => ({
  prisma: { $transaction: mocks.transaction },
}));

vi.mock("../../../../../src/modules/project/project-funds/fund.repository.js", () => ({
  findForPosting: mocks.findForPosting,
  lockForPosting: mocks.lockForPosting,
  calculateBalance: mocks.calculateFundBalance,
  calculateTotalReceived: mocks.calculateFundReceived,
  calculateTotalSpent: mocks.calculateFundSpent,
  touch: mocks.touchFund,
  findById: mocks.findForPosting,
}));

vi.mock("../../../../../src/modules/financial/accounts/account.repository.js", () => ({
  lockForPosting: mocks.lockAccount,
  findById: mocks.findAccount,
  calculateBalance: mocks.calculateAccountBalance,
  calculateTotalReceived: mocks.calculateAccountReceived,
  calculateTotalSpent: mocks.calculateAccountSpent,
}));

vi.mock("../../../../../src/modules/project/projects/project.repository.js", () => ({
  lockForFinancialPosting: mocks.lockProject,
}));

vi.mock("../../../../../src/modules/project/expenses/expense.repository.js", () => ({
  create: mocks.createExpense,
  findById: mocks.findExpense,
}));

vi.mock("../../../../../src/modules/financial/transactions/transaction.repository.js", () => ({
  create: mocks.createFinancialTransaction,
  findById: mocks.findFinancialTransaction,
}));

vi.mock("../../../../../src/common/utils/audit.js", () => ({
  recordAudit: mocks.recordAudit,
}));

import { Prisma } from "../../../../../src/generated/prisma/client.js";
import { PrincipalType } from "../../../../../src/common/types/auth-user.js";
import { AppError } from "../../../../../src/common/utils/AppError.js";
import {
  ProjectExpenseCategory,
  ProjectStatus,
  UserRole,
} from "../../../../../src/generated/prisma/enums.js";
import * as expenseService from "../../../../../src/modules/project/expenses/expense.service.js";

const tx = {} as Prisma.TransactionClient;
const actor = {
  sub: "10",
  principalType: PrincipalType.USER,
  sessionVersion: 0,
  role: UserRole.ADMIN,
  branchId: null,
};

const fund = {
  id: 1n,
  projectId: 2n,
  financialAccountId: 3n,
  project: { id: 2n, projectManagerId: null, status: ProjectStatus.ACTIVE },
};

const setBalanceMocks = (fundBalance: number, accountBalance: number) => {
  mocks.findForPosting.mockResolvedValue(fund);
  mocks.findAccount.mockResolvedValue({ id: 3n, currency: "USD", isActive: true });
  mocks.findForPosting.mockResolvedValue(fund);
  mocks.calculateFundBalance.mockResolvedValue(new Prisma.Decimal(fundBalance));
  mocks.calculateFundReceived.mockResolvedValue(new Prisma.Decimal(100));
  mocks.calculateFundSpent.mockResolvedValue(new Prisma.Decimal(0));
  mocks.calculateAccountBalance.mockResolvedValue(new Prisma.Decimal(accountBalance));
  mocks.calculateAccountReceived.mockResolvedValue(new Prisma.Decimal(100));
  mocks.calculateAccountSpent.mockResolvedValue(new Prisma.Decimal(0));
};

describe("project expense service", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    mocks.transaction.mockImplementation((callback) => callback(tx));
  });

  it("rejects expenses when the parent project is not active", async () => {
    mocks.findForPosting.mockResolvedValue({
      ...fund,
      project: { ...fund.project, status: ProjectStatus.DRAFT },
    });

    await expect(expenseService.create({
      projectFundId: "1",
      category: ProjectExpenseCategory.OTHER,
      amount: 20,
    }, actor)).rejects.toMatchObject({
      name: "AppError",
      message: "Only active projects can have expenses recorded",
      statusCode: 400,
    } satisfies Partial<AppError>);
  });

  it("rejects expenses when the project-fund ledger balance is insufficient", async () => {
    setBalanceMocks(50, 100);

    await expect(expenseService.create({
      projectFundId: "1",
      category: ProjectExpenseCategory.OTHER,
      amount: 80,
    }, actor)).rejects.toMatchObject({
      name: "AppError",
      message: "Project fund has insufficient allocated funds (USD)",
      statusCode: 400,
    } satisfies Partial<AppError>);

    expect(mocks.createExpense).not.toHaveBeenCalled();
  });

  it("rejects expenses when the financial-account ledger balance is insufficient", async () => {
    setBalanceMocks(100, 50);

    await expect(expenseService.create({
      projectFundId: "1",
      category: ProjectExpenseCategory.OTHER,
      amount: 80,
    }, actor)).rejects.toMatchObject({
      name: "AppError",
      message: "Financial account has insufficient funds (USD)",
      statusCode: 400,
    } satisfies Partial<AppError>);

    expect(mocks.createExpense).not.toHaveBeenCalled();
  });
});
