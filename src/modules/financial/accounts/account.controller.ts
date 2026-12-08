import type { Request, Response } from "express";
import * as accountService from "./account.service.js";
import { AccountConflictError } from "./account.service.js";
import { serialize } from "../../../common/utils/serializer.js";
import type { AccountParams, CreateAccountDto, ListAccountsQuery, UpdateAccountDto } from "./account.type.js";

export const create = async (req: Request<{}, unknown, CreateAccountDto>, res: Response) => {
  try {
    const account = await accountService.create(req.body, (req as any).user);
    return res.status(201).json({ success: true, data: serialize(account) });
  } catch (error) {
    if (error instanceof AccountConflictError) {
      return res.status(409).json({ success: false, message: error.message });
    }
    throw error;
  }
};

export const findAll = async (req: Request, res: Response) => {
  const result = await accountService.list(req.query as unknown as ListAccountsQuery);
  return res.status(200).json({ success: true, ...serialize(result) });
};

export const findOne = async (req: Request<AccountParams>, res: Response) => {
  const account = await accountService.getById(req.params.id);
  return res.status(200).json({ success: true, data: serialize(account) });
};

export const update = async (
  req: Request<AccountParams, unknown, UpdateAccountDto>,
  res: Response,
) => {
  try {
    const account = await accountService.update(req.params.id, req.body, (req as any).user);
    return res.status(200).json({ success: true, data: serialize(account) });
  } catch (error) {
    if (error instanceof AccountConflictError) {
      return res.status(409).json({ success: false, message: error.message });
    }
    throw error;
  }
};

export const deactivate = async (req: Request<AccountParams>, res: Response) => {
  await accountService.deactivate(req.params.id, (req as any).user);
  return res.status(204).send();
};