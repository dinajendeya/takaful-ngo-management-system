import type { NextFunction, Request, Response } from "express";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ getPasswordChangeStatus: vi.fn() }));
vi.mock("../../../../src/modules/family/family-auth/family-auth.service.js", () => ({
  getPasswordChangeStatus: mocks.getPasswordChangeStatus,
}));

import { requireFamilyPasswordChanged } from "../../../../src/common/middlewares/require-family-password-changed.middleware.js";
import { PrincipalType } from "../../../../src/common/types/auth-user.js";

const createMocks = (principalType: PrincipalType = PrincipalType.FAMILY) => {
  const req = { user: { sub: "2", principalType } } as Request;
  const next = vi.fn() as NextFunction;
  const json = vi.fn();
  const res = { status: vi.fn().mockReturnThis(), json } as unknown as Response;
  return { req, res, next, json };
};

describe("requireFamilyPasswordChanged middleware", () => {
  beforeEach(() => vi.resetAllMocks());

  it("blocks a family that needs to change its password", async () => {
    mocks.getPasswordChangeStatus.mockResolvedValue({ mustChangePassword: true });
    const { req, res, next, json } = createMocks();
    await requireFamilyPasswordChanged(req, res, next);
    expect(res.status).toHaveBeenCalledWith(403);
    expect(json).toHaveBeenCalledWith({
      success: false,
      message: "Change your password before continuing",
    });
    expect(next).not.toHaveBeenCalled();
  });

  it("allows a family that already changed its password", async () => {
    mocks.getPasswordChangeStatus.mockResolvedValue({ mustChangePassword: false });
    const { req, res, next } = createMocks();
    await requireFamilyPasswordChanged(req, res, next);
    expect(next).toHaveBeenCalledOnce();
  });

  it("skips the check for non-family principals", async () => {
    const { req, res, next } = createMocks(PrincipalType.USER);
    await requireFamilyPasswordChanged(req, res, next);
    expect(mocks.getPasswordChangeStatus).not.toHaveBeenCalled();
    expect(next).toHaveBeenCalledOnce();
  });
});
