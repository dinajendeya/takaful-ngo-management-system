import { parseId } from "../../../common/utils/parseId.js";
import * as expenseRepository from "./expense.repository.js";
import type { CreateExpenseDto, UpdateExpenseDto } from "./expense.type.js";

export const create = async (data: CreateExpenseDto) => {
  if (await expenseRepository.findByName(data.name)) {
    throw new Error("An expense category with this name already exists");
  }
  return expenseRepository.create(data);
};

export const list = async () => {
  return expenseRepository.findMany();
};

export const getById = async (id: string) => {
  const category = await expenseRepository.findById(parseId(id));
  if (!category) throw new Error("Expense category not found");
  return category;
};

export const update = async (id: string, data: UpdateExpenseDto) => {
  const categoryId = parseId(id);
  if (!(await expenseRepository.findById(categoryId))) {
    throw new Error("Expense category not found");
  }
  if (data.name) {
    const existing = await expenseRepository.findByName(data.name);
    if (existing && existing.id !== categoryId) {
      throw new Error("An expense category with this name already exists");
    }
  }
  return expenseRepository.update(categoryId, data);
};