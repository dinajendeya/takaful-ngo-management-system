import type { Request, Response } from "express";
import * as donationService from "./donation.service.js";
import { serialize } from "../../../common/utils/serializer.js";
import type { CreateDonationDto, DonationIdParams, DonorIdParams, ListDonationsQuery, ReceiveFinancialDto, ReceiveInventoryDto } from "./donation.types.js";

// Donor portal
export const create = async (req: Request, res: Response) => {
  const donation = await donationService.create(req.body as CreateDonationDto, (req as any).user.sub);
  return res.status(201).json({ success: true, data: serialize(donation) });
};

export const findMyDonations = async (req: Request, res: Response) => {
  const query = req.query as unknown as ListDonationsQuery;
  const result = await donationService.listOneDonorDonations((req as any).user.sub, query);
  return res.status(200).json({ success: true, ...serialize(result) });
};

// Admin control panel
export const findAll = async (req: Request, res: Response) => {
  const query = req.query as unknown as ListDonationsQuery;
  const result = await donationService.listAllDonations(query);
  return res.status(200).json({ success: true, ...serialize(result) });
};

export const findDonorDonationsByAdmin = async (req: Request<DonorIdParams>, res: Response) => {
  const query = req.query as unknown as ListDonationsQuery;
  const donations = await donationService.listOneDonorDonations(req.params.donorId, query);
  return res.status(200).json({ success: true, ...serialize(donations) });
};


export const findOne = async (req: Request<DonationIdParams>, res: Response) => {
  const donation = await donationService.getById(req.params.id, (req as any).user);
  if (!donation) return res.status(404).json({ success: false, message: "Donation not found" });
  return res.status(200).json({ success: true, data: serialize(donation) });
};

// Inventory Manager control panel
export const findInventoryDonations = async (req: Request, res: Response) => {
  const query = req.query as unknown as ListDonationsQuery;
  const result = await donationService.listInventoryDonations(query);
  return res.status(200).json({ success: true, ...serialize(result) });
};

// Financial Manager control panel
export const findFinancialDonations = async (req: Request, res: Response) => {
  const query = req.query as unknown as ListDonationsQuery;
  const result = await donationService.listFinancialDonations(query);
  return res.status(200).json({ success: true, ...serialize(result) });
};

export const cancel = async (req: Request<DonationIdParams>, res: Response) => {
  const donation = await donationService.cancel(req.params.id, (req as any).user);
  return res.status(200).json({ success: true, data: serialize(donation) });
};

export const receiveFinancial = async (req: Request<DonationIdParams>, res: Response) => {
  const donation = await donationService.receiveFinancial(req.params.id, req.body as ReceiveFinancialDto, (req as any).user);
  return res.status(200).json({ success: true, data: serialize(donation) });
};

export const receiveInventory = async (req: Request<DonationIdParams>, res: Response) => {
  const donation = await donationService.receiveInventory(req.params.id, req.body as ReceiveInventoryDto, (req as any).user);
  return res.status(200).json({ success: true, data: serialize(donation) });
};

