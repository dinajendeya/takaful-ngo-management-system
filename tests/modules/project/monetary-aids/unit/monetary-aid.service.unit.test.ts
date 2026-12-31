import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  withTransaction: vi.fn(),
  findProjectForCreation: vi.fn(),
  findForPosting: vi.fn(),
  create: vi.fn(),
  recordMonetaryAidAudit: vi.fn(),
}));

vi.mock("../../../../../src/modules/project/monetary-aids/monetary-aid.repository.js", () => ({
  withTransaction: mocks.withTransaction,
  findProjectForCreation: mocks.findProjectForCreation,
  create: mocks.create,
  recordMonetaryAidAudit: mocks.recordMonetaryAidAudit,
}));

vi.mock("../../../../../src/modules/project/project-funds/fund.repository.js", () => ({
  findForPosting: mocks.findForPosting,
}));

import { PrincipalType } from "../../../../../src/common/types/auth-user.js";
import { AppError } from "../../../../../src/common/utils/AppError.js";
import { ProjectStatus, UserRole } from "../../../../../src/generated/prisma/enums.js";
import * as monetaryAidService from "../../../../../src/modules/project/monetary-aids/monetary-aid.service.js";

const actor = {
  sub: "10",
  principalType: PrincipalType.USER,
  sessionVersion: 0,
  role: UserRole.ADMIN,
  branchId: null,
};

describe("monetary aid service", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    mocks.withTransaction.mockImplementation((callback) => callback({}));
  });

  it("rejects aid creation when the parent project is not active", async () => {
    mocks.findProjectForCreation.mockResolvedValue({ id: 1n, status: ProjectStatus.DRAFT });

    await expect(monetaryAidService.create("1", {
      amount: 100,
      currency: "USD",
      targetQuantity: 1,
    }, actor)).rejects.toMatchObject({
      name: "AppError",
      message: "Only active projects can have monetary aid created",
      statusCode: 400,
    } satisfies Partial<AppError>);

    expect(mocks.create).not.toHaveBeenCalled();
  });
});
