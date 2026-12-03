import type { Request, Response } from "express";
import * as expenseService from "./expense.service.js";
import { serialize } from "../../../common/utils/serializer.js";
import { createProjectExpenseSchema, listProjectExpensesQuerySchema } from "./expense.schema.js";

type Params = { id: string };

export const create = async (req: Request, res: Response) => {
  const data = createProjectExpenseSchema.parse(req.body);
  const expense = await expenseService.create(data, (req as any).user);
  return res.status(201).json({ success: true, data: serialize(expense) });
};

export const findAll = async (req: Request, res: Response) => {
  const query = listProjectExpensesQuerySchema.parse(req.query);
  const result = await expenseService.list(query, (req as any).user);
  return res.status(200).json({ success: true, ...serialize(result) });
};

export const findOne = async (req: Request<Params>, res: Response) => {
  const expense = await expenseService.getById(req.params.id, (req as any).user);
  return res.status(200).json({ success: true, data: serialize(expense) });
};