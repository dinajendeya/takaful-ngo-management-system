import type { Request, Response } from "express";
import * as expenseService from "./expense.service.js";
import { ExpenseWorkflowError } from "./expense.service.js";
import { serialize } from "../../../common/utils/serializer.js";
import type { CreateExpenseDto, ExpenseParams, ListExpensesQuery } from "./expense.type.js";

const respondWithWorkflowError = (error: unknown, res: Response) => {
  if (!(error instanceof ExpenseWorkflowError)) throw error;
  return res.status(error.statusCode).json({ success: false, message: error.message });
};

export const create = async (
  req: Request<{}, unknown, CreateExpenseDto>,
  res: Response,
) => {
  try {
    const expense = await expenseService.create(req.body, (req as any).user);
    return res.status(201).json({ success: true, data: serialize(expense) });
  } catch (error) {
    return respondWithWorkflowError(error, res);
  }
};

export const findAll = async (req: Request, res: Response) => {
  const result = await expenseService.list(req.query as unknown as ListExpensesQuery);
  return res.status(200).json({ success: true, ...serialize(result) });
};

export const findOne = async (req: Request<ExpenseParams>, res: Response) => {
  try {
    const expense = await expenseService.getById(req.params.id);
    return res.status(200).json({ success: true, data: serialize(expense) });
  } catch (error) {
    return respondWithWorkflowError(error, res);
  }
};
