import type { Request, Response } from "express";
import { serialize } from "../../../common/utils/serializer.js";
import * as donorAccountService from "./donor-account.service.js";
import {
  closeDonorAccountSchema,
  createDonorAccountSchema,
  listDonorAccountsQuerySchema,
  updateDonorAccountSchema,
} from "./donor-account.schema.js";
import type {
  AccountIdParams,
  DonorAccountParams,
  DonorIdParams,
} from "./donor-account.types.js";

export const listMyAccounts = async (req: Request, res: Response) => {
  const query = listDonorAccountsQuerySchema.parse(req.query);
  const result = await donorAccountService.listMyAccounts((req as any).user.sub, query);
  return res.status(200).json({ success: true, ...serialize(result) });
};

export const getMyAccount = async (req: Request<AccountIdParams>, res: Response) => {
  const account = await donorAccountService.getMyAccount(
    (req as any).user.sub,
    req.params.accountId,
  );
  if (!account) {
    return res.status(404).json({ success: false, message: "Donor account not found" });
  }
  return res.status(200).json({ success: true, data: serialize(account) });
};

export const createMyAccount = async (req: Request, res: Response) => {
  const { currency } = createDonorAccountSchema.parse(req.body);
  const account = await donorAccountService.createMyAccount(
    (req as any).user.sub,
    currency,
    (req as any).user,
  );
  return res.status(201).json({ success: true, data: serialize(account) });
};

export const closeMyAccount = async (req: Request<AccountIdParams>, res: Response) => {
  closeDonorAccountSchema.parse(req.body);
  const account = await donorAccountService.updateMyAccount(
    (req as any).user.sub,
    req.params.accountId,
    (req as any).user,
  );
  return res.status(200).json({ success: true, data: serialize(account) });
};

export const listAccountsForDonor = async (req: Request<DonorIdParams>, res: Response) => {
  const query = listDonorAccountsQuerySchema.parse(req.query);
  const result = await donorAccountService.listAccountsForDonor(req.params.donorId, query);
  return res.status(200).json({ success: true, ...serialize(result) });
};

export const getAccountForDonor = async (req: Request<DonorAccountParams>, res: Response) => {
  const account = await donorAccountService.getAccountForDonor(
    req.params.donorId,
    req.params.accountId,
  );
  if (!account) {
    return res.status(404).json({ success: false, message: "Donor account not found" });
  }
  return res.status(200).json({ success: true, data: serialize(account) });
};

export const updateDonorAccount = async (req: Request<DonorAccountParams>, res: Response) => {
  const data = updateDonorAccountSchema.parse(req.body);
  const account = await donorAccountService.updateDonorAccount(
    req.params.donorId,
    req.params.accountId,
    data,
    (req as any).user,
  );
  return res.status(200).json({ success: true, data: serialize(account) });
};
