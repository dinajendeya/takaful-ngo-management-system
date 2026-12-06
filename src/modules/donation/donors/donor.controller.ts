import type { Request, Response } from "express";
import * as donorService from "./donor.service.js";
import { serialize } from "../../../common/utils/serializer.js";
import type { AdminCreateDonorDto, AdminUpdateDonorDto, ListDonorsQuery, UpdateDonorProfileDto } from "./donor.types.js";

type DonorParams = { id: string };

// Donor Portal Routes 
export const getMyProfile = async (req: Request, res: Response) => {
  const donor = await donorService.getMyProfile((req as any).user.sub);
  return res.status(200).json({ success: true, data: serialize(donor) });
};

export const updateMyProfile = async (req: Request, res: Response) => {
  const donor = await donorService.updateMyProfile((req as any).user.sub, req.body as UpdateDonorProfileDto, (req as any).user);
  return res.status(200).json({ success: true, data: serialize(donor) });
};

// Admin and Financial Manager Routes 
export const adminCreateDonor = async (req: Request, res: Response) => {
  const donor = await donorService.adminCreateDonor(req.body as AdminCreateDonorDto, (req as any).user);
  return res.status(201).json({ success: true, data: serialize(donor) });
};

export const listAllDonors = async (req: Request, res: Response) => {
  const query = req.query as unknown as ListDonorsQuery;
  const result = await donorService.listAllDonors(query);
  return res.status(200).json({ success: true, ...serialize(result) });
};

export const getDonorById = async (req: Request<DonorParams>, res: Response) => {
  const donor = await donorService.getDonorById(req.params.id);
  return res.status(200).json({ success: true, data: serialize(donor) });
};

export const adminUpdateDonor = async (req: Request<DonorParams>, res: Response) => {
  const donor = await donorService.adminUpdateDonor(req.params.id, req.body as AdminUpdateDonorDto, (req as any).user);
  return res.status(200).json({ success: true, data: serialize(donor) });
};
