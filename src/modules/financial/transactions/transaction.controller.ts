import type { Request, Response } from "express";
import * as transactionService from "./transaction.service.js";
import { serialize } from "../../../common/utils/serializer.js";
import { createTransactionSchema, listTransactionsQuerySchema } from "./transaction.schema.js";

type Params = { id: string };

export const create = async (req: Request, res: Response) => {
  const data = createTransactionSchema.parse(req.body);
  const transaction = await transactionService.create(data, (req as any).user);
  return res.status(201).json({ success: true, data: serialize(transaction) });
};

export const findAll = async (req: Request, res: Response) => {
  const query = listTransactionsQuerySchema.parse(req.query);
  const result = await transactionService.list(query, (req as any).user);
  return res.status(200).json({ success: true, ...serialize(result) });
};

export const findOne = async (req: Request<Params>, res: Response) => {
  const transaction = await transactionService.getById(req.params.id, (req as any).user);
  return res.status(200).json({ success: true, data: serialize(transaction) });
};