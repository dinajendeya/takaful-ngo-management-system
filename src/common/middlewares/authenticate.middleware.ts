import type { Request, Response, NextFunction } from "express";
import { verifyAccessToken } from "../utils/jwt.js";
import { requirePasswordChanged } from "./require-password-changed.middleware.js";
import { PrincipalType } from "../types/auth-user.js";
import * as authenticationStateRepository from "../repositories/authentication-state.repository.js";
import type { AuthUser } from "../types/auth-user.js";

export const authenticate = async (req: Request, res: Response, next: NextFunction) => {
  const authorization = req.headers.authorization;
  const token = authorization?.match(/^Bearer\s+(\S+)$/i)?.[1];

  if (!token) return res.status(401).json({ success: false, message: "Unauthorized" });

  let tokenUser: AuthUser;
  try {
    tokenUser = verifyAccessToken(token);
  } catch {
    return res.status(401).json({ success: false, message: "Invalid token" });
  }

  if (tokenUser.principalType === PrincipalType.USER) {
    const userId = BigInt(tokenUser.sub);
    let user;
    try {
      user = await authenticationStateRepository.findUserState(userId);
    } catch (error) {
      return next(error);
    }
    if (
      !user
      || !user.isActive
      || !Number.isSafeInteger(user.sessionVersion)
      || user.sessionVersion !== tokenUser.sessionVersion
    ) {
      return res.status(401).json({ success: false, message: "Invalid token" });
    }
  }

  if (tokenUser.principalType === PrincipalType.DONOR) {
    const donorId = BigInt(tokenUser.sub);
    let donor;
    try {
      donor = await authenticationStateRepository.findDonorState(donorId);
    } catch (error) {
      return next(error);
    }
    if (
      !donor
      || !Number.isSafeInteger(donor.sessionVersion)
      || donor.sessionVersion !== tokenUser.sessionVersion
    ) {
      return res.status(401).json({ success: false, message: "Invalid token" });
    }
  }

  req.user = tokenUser;
  return requirePasswordChanged(req, res, next);
};
