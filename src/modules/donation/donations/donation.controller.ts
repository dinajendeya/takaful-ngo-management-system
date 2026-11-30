import type { Request, Response } from "express";
import * as donationService from "./donation.service.js";
import { serialize } from "../../../common/utils/serializer.js";
import {
  createDonationSchema,
  receiveFinancialSchema,
  receiveInventorySchema,
} from "./donation.schema.js";
import { DonationStatus } from "../../../generated/prisma/enums.js";

type Params = { id: string, donorId?: string };

// Donor portal
export const create = async (req: Request, res: Response) => {
  const data = createDonationSchema.parse(req.body);
  const donation = await donationService.create(data, (req as any).user.sub);
  return res.status(201).json({ success: true, data: serialize(donation) });
};

export const findMyDonations = async (req: Request, res: Response) => {
  const status = req.query.status as DonationStatus | undefined;
  const donations = await donationService.listOneDonorDonations((req as any).user.sub, status);
  return res.status(200).json({ success: true, data: serialize(donations) });
};

// Admin control panel
export const findAll = async (req: Request, res: Response) => {
  const status = req.query.status as DonationStatus | undefined;
  const donations = await donationService.listAllDonations(status);
  return res.status(200).json({ success: true, data: serialize(donations) });
};

export const findDonorDonationsByAdmin = async (req: Request<Params>, res: Response) => {
  const status = req.query.status as DonationStatus | undefined;
  const donations = await donationService.listOneDonorDonations((req as any).params.donorId, status);
  return res.status(200).json({ success: true, data: serialize(donations) });
};


export const findOne = async (req: Request<Params>, res: Response) => {
  const donation = await donationService.getById(req.params.id);
  return res.status(200).json({ success: true, data: serialize(donation) });
};

// Inventory Manager control panel
export const findInventoryDonations = async (req: Request, res: Response) => {
  const status = req.query.status as DonationStatus | undefined;
  const donations = await donationService.listInventoryDonations(status);
  return res.status(200).json({ success: true, data: serialize(donations) });
};

// Financial Manager control panel
export const findFinancialDonations = async (req: Request, res: Response) => {
  const status = req.query.status as DonationStatus | undefined;
  const donations = await donationService.listFinancialDonations(status);
  return res.status(200).json({ success: true, data: serialize(donations) });
};

export const cancel = async (req: Request<Params>, res: Response) => {
  const donation = await donationService.cancel(req.params.id, (req as any).user);
  return res.status(200).json({ success: true, data: serialize(donation) });
};

export const receiveFinancial = async (req: Request<Params>, res: Response) => {
  const data = receiveFinancialSchema.parse(req.body);
  const donation = await donationService.receiveFinancial(req.params.id, data, (req as any).user);
  return res.status(200).json({ success: true, data: serialize(donation) });
};

export const receiveInventory = async (req: Request<Params>, res: Response) => {
  const data = receiveInventorySchema.parse(req.body);
  const donation = await donationService.receiveInventory(req.params.id, data, (req as any).user);
  return res.status(200).json({ success: true, data: serialize(donation) });
};

