import { parseId } from "../../../common/utils/parseId.js";
import * as transactionRepository from "./transaction.repository.js";
import * as accountRepository from "../accounts/account.repository.js";
import * as expenseRepository from "../expenses/expense.repository.js";
import * as projectRepository from "../../project/projects/project.repository.js";
import * as donationRepository from "../../donation/donations/donation.repository.js"; // Assuming exists
import type { CreateTransactionDto } from "./transaction.type.js";

// Validation to ensure the transaction payload makes sense
const validatePayload = (data: CreateTransactionDto) => {
  const { transactionType, sourceAccountId, destinationAccountId, projectId, expenseCategoryId, donationId } = data;

  if (transactionType === "DONATION" && !donationId) throw new Error("Donation ID is required for DONATION type");
  if (transactionType === "ALLOCATION" && (!projectId || !sourceAccountId)) throw new Error("Project ID and Source Account are required for ALLOCATION");
  if (transactionType === "EXPENSE" && (!expenseCategoryId || !sourceAccountId)) throw new Error("Expense Category and Source Account are required for EXPENSE");
  if (transactionType === "TRANSFER" && (!sourceAccountId || !destinationAccountId)) throw new Error("Both Source and Destination Accounts are required for TRANSFER");
};

export const create = async (data: CreateTransactionDto, createdById: string) => {
  validatePayload(data);

  // Verify entities exist
  if (data.sourceAccountId && !(await accountRepository.findById(parseId(data.sourceAccountId)))) throw new Error("Source account not found");
  if (data.destinationAccountId && !(await accountRepository.findById(parseId(data.destinationAccountId)))) throw new Error("Destination account not found");
  if (data.expenseCategoryId && !(await expenseRepository.findById(parseId(data.expenseCategoryId)))) throw new Error("Expense category not found");
  if (data.projectId && !(await projectRepository.findById(parseId(data.projectId)))) throw new Error("Project not found");

  return transactionRepository.create({
    transactionType: data.transactionType as any,
    amount: data.amount,
    currency: data.currency,
    ...(data.notes !== undefined && { notes: data.notes }),
    ...(data.sourceAccountId && { sourceAccountId: parseId(data.sourceAccountId) }),
    ...(data.destinationAccountId && { destinationAccountId: parseId(data.destinationAccountId) }),
    ...(data.projectId && { projectId: parseId(data.projectId) }),
    ...(data.expenseCategoryId && { expenseCategoryId: parseId(data.expenseCategoryId) }),
    ...(data.donationId && { donationId: parseId(data.donationId) }),
    createdById: parseId(createdById),
  });
};

export const list = async () => {
  return transactionRepository.findMany();
};

export const getById = async (id: string) => {
  const transaction = await transactionRepository.findById(parseId(id));
  if (!transaction) throw new Error("Transaction not found");
  return transaction;
};