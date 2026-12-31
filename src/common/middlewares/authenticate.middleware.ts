import type { Request, Response, NextFunction } from "express";
import { verifyAccessToken } from "../utils/jwt.js";
import { requirePasswordChanged } from "./require-password-changed.middleware.js";
import { PrincipalType } from "../types/auth-user.js";
import { prisma } from "../../lib/prisma.js";

export const authenticate = async (req: Request, res: Response, next: NextFunction) => {
  const authorization = req.headers.authorization;
  const token = authorization?.match(/^Bearer\s+(\S+)$/i)?.[1];

  if (!token) return res.status(401).json({ success: false, message: "Unauthorized" });

  try {
    const tokenUser = verifyAccessToken(token);

    if (tokenUser.principalType === PrincipalType.USER) {
      const user = await prisma.user.findUnique({
        where: { id: BigInt(tokenUser.sub) },
        select: { isActive: true, passwordChangedAt: true },
      });
      if (!user || !user.isActive) {
        return res.status(401).json({ success: false, message: "Invalid token" });
      }
      const expectedSessionVersion = user.passwordChangedAt?.toISOString() ?? "initial";
      if (tokenUser.sessionVersion !== undefined
        && tokenUser.sessionVersion !== expectedSessionVersion) {
        return res.status(401).json({ success: false, message: "Invalid token" });
      }
      if (tokenUser.sessionVersion === undefined && user.passwordChangedAt) {
        return res.status(401).json({ success: false, message: "Invalid token" });
      }
    }

    if (tokenUser.principalType === PrincipalType.DONOR) {
      const donor = await prisma.donor.findUnique({
        where: { id: BigInt(tokenUser.sub) },
        select: { passwordChangedAt: true },
      });
      if (!donor) {
        return res.status(401).json({ success: false, message: "Invalid token" });
      }
      const expectedSessionVersion = donor.passwordChangedAt?.toISOString() ?? "initial";
      if (tokenUser.sessionVersion !== undefined
        && tokenUser.sessionVersion !== expectedSessionVersion) {
        return res.status(401).json({ success: false, message: "Invalid token" });
      }
      if (tokenUser.sessionVersion === undefined && donor.passwordChangedAt) {
        return res.status(401).json({ success: false, message: "Invalid token" });
      }
    }

    req.user = tokenUser;
    return requirePasswordChanged(req, res, next);
  } catch { return res.status(401).json({ success: false, message: "Invalid token" }) }
};
