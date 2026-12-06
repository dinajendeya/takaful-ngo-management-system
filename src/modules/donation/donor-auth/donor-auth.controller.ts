import type { Request, Response } from "express";
import * as donorAuthService from "./donor-auth.service.js";
import { serialize } from "../../../common/utils/serializer.js";
import type { DonorChangePasswordDto, DonorLoginDto, DonorRefreshDto, DonorRegisterDto } from "./donor-auth.type.js";

export const register = async (req: Request, res: Response) => {
  const tokens = await donorAuthService.register(req.body as DonorRegisterDto);
  return res.status(201).json({ success: true, data: tokens });
};

export const login = async (req: Request, res: Response) => {
  const tokens = await donorAuthService.login(req.body as DonorLoginDto);
  return res.status(200).json({ success: true, data: tokens });
};

export const refresh = async (req: Request, res: Response) => {
  const { refreshToken } = req.body as DonorRefreshDto;
  const tokens = await donorAuthService.refresh(refreshToken);
  return res.status(200).json({ success: true, data: tokens });
};

export const logout = async (req: Request, res: Response) => {
  const result = await donorAuthService.logout((req as any).user.sub);
  return res.status(200).json({ success: true, data: result });
};

export const me = async (req: Request, res: Response) => {
  const donor = await donorAuthService.me((req as any).user.sub);
  return res.status(200).json({ success: true, data: serialize(donor) });
};

export const changePassword = async (req: Request, res: Response) => {
  const data = req.body as DonorChangePasswordDto;
  const result = await donorAuthService.changePassword(
    (req as any).user.sub,
    data.currentPassword,
    data.newPassword
  );
  return res.status(200).json({ success: true, data: result });
};