import type { Request, Response } from "express";
import * as transactionService from "./transaction.service.js";
import { serialize } from "../../../common/utils/serializer.js";
import { listProjectTransactionsQuerySchema } from "./transaction.schema.js";

type Params = { id: string };

export const findAll = async (req: Request, res: Response) => {
  const query = listProjectTransactionsQuerySchema.parse(req.query);
  const result = await transactionService.list(query);
  return res.status(200).json({ success: true, ...serialize(result) });
};

export const findOne = async (req: Request<Params>, res: Response) => {
  const projectTransaction = await transactionService.getById(req.params.id);
  return res.status(200).json({ success: true, data: serialize(projectTransaction) });
};