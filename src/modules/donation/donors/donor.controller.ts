import type { Request, Response } from "express";
import * as donorService from "./donor.service.js";
import { serialize } from "../../../common/utils/serializer.js";
import {
  accountIdParamsSchema,
  adminCreateDonorSchema,
  adminUpdateDonorSchema,
  closeDonorAccountSchema,
  createDonorAccountSchema,
  donorAccountParamsSchema,
  updateDonorAccountSchema,
  updateDonorProfileSchema,
} from "./donor.schema.js";

type DonorParams = { id: string };

// Donor Portal Routes 
export const getMyProfile = async (req: Request, res: Response) => {
  const donor = await donorService.getMyProfile((req as any).user.sub);
  return res.status(200).json({ success: true, data: serialize(donor) });
};

export const updateMyProfile = async (req: Request, res: Response) => {
  const data = updateDonorProfileSchema.parse(req.body);
  const donor = await donorService.updateMyProfile((req as any).user.sub, data, (req as any).user);
  return res.status(200).json({ success: true, data: serialize(donor) });
};

// Admin and Financial Manager Routes 
export const adminCreateDonor = async (req: Request, res: Response) => {
  const data = adminCreateDonorSchema.parse(req.body);
  const donor = await donorService.adminCreateDonor(data, (req as any).user);
  return res.status(201).json({ success: true, data: serialize(donor) });
};

export const listAllDonors = async (req: Request, res: Response) => {
  const page = Number(req.query.page) || 1;
  const limit = Number(req.query.limit) || 20;
  const result = await donorService.listAllDonors(page, limit);
  return res.status(200).json({ success: true, ...serialize(result) });
};

export const getDonorById = async (req: Request<DonorParams>, res: Response) => {
  const donor = await donorService.getDonorById(req.params.id);
  return res.status(200).json({ success: true, data: serialize(donor) });
};

export const adminUpdateDonor = async (req: Request<DonorParams>, res: Response) => {
  const data = adminUpdateDonorSchema.parse(req.body);
  const donor = await donorService.adminUpdateDonor(req.params.id, data, (req as any).user);
  return res.status(200).json({ success: true, data: serialize(donor) });
};

export const listMyAccounts = async (req: Request, res: Response) => {
  const accounts = await donorService.listMyAccounts((req as any).user.sub);
  return res.status(200).json({ success: true, data: serialize(accounts) });
};

export const createMyAccount = async (req: Request, res: Response) => {
  const { currency } = createDonorAccountSchema.parse(req.body);
  const account = await donorService.createMyAccount((req as any).user.sub, currency, (req as any).user);
  return res.status(201).json({ success: true, data: serialize(account) });
};

export const closeMyAccount = async (req: Request<{ accountId: string }>, res: Response) => {
  accountIdParamsSchema.parse(req.params);
  closeDonorAccountSchema.parse(req.body);
  const account = await donorService.updateMyAccount((req as any).user.sub, req.params.accountId, (req as any).user);
  return res.status(200).json({ success: true, data: serialize(account) });
};

export const listAccountsForDonor = async (req: Request<DonorParams>, res: Response) => {
  const accounts = await donorService.listAccountsForDonor(req.params.id);
  return res.status(200).json({ success: true, data: serialize(accounts) });
};

export const updateDonorAccount = async (req: Request<{ id: string; accountId: string }>, res: Response) => {
  donorAccountParamsSchema.parse(req.params);
  const data = updateDonorAccountSchema.parse(req.body);
  const account = await donorService.updateDonorAccount(req.params.id, req.params.accountId, data, (req as any).user);
  return res.status(200).json({ success: true, data: serialize(account) });
};