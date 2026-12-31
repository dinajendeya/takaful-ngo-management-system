import type { NextFunction, Request, Response } from "express";
import { describe, expect, it, vi } from "vitest";
import { authorizePrincipal } from "../../../../src/common/middlewares/authorize.middleware.js";
import { PrincipalType, type AuthUser } from "../../../../src/common/types/auth-user.js";

const createMocks = (user?: AuthUser) => {
  const req = { user } as unknown as Request;
  const next = vi.fn() as NextFunction;
  const json = vi.fn();
  const res = { status: vi.fn().mockReturnThis(), json } as unknown as Response;
  return { req, res, next, json };
};

describe("authorizePrincipal middleware", () => {
  it("allows a matching principal type", () => {
    const { req, res, next } = createMocks({
      sub: "1",
      principalType: PrincipalType.USER,
      sessionVersion: 0,
    });
    authorizePrincipal(PrincipalType.USER)(req, res, next);
    expect(next).toHaveBeenCalledOnce();
  });

  it("allows one matching type from a multiple-principal list", () => {
    const { req, res, next } = createMocks({
      sub: "2",
      principalType: PrincipalType.DONOR,
      sessionVersion: 0,
    });
    authorizePrincipal(PrincipalType.USER, PrincipalType.DONOR)(req, res, next);
    expect(next).toHaveBeenCalledOnce();
  });

  it("forbids a wrong principal type", () => {
    const { req, res, next, json } = createMocks({
      sub: "3",
      principalType: PrincipalType.DONOR,
      sessionVersion: 0,
    });
    authorizePrincipal(PrincipalType.USER)(req, res, next);
    expect(res.status).toHaveBeenCalledWith(403);
    expect(json).toHaveBeenCalledWith({ success: false, message: "Forbidden" });
    expect(next).not.toHaveBeenCalled();
  });

  it("forbids a type not present in a multiple-principal list", () => {
    const { req, res, next } = createMocks({ sub: "4", principalType: PrincipalType.FAMILY });
    authorizePrincipal(PrincipalType.USER, PrincipalType.DONOR)(req, res, next);
    expect(res.status).toHaveBeenCalledWith(403);
    expect(next).not.toHaveBeenCalled();
  });

  it("forbids a missing user", () => {
    const { req, res, next, json } = createMocks();
    authorizePrincipal(PrincipalType.USER)(req, res, next);
    expect(res.status).toHaveBeenCalledWith(403);
    expect(json).toHaveBeenCalledWith({ success: false, message: "Forbidden" });
    expect(next).not.toHaveBeenCalled();
  });
});
