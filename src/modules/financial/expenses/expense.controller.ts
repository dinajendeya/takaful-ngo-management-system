import type { Request, Response } from "express";
import * as expenseService from "./expense.service.js";
import { serialize } from "../../../common/utils/serializer.js";
import { createExpenseSchema, listExpensesQuerySchema, updateExpenseSchema } from "./expense.schema.js";

type Params = { id: string };

export const create = async (req: Request, res: Response) => {
  const data = createExpenseSchema.parse(req.body);
  const category = await expenseService.create(data, (req as any).user);
  return res.status(201).json({ success: true, data: serialize(category) });
};

export const findAll = async (req: Request, res: Response) => {
  const query = listExpensesQuerySchema.parse(req.query);
  const result = await expenseService.list(query);
  return res.status(200).json({ success: true, ...serialize(result) });
};

export const findOne = async (req: Request<Params>, res: Response) => {
  const category = await expenseService.getById(req.params.id);
  return res.status(200).json({ success: true, data: serialize(category) });
};

export const update = async (req: Request<Params>, res: Response) => {
  const data = updateExpenseSchema.parse(req.body);
  const category = await expenseService.update(req.params.id, data, (req as any).user);
  return res.status(200).json({ success: true, data: serialize(category) });
};