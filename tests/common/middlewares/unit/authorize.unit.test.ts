import type { NextFunction, Request, Response } from "express";
import { describe, expect, it, vi } from "vitest";
import { authorize } from "../../../../src/common/middlewares/authorize.middleware.js";
import { PrincipalType, type AuthUser } from "../../../../src/common/types/auth-user.js";
import { UserRole } from "../../../../src/generated/prisma/enums.js";

const createMocks = (user?: AuthUser) => {
  const req = { user } as unknown as Request;
  const next = vi.fn() as NextFunction;
  const json = vi.fn();
  const res = {
    status: vi.fn().mockReturnThis(),
    json,
  } as unknown as Response;
  return { req, res, next, json };
};

describe("authorize middleware", () => {
  it("allows a matching role", () => {
    const { req, res, next } = createMocks({
      sub: "1",
      principalType: PrincipalType.USER,
      sessionVersion: 0,
      role: UserRole.ADMIN,
    });

    authorize(UserRole.ADMIN)(req, res, next);
    expect(next).toHaveBeenCalledOnce();
  });

  it("allows one matching role from a multiple-role list", () => {
    const { req, res, next } = createMocks({
      sub: "1",
      principalType: PrincipalType.USER,
      sessionVersion: 0,
      role: UserRole.FINANCE_MANAGER,
    });

    authorize(UserRole.ADMIN, UserRole.FINANCE_MANAGER)(req, res, next);
    expect(next).toHaveBeenCalledOnce();
  });

  it("forbids a wrong role", () => {
    const { req, res, next, json } = createMocks({
      sub: "1",
      principalType: PrincipalType.USER,
      sessionVersion: 0,
      role: UserRole.BRANCH_MANAGER,
    });

    authorize(UserRole.ADMIN)(req, res, next);
    expect(res.status).toHaveBeenCalledWith(403);
    expect(json).toHaveBeenCalledWith({ success: false, message: "Forbidden" });
    expect(next).not.toHaveBeenCalled();
  });

  it("forbids a role not present in a multiple-role list", () => {
    const { req, res, next } = createMocks({
      sub: "1",
      principalType: PrincipalType.USER,
      sessionVersion: 0,
      role: UserRole.DISTRIBUTOR,
    });

    authorize(UserRole.ADMIN, UserRole.FINANCE_MANAGER)(req, res, next);
    expect(res.status).toHaveBeenCalledWith(403);
    expect(next).not.toHaveBeenCalled();
  });

  it("forbids a missing user", () => {
    const { req, res, next, json } = createMocks();

    authorize(UserRole.ADMIN)(req, res, next);
    expect(res.status).toHaveBeenCalledWith(403);
    expect(json).toHaveBeenCalledWith({ success: false, message: "Forbidden" });
    expect(next).not.toHaveBeenCalled();
  });
});