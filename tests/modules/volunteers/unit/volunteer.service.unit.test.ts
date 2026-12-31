import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  transaction: vi.fn(),
  findByEmail: vi.fn(),
  create: vi.fn(),
  findById: vi.fn(),
  reviewPending: vi.fn(),
  cancelPending: vi.fn(),
  findProjectById: vi.fn(),
  findAssignment: vi.fn(),
  createAssignment: vi.fn(),
  recordAudit: vi.fn(),
}));

vi.mock("../../../../src/lib/prisma.js", () => ({
  prisma: { $transaction: mocks.transaction },
}));

vi.mock("../../../../src/modules/volunteers/volunteer.repository.js", () => ({
  findByEmail: mocks.findByEmail,
  create: mocks.create,
  findById: mocks.findById,
  reviewPending: mocks.reviewPending,
  cancelPending: mocks.cancelPending,
  findProjectById: mocks.findProjectById,
  findAssignment: mocks.findAssignment,
  createAssignment: mocks.createAssignment,
}));

vi.mock("../../../../src/common/utils/audit.js", () => ({
  recordAudit: mocks.recordAudit,
}));

import { PrincipalType } from "../../../../src/common/types/auth-user.js";
import { AppError } from "../../../../src/common/utils/AppError.js";
import { ProjectStatus, UserRole, VolunteerStatus } from "../../../../src/generated/prisma/enums.js";
import * as volunteerService from "../../../../src/modules/volunteers/volunteer.service.js";

const applicant = {
  fullName: "Test Volunteer",
  email: "volunteer@example.com",
  phone: "+970599123456",
  skills: "First aid",
};

const admin = {
  sub: "10",
  principalType: PrincipalType.USER,
  sessionVersion: 0,
  role: UserRole.ADMIN,
};

const transactionClient = {};

describe("volunteer service", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    mocks.transaction.mockImplementation((callback) => callback(transactionClient));
  });

  it("rejects an application when its email already exists", async () => {
    mocks.findByEmail.mockResolvedValue({ id: 1n, email: applicant.email });

    await expect(volunteerService.apply(applicant)).rejects.toMatchObject({
      name: "AppError",
      message: "A volunteer with this email already exists",
      statusCode: 409,
    } satisfies Partial<AppError>);

    expect(mocks.create).not.toHaveBeenCalled();
    expect(mocks.recordAudit).not.toHaveBeenCalled();
  });

  it("creates a pending application and records its audit", async () => {
    const volunteer = { id: 20n, ...applicant, status: VolunteerStatus.PENDING };
    mocks.findByEmail.mockResolvedValue(null);
    mocks.create.mockResolvedValue(volunteer);

    await expect(volunteerService.apply(applicant)).resolves.toEqual(volunteer);

    expect(mocks.create).toHaveBeenCalledWith(applicant, transactionClient);
    expect(mocks.recordAudit).toHaveBeenCalledWith(
      expect.objectContaining({
        userId: 20n,
        principalType: PrincipalType.VOLUNTEER,
        entityId: 20n,
        newValues: volunteer,
      }),
      transactionClient,
    );
  });

  it("rejects reviewing an application that is no longer pending", async () => {
    mocks.findById.mockResolvedValue({ id: 20n, status: VolunteerStatus.APPROVED });

    await expect(volunteerService.review("20", { status: VolunteerStatus.REJECTED }, admin))
      .rejects.toMatchObject({
        name: "AppError",
        message: "Only pending volunteers can be reviewed",
        statusCode: 400,
      } satisfies Partial<AppError>);

    expect(mocks.reviewPending).not.toHaveBeenCalled();
  });

  it("rejects cancellation when the supplied email does not match", async () => {
    mocks.findById.mockResolvedValue({
      id: 20n,
      email: applicant.email,
      status: VolunteerStatus.PENDING,
    });

    await expect(volunteerService.cancel("20", { email: "different@example.com" }))
      .rejects.toMatchObject({
        name: "AppError",
        message: "Forbidden",
        statusCode: 403,
      } satisfies Partial<AppError>);

    expect(mocks.cancelPending).not.toHaveBeenCalled();
  });

  it("rejects assignment to an inactive project", async () => {
    mocks.findById.mockResolvedValue({ id: 20n, status: VolunteerStatus.APPROVED });
    mocks.findProjectById.mockResolvedValue({ id: 30n, status: ProjectStatus.DRAFT });

    await expect(volunteerService.assign("20", { projectId: "30" }, admin))
      .rejects.toMatchObject({
        name: "AppError",
        message: "Volunteers can only be assigned to active projects",
        statusCode: 400,
      } satisfies Partial<AppError>);

    expect(mocks.findAssignment).not.toHaveBeenCalled();
    expect(mocks.createAssignment).not.toHaveBeenCalled();
  });
});
