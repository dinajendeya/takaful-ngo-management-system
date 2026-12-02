import type { Request, Response } from "express";
import * as accountService from "./account.service.js";
import { serialize } from "../../../common/utils/serializer.js";
import { createAccountSchema, listAccountsQuerySchema, updateAccountSchema } from "./account.schema.js";

type Params = { id: string };

export const create = async (req: Request, res: Response) => {
  const data = createAccountSchema.parse(req.body);
  const account = await accountService.create(data, (req as any).user);
  return res.status(201).json({ success: true, data: serialize(account) });
};

export const findAll = async (req: Request, res: Response) => {
  const query = listAccountsQuerySchema.parse(req.query);
  const result = await accountService.list(query);
  return res.status(200).json({ success: true, ...serialize(result) });
};

export const findOne = async (req: Request<Params>, res: Response) => {
  const account = await accountService.getById(req.params.id);
  return res.status(200).json({ success: true, data: serialize(account) });
};

export const update = async (req: Request<Params>, res: Response) => {
  const data = updateAccountSchema.parse(req.body);
  const account = await accountService.update(req.params.id, data, (req as any).user);
  return res.status(200).json({ success: true, data: serialize(account) });
};

export const deactivate = async (req: Request<Params>, res: Response) => {
  await accountService.deactivate(req.params.id, (req as any).user);
  return res.status(204).send();
};