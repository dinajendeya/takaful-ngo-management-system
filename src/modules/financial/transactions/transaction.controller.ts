import type { Request, Response } from "express";
import * as transactionService from "./transaction.service.js";
import { serialize } from "../../../common/utils/serializer.js";
import type { CreateTransactionDto, ListTransactionsQuery, TransactionParams } from "./transaction.type.js";

export const create = async (req: Request<{}, unknown, CreateTransactionDto>, res: Response) => {
  const transaction = await transactionService.create(req.body, (req as any).user);
  return res.status(201).json({ success: true, data: serialize(transaction) });
};

export const findAll = async (req: Request, res: Response) => {
  const result = await transactionService.list(
    req.query as unknown as ListTransactionsQuery,
    (req as any).user,
  );
  return res.status(200).json({ success: true, ...serialize(result) });
};

export const findOne = async (req: Request<TransactionParams>, res: Response) => {
  const transaction = await transactionService.getById(req.params.id, (req as any).user);
  return res.status(200).json({ success: true, data: serialize(transaction) });
};