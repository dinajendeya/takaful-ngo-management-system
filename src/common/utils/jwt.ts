import { createHash } from "node:crypto";
import jwt from "jsonwebtoken";
import { PrincipalType, UserRole } from "../../generated/prisma/enums.js";
import type { AuthUser } from "../types/auth-user.js";

const JWT_SECRET = process.env.JWT_SECRET;
if (!JWT_SECRET) throw new Error("JWT_SECRET is missing");

const signToken = (user: AuthUser, audience: "access" | "refresh", expiresIn: "15m" | "7d") =>
  jwt.sign(user, JWT_SECRET, { algorithm: "HS256", audience, expiresIn });

export const verifyToken = (token: string, audience: "access" | "refresh"): AuthUser =>
  parseAuthUser(jwt.verify(token, JWT_SECRET, { algorithms: ["HS256"], audience }));

const parseAuthUser = (payload: string | jwt.JwtPayload): AuthUser => {
  if (
    typeof payload !== "object"
    || payload === null
    || typeof payload.sub !== "string"
    || !/^\d+$/.test(payload.sub)
  ) {
    throw new Error("Invalid token payload");
  }
  const subjectId = BigInt(payload.sub);
  if (subjectId < 1n || subjectId > 9_223_372_036_854_775_807n) {
    throw new Error("Invalid token payload");
  }

  const sharedClaimsAreValid =
    (payload.role === undefined || Object.values(UserRole).includes(payload.role as UserRole))
    && (payload.branchId === undefined || payload.branchId === null || typeof payload.branchId === "string")
    && (payload.mustChangePassword === undefined || typeof payload.mustChangePassword === "boolean");
  if (!sharedClaimsAreValid) throw new Error("Invalid token payload");

  if (
    payload.principalType === PrincipalType.USER
    || payload.principalType === PrincipalType.DONOR
  ) {
    if (!Number.isSafeInteger(payload.sessionVersion) || (payload.sessionVersion as number) < 0) {
      throw new Error("Invalid token payload");
    }
    return payload as AuthUser;
  }

  if (
    payload.principalType === PrincipalType.FAMILY
    || payload.principalType === PrincipalType.VOLUNTEER
  ) {
    if (payload.sessionVersion !== undefined) throw new Error("Invalid token payload");
    return payload as AuthUser;
  }

  throw new Error("Invalid token payload");
};

export const signAccessToken = (user: AuthUser): string => signToken(user, "access", "15m");
export const verifyAccessToken = (token: string): AuthUser => verifyToken(token, "access");
export const signRefreshToken = (user: AuthUser): string => signToken(user, "refresh", "7d");
export const verifyRefreshToken = (token: string): AuthUser => verifyToken(token, "refresh");
export const hashRefreshToken = (token: string): string => createHash("sha256").update(token).digest("hex");
