import type { Request, Response } from "express";
import * as expenseService from "./expense.service.js";
import { serialize } from "../../../common/utils/serializer.js";
import type { CreateExpenseDto, ExpenseParams, ListExpensesQuery, UpdateExpenseDto } from "./expense.type.js";

export const create = async (req: Request<{}, unknown, CreateExpenseDto>, res: Response) => {
  const category = await expenseService.create(req.body, (req as any).user);
  return res.status(201).json({ success: true, data: serialize(category) });
};

export const findAll = async (req: Request, res: Response) => {
  const result = await expenseService.list(req.query as unknown as ListExpensesQuery);
  return res.status(200).json({ success: true, ...serialize(result) });
};

export const findOne = async (req: Request<ExpenseParams>, res: Response) => {
  const category = await expenseService.getById(req.params.id);
  return res.status(200).json({ success: true, data: serialize(category) });
};

export const update = async (
  req: Request<ExpenseParams, unknown, UpdateExpenseDto>,
  res: Response,
) => {
  const category = await expenseService.update(req.params.id, req.body, (req as any).user);
  return res.status(200).json({ success: true, data: serialize(category) });
};