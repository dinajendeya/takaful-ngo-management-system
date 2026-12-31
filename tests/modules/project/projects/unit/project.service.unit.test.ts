import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  findByName: vi.fn(),
  findById: vi.fn(),
  withTransaction: vi.fn(),
  create: vi.fn(),
  recordProjectAudit: vi.fn(),
  update: vi.fn(),
  cancelProject: vi.fn(),
  findMany: vi.fn(),
  count: vi.fn(),
  findUserById: vi.fn(),
}));

vi.mock("../../../../../src/modules/project/projects/project.repository.js", () => ({
  findByName: mocks.findByName,
  findById: mocks.findById,
  withTransaction: mocks.withTransaction,
  create: mocks.create,
  recordProjectAudit: mocks.recordProjectAudit,
  update: mocks.update,
  cancelProject: mocks.cancelProject,
  findMany: mocks.findMany,
  count: mocks.count,
}));

vi.mock("../../../../../src/modules/auth/users/user.repository.js", () => ({
  findById: mocks.findUserById,
}));

import { PrincipalType } from "../../../../../src/common/types/auth-user.js";
import { AppError } from "../../../../../src/common/utils/AppError.js";
import { UserRole } from "../../../../../src/generated/prisma/enums.js";
import * as projectService from "../../../../../src/modules/project/projects/project.service.js";

const actor = {
  sub: "10",
  principalType: PrincipalType.USER,
  sessionVersion: 0,
  role: UserRole.ADMIN,
  branchId: null,
};

describe("project service", () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  it("rejects creating a project whose name is already in use", async () => {
    mocks.findByName.mockResolvedValue({ id: 1n });

    await expect(projectService.create({
      name: "Existing project",
      startDate: new Date("2026-01-01T00:00:00.000Z"),
    }, actor)).rejects.toMatchObject({
      name: "AppError",
      message: "A project with this name already exists",
      statusCode: 409,
    } satisfies Partial<AppError>);

    expect(mocks.withTransaction).not.toHaveBeenCalled();
  });

  it("allows updating a project's name without treating its own name as a duplicate", async () => {
    mocks.findById.mockResolvedValue({ id: 1n, name: "Existing project" });
    mocks.findByName.mockResolvedValue(null);
    mocks.withTransaction.mockImplementation(async (callback) => callback({}));
    mocks.update.mockResolvedValue({ id: 1n, name: "Renamed project" });

    await expect(projectService.update("1", { name: "Renamed project" }, actor))
      .resolves.toMatchObject({ name: "Renamed project" });

    expect(mocks.findByName).toHaveBeenCalledWith("Renamed project", 1n);
  });
});
