import type { Request, Response } from "express";
import * as transactionService from "./transaction.service.js";
import { serialize } from "../../../common/utils/serializer.js";
import type { CreateTransactionDto, ListTransactionsQuery } from "./transaction.types.js";

type Params = { id: string };

export const create = async (req: Request, res: Response) => {
  const transaction = await transactionService.create(req.body as CreateTransactionDto, req.user!.sub, req.user!);
  return res.status(201).json({ success: true, data: serialize(transaction) });
};

export const findAll = async (req: Request, res: Response) => {
  const query = req.query as unknown as ListTransactionsQuery;
  const result = await transactionService.list(query);
  return res.status(200).json({ success: true, ...serialize(result) });
};

export const findOne = async (req: Request<Params>, res: Response) => {
  const transaction = await transactionService.getById(req.params.id);
  return res.status(200).json({ success: true, data: serialize(transaction) });
};