import type { NextFunction, Request, Response } from "express";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ getPasswordChangeStatus: vi.fn() }));
vi.mock("../../../../src/modules/auth/user-auth/auth.service.js", () => ({
  getPasswordChangeStatus: mocks.getPasswordChangeStatus,
}));

import { requirePasswordChanged } from "../../../../src/common/middlewares/require-password-changed.middleware.js";
import { PrincipalType } from "../../../../src/common/types/auth-user.js";

const createMocks = (overrides: Partial<Request> = {}) => {
  const req = {
    method: "GET",
    originalUrl: "/api/test",
    user: { sub: "1", principalType: PrincipalType.USER },
    ...overrides,
  } as Request;
  const next = vi.fn() as NextFunction;
  const json = vi.fn();
  const res = { status: vi.fn().mockReturnThis(), json } as unknown as Response;
  return { req, res, next, json };
};

describe("requirePasswordChanged middleware", () => {
  beforeEach(() => vi.resetAllMocks());

  it("blocks a user who needs to change their password", async () => {
    mocks.getPasswordChangeStatus.mockResolvedValue({ mustChangePassword: true });
    const { req, res, next, json } = createMocks();
    await requirePasswordChanged(req, res, next);
    expect(res.status).toHaveBeenCalledWith(403);
    expect(json).toHaveBeenCalledWith({
      success: false,
      message: "Change your password before continuing",
    });
    expect(next).not.toHaveBeenCalled();
  });

  it("allows the change-password route to bypass the check", async () => {
    const { req, res, next } = createMocks({
      method: "PATCH",
      originalUrl: "/api/auth/change-password",
    });
    await requirePasswordChanged(req, res, next);
    expect(mocks.getPasswordChangeStatus).not.toHaveBeenCalled();
    expect(next).toHaveBeenCalledOnce();
  });

  it("allows a user who already changed their password", async () => {
    mocks.getPasswordChangeStatus.mockResolvedValue({ mustChangePassword: false });
    const { req, res, next } = createMocks();
    await requirePasswordChanged(req, res, next);
    expect(next).toHaveBeenCalledOnce();
  });
});
