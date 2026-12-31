import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  withTransaction: vi.fn(),
  lockUser: vi.fn(),
  findUserById: vi.fn(),
  findOverlapping: vi.fn(),
  create: vi.fn(),
}));

vi.mock("../../../../../src/modules/salaries/contracts/contract.repository.js", () => ({
  withTransaction: mocks.withTransaction,
  lockUser: mocks.lockUser,
  findUserById: mocks.findUserById,
  findOverlapping: mocks.findOverlapping,
  create: mocks.create,
}));

import { PrincipalType } from "../../../../../src/common/types/auth-user.js";
import { AppError } from "../../../../../src/common/utils/AppError.js";
import * as contractService from "../../../../../src/modules/salary/contracts/contract.service.js";

const actor = {
  sub: "10",
  principalType: PrincipalType.USER,
  sessionVersion: 0,
};

const contractData = {
  baseAmount: 100,
  currency: "USD" as const,
  effectiveFrom: new Date("2024-01-01T00:00:00.000Z"),
  effectiveTo: null,
};

describe("salary contract service", () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  it("rejects a zero or negative base amount with an AppError", async () => {
    for (const baseAmount of [0, -1]) {
      await expect(contractService.createContract("5", {
        ...contractData,
        baseAmount,
      }, actor)).rejects.toMatchObject({
        name: "AppError",
        message: "Salary base amount must be greater than zero",
        statusCode: 400,
      } satisfies Partial<AppError>);
    }

    expect(mocks.withTransaction).not.toHaveBeenCalled();
  });

  it("rejects an effective end date before its start date", async () => {
    await expect(contractService.createContract("5", {
      ...contractData,
      effectiveTo: new Date("2023-12-31T00:00:00.000Z"),
    }, actor)).rejects.toMatchObject({
      name: "AppError",
      message: "Effective end date must be on or after the start date",
      statusCode: 400,
    } satisfies Partial<AppError>);

    expect(mocks.withTransaction).not.toHaveBeenCalled();
  });
});
