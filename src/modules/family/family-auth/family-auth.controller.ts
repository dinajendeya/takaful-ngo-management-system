import type { Request, Response } from "express";
import { serialize } from "../../../common/utils/serializer.js";
import * as familyAuthService from "./family-auth.service.js";
import type { FamilyLoginDto, FamilyPasswordDto, FamilyRefreshDto } from "./family-auth.types.js";

export const login = async (req: Request, res: Response) => res.status(200).json({ success: true, data: serialize(await familyAuthService.login(req.body as FamilyLoginDto)) });
export const refresh = async (req: Request, res: Response) => res.status(200).json({ success: true, data: serialize(await familyAuthService.refresh((req.body as FamilyRefreshDto).refreshToken)) });
export const me = async (req: Request, res: Response) => res.status(200).json({ success: true, data: serialize(await familyAuthService.me(req.user!.sub)) });
export const logout = async (req: Request, res: Response) => res.status(200).json({ success: true, data: await familyAuthService.logout(req.user!.sub) });
export const changePassword = async (req: Request, res: Response) => {
  const data = req.body as FamilyPasswordDto;
  return res.status(200).json({ success: true, data: await familyAuthService.changePassword(req.user!.sub, data.currentPassword, data.newPassword) });
};
