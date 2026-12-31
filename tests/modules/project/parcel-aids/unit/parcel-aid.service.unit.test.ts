import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  withTransaction: vi.fn(),
  lockProjectForAidMutation: vi.fn(),
  findProject: vi.fn(),
  findParcelTemplate: vi.fn(),
  findAidByProjectTemplate: vi.fn(),
  createAid: vi.fn(),
  recordParcelAidAudit: vi.fn(),
}));

vi.mock("../../../../../src/modules/project/parcel-aids/parcel-aid.repository.js", () => ({
  withTransaction: mocks.withTransaction,
  lockProjectForAidMutation: mocks.lockProjectForAidMutation,
  findProject: mocks.findProject,
  findParcelTemplate: mocks.findParcelTemplate,
  findAidByProjectTemplate: mocks.findAidByProjectTemplate,
  createAid: mocks.createAid,
  recordParcelAidAudit: mocks.recordParcelAidAudit,
}));

import { PrincipalType } from "../../../../../src/common/types/auth-user.js";
import { AppError } from "../../../../../src/common/utils/AppError.js";
import { ProjectStatus, UserRole } from "../../../../../src/generated/prisma/enums.js";
import * as parcelAidService from "../../../../../src/modules/project/parcel-aids/parcel-aid.service.js";

const actor = {
  sub: "10",
  principalType: PrincipalType.USER,
  sessionVersion: 0,
  role: UserRole.ADMIN,
  branchId: null,
};

describe("parcel aid service", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    mocks.withTransaction.mockImplementation((callback) => callback({}));
  });

  it("rejects aid creation when the parent project is not active", async () => {
    mocks.findProject.mockResolvedValue({ id: 1n, status: ProjectStatus.DRAFT });

    await expect(parcelAidService.create("1", {
      parcelTemplateId: "2",
      targetQuantity: 5,
    }, actor)).rejects.toMatchObject({
      name: "AppError",
      message: "Only active projects can have parcel aids created",
      statusCode: 400,
    } satisfies Partial<AppError>);

    expect(mocks.findParcelTemplate).not.toHaveBeenCalled();
    expect(mocks.createAid).not.toHaveBeenCalled();
  });

  it("rejects aid creation when the parcel template does not exist", async () => {
    mocks.findProject.mockResolvedValue({ id: 1n, status: ProjectStatus.ACTIVE });
    mocks.findParcelTemplate.mockResolvedValue(null);

    await expect(parcelAidService.create("1", {
      parcelTemplateId: "2",
      targetQuantity: 5,
    }, actor)).rejects.toMatchObject({
      name: "AppError",
      message: "Parcel template not found",
      statusCode: 404,
    } satisfies Partial<AppError>);

    expect(mocks.createAid).not.toHaveBeenCalled();
  });
});
