import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  withTransaction: vi.fn(),
  createDistribution: vi.fn(),
  findDistribution: vi.fn(),
  recordDistributionAudit: vi.fn(),
  findProject: vi.fn(),
  findAid: vi.fn(),
  findFamily: vi.fn(),
  findExistingReceipt: vi.fn(),
  countReceivedAids: vi.fn(),
  lockProject: vi.fn(),
  findFund: vi.fn(),
  findFundById: vi.fn(),
  lockFund: vi.fn(),
  calculateFundBalance: vi.fn(),
  calculateFundReceived: vi.fn(),
  calculateFundSpent: vi.fn(),
  touchFund: vi.fn(),
  findAccount: vi.fn(),
  lockAccount: vi.fn(),
  calculateAccountBalance: vi.fn(),
  calculateAccountReceived: vi.fn(),
  calculateAccountSpent: vi.fn(),
  lockAid: vi.fn(),
  updateAidStatus: vi.fn(),
  recordMonetaryAidAudit: vi.fn(),
  createExpense: vi.fn(),
  createTransaction: vi.fn(),
}));

vi.mock("../../../../src/modules/distribution/distributions/distribution.repository.js", () => ({
  withTransaction: mocks.withTransaction,
  create: mocks.createDistribution,
  findById: mocks.findDistribution,
  recordDistributionAudit: mocks.recordDistributionAudit,
}));
vi.mock("../../../../src/modules/distribution/monetary-distributions/monetary-distribution.repository.js", () => ({
  findProjectForDistribution: mocks.findProject,
  findAidForDistribution: mocks.findAid,
  findFamilyForDistribution: mocks.findFamily,
  findExistingReceipt: mocks.findExistingReceipt,
  countReceivedAids: mocks.countReceivedAids,
}));
vi.mock("../../../../src/modules/project/projects/project.repository.js", () => ({
  lockForFinancialPosting: mocks.lockProject,
}));
vi.mock("../../../../src/modules/project/project-funds/fund.repository.js", () => ({
  findByProjectFinancialAccount: mocks.findFund,
  findById: mocks.findFundById,
  lockForPosting: mocks.lockFund,
  calculateBalance: mocks.calculateFundBalance,
  calculateTotalReceived: mocks.calculateFundReceived,
  calculateTotalSpent: mocks.calculateFundSpent,
  touch: mocks.touchFund,
}));
vi.mock("../../../../src/modules/project/monetary-aids/monetary-aid.repository.js", () => ({
  lockForDistribution: mocks.lockAid,
  updateStatus: mocks.updateAidStatus,
  recordMonetaryAidAudit: mocks.recordMonetaryAidAudit,
}));
vi.mock("../../../../src/modules/project/expenses/expense.repository.js", () => ({
  create: mocks.createExpense,
}));
vi.mock("../../../../src/modules/financial/accounts/account.repository.js", () => ({
  findById: mocks.findAccount,
  lockForPosting: mocks.lockAccount,
  calculateBalance: mocks.calculateAccountBalance,
  calculateTotalReceived: mocks.calculateAccountReceived,
  calculateTotalSpent: mocks.calculateAccountSpent,
}));
vi.mock("../../../../src/modules/financial/transactions/transaction.repository.js", () => ({
  create: mocks.createTransaction,
}));

import { Prisma } from "../../../../src/generated/prisma/client.js";
import {
  ProjectMonetaryAidStatus,
  ProjectStatus,
  UserRole,
} from "../../../../src/generated/prisma/enums.js";
import { PrincipalType } from "../../../../src/common/types/auth-user.js";
import { AppError } from "../../../../src/common/utils/AppError.js";
import * as monetaryDistributionService from "../../../../src/modules/distribution/monetary-distributions/monetary-distribution.service.js";

const actor = {
  sub: "10",
  principalType: PrincipalType.USER,
  sessionVersion: 0,
  role: UserRole.DISTRIBUTOR,
  branchId: "3",
};
const family = { id: 2n, branchId: 3n };
const aid = {
  id: 6n,
  projectId: 1n,
  amount: new Prisma.Decimal(100),
  targetQuantity: 2,
  currency: "USD",
  description: "Cash assistance",
  status: ProjectMonetaryAidStatus.ACTIVE,
};
const project = { id: 1n, status: ProjectStatus.ACTIVE };
const account = { id: 4n, currency: "USD", isActive: true };
const fund = { id: 5n, projectId: project.id, financialAccountId: account.id };

const input = {
  familyId: family.id.toString(),
  projectMonetaryAidId: aid.id.toString(),
  financialAccountId: account.id.toString(),
};

const expectAppError = async (
  promise: Promise<unknown>,
  message: string,
  statusCode: number,
) => {
  const error = await promise.then(
    () => {
      throw new Error("Expected the operation to reject");
    },
    (reason: unknown) => reason,
  );
  expect(error).toBeInstanceOf(AppError);
  expect(error).toMatchObject({ message, statusCode });
};

describe("monetary distribution service", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    mocks.withTransaction.mockImplementation(async (work) => work({} as never));
    mocks.findFamily.mockResolvedValue(family);
    mocks.findAid.mockResolvedValue(aid);
    mocks.findProject.mockResolvedValue(project);
    mocks.findAccount.mockResolvedValue(account);
    mocks.findFund.mockResolvedValue(fund);
    mocks.findFundById.mockResolvedValue(fund);
    mocks.findExistingReceipt.mockResolvedValue(null);
    mocks.calculateFundBalance.mockResolvedValue(new Prisma.Decimal(500));
    mocks.calculateFundReceived.mockResolvedValue(new Prisma.Decimal(500));
    mocks.calculateFundSpent.mockResolvedValue(new Prisma.Decimal(0));
    mocks.calculateAccountBalance.mockResolvedValue(new Prisma.Decimal(500));
    mocks.calculateAccountReceived.mockResolvedValue(new Prisma.Decimal(500));
    mocks.calculateAccountSpent.mockResolvedValue(new Prisma.Decimal(0));
  });

  it("rejects when the selected account has no fund for the aid's project", async () => {
    mocks.findFund.mockResolvedValue(null);

    await expectAppError(
      monetaryDistributionService.create(input, actor),
      "No funds have been allocated to this project for this financial account",
      400,
    );
    expect(mocks.findFund).toHaveBeenCalledWith(project.id, account.id, expect.anything());
    expect(mocks.lockFund).not.toHaveBeenCalled();
  });

  it("rejects when the selected account currency differs from the aid currency", async () => {
    mocks.findAccount.mockResolvedValue({ ...account, currency: "ILS" });

    await expectAppError(
      monetaryDistributionService.create(input, actor),
      "Financial account currency must match the monetary aid currency",
      400,
    );
    expect(mocks.lockFund).not.toHaveBeenCalled();
  });

  it("rejects when the project-fund ledger balance is insufficient", async () => {
    mocks.calculateFundBalance.mockResolvedValue(new Prisma.Decimal(99));

    await expectAppError(
      monetaryDistributionService.create(input, actor),
      "Insufficient funds in Project Fund",
      400,
    );
  });

  it("rejects when the financial-account ledger balance is insufficient", async () => {
    mocks.calculateAccountBalance.mockResolvedValue(new Prisma.Decimal(99));

    await expectAppError(
      monetaryDistributionService.create(input, actor),
      "Insufficient funds in Financial Account",
      400,
    );
  });

  it("rejects distribution when the project is not active", async () => {
    mocks.findProject.mockResolvedValue({ ...project, status: ProjectStatus.COMPLETED });

    await expectAppError(
      monetaryDistributionService.create(input, actor),
      "Only active projects can distribute monetary aid",
      400,
    );
  });

  it("rejects distribution when the aid is not active", async () => {
    mocks.findAid.mockResolvedValue({ ...aid, status: ProjectMonetaryAidStatus.PENDING });

    await expectAppError(
      monetaryDistributionService.create(input, actor),
      "Only active monetary aid can be distributed",
      400,
    );
  });
});
