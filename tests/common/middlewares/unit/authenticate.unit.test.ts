import type { NextFunction, Request, Response } from "express";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  verifyAccessToken: vi.fn(),
  requirePasswordChanged: vi.fn(),
  findUser: vi.fn(),
}));

vi.mock("../../../../src/common/utils/jwt.js", () => ({
  verifyAccessToken: mocks.verifyAccessToken,
}));
vi.mock("../../../../src/common/middlewares/require-password-changed.middleware.js", () => ({
  requirePasswordChanged: mocks.requirePasswordChanged,
}));
vi.mock("../../../../src/lib/prisma.js", () => ({
  prisma: {
    user: { findUnique: mocks.findUser },
    donor: { findUnique: vi.fn() },
  },
}));

import { authenticate } from "../../../../src/common/middlewares/authenticate.middleware.js";
import { PrincipalType } from "../../../../src/common/types/auth-user.js";
import { UserRole } from "../../../../src/generated/prisma/enums.js";

const createMocks = (authorization?: string) => {
  const req = { headers: authorization ? { authorization } : {} } as Request;
  const next = vi.fn() as NextFunction;
  const json = vi.fn();
  const res = { status: vi.fn().mockReturnThis(), json } as unknown as Response;
  return { req, res, next, json };
};

describe("authenticate middleware", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    mocks.requirePasswordChanged.mockImplementation((_req, _res, next) => next());
    mocks.findUser.mockResolvedValue({
      isActive: true,
      passwordChangedAt: null,
    });
  });

  it("sets req.user and continues for a valid bearer token", async () => {
    const authUser = { sub: "1", principalType: PrincipalType.USER, role: UserRole.ADMIN };
    mocks.verifyAccessToken.mockReturnValue(authUser);
    const { req, res, next } = createMocks("Bearer valid-token");

    await authenticate(req, res, next);

    expect(req.user).toEqual(authUser);
    expect(mocks.requirePasswordChanged).toHaveBeenCalledWith(req, res, next);
    expect(next).toHaveBeenCalledOnce();
  });

  it("returns 401 when the authorization header is missing", async () => {
    const { req, res, next, json } = createMocks();
    await authenticate(req, res, next);
    expect(res.status).toHaveBeenCalledWith(401);
    expect(json).toHaveBeenCalledWith({ success: false, message: "Unauthorized" });
    expect(next).not.toHaveBeenCalled();
  });

  it.each(["Basic xyz", "Bearer"])("returns 401 for malformed authorization header %s", async (authorization) => {
    const { req, res, next, json } = createMocks(authorization);
    await authenticate(req, res, next);
    expect(res.status).toHaveBeenCalledWith(401);
    expect(json).toHaveBeenCalledWith({ success: false, message: "Unauthorized" });
    expect(next).not.toHaveBeenCalled();
  });

  it("returns 401 for an invalid or expired token", async () => {
    mocks.verifyAccessToken.mockImplementation(() => { throw new Error("expired"); });
    const { req, res, next, json } = createMocks("Bearer invalid-token");
    await authenticate(req, res, next);
    expect(res.status).toHaveBeenCalledWith(401);
    expect(json).toHaveBeenCalledWith({ success: false, message: "Invalid token" });
    expect(next).not.toHaveBeenCalled();
  });
});
