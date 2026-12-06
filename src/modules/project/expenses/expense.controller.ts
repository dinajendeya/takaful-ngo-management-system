import type { Request, Response } from "express";
import * as expenseService from "./expense.service.js";
import { serialize } from "../../../common/utils/serializer.js";
import type {
  CreateProjectExpenseDto,
  ListProjectExpensesQuery,
  ProjectExpenseParams,
} from "./expense.types.js";

export const create = async (req: Request<{}, unknown, CreateProjectExpenseDto>, res: Response) => {
  const expense = await expenseService.create(req.body, (req as any).user);
  return res.status(201).json({ success: true, data: serialize(expense) });
};

export const findAll = async (req: Request, res: Response) => {
  const result = await expenseService.list(
    req.query as unknown as ListProjectExpensesQuery,
    (req as any).user,
  );
  return res.status(200).json({ success: true, ...serialize(result) });
};

export const findOne = async (req: Request<ProjectExpenseParams>, res: Response) => {
  const expense = await expenseService.getById(req.params.id, (req as any).user);
  return res.status(200).json({ success: true, data: serialize(expense) });
};