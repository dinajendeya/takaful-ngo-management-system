import { parseId } from "../../../common/utils/parseId.js";
import { buildPaginationMeta, getPagination } from "../../../common/utils/pagination.js";
import type { AuthUser } from "../../../common/types/auth-user.js";
import { recordAudit } from "../../../common/utils/audit.js";
import * as accountRepository from "../../financial/accounts/account.repository.js";
import * as contractRepository from "../contracts/contract.repository.js";
import { AuditAction, AuditEntityType, SalaryStatus } from "../../../generated/prisma/enums.js";
import { Prisma } from "../../../generated/prisma/client.js";
import * as paymentRepository from "./payment.repository.js";
import type {
  GeneratePayrollDto,
  ListPaymentsQuery,
  PaySalaryDto,
  UpdatePendingPaymentDto,
} from "./payment.types.js";

const calculateNetAmount = (
  baseAmount: Prisma.Decimal,
  bonuses: Prisma.Decimal,
  deductions: Prisma.Decimal,
) => baseAmount.plus(bonuses).minus(deductions);

const financialAccountSnapshot = async (id: bigint, tx: Prisma.TransactionClient) => {
  const account = await accountRepository.findById(id, tx);
  if (!account) throw new Error("Financial account not found while creating salary audit snapshot");
  const [balance, totalReceived, totalSpent] = await Promise.all([
    accountRepository.calculateBalance(id, tx),
    accountRepository.calculateTotalReceived(id, tx),
    accountRepository.calculateTotalSpent(id, tx),
  ]);
  return { ...account, balance, totalReceived, totalSpent };
};

export const generatePayroll = async (
  data: GeneratePayrollDto,
  requestUser: AuthUser,
) => {
  const monthStart = new Date(Date.UTC(data.year, data.month - 1, 1));
  const monthEnd = new Date(Date.UTC(data.year, data.month, 0));
  const createdById = parseId(requestUser.sub);

  return paymentRepository.withTransaction(async (tx) => {
    const contracts = await contractRepository.findActiveForPeriod(monthStart, monthEnd, tx);
    const result = await paymentRepository.createManyPending(
      contracts.map((contract) => ({
        userSalaryId: contract.id,
        month: data.month,
        year: data.year,
        baseAmount: contract.baseAmount,
        deductions: new Prisma.Decimal(0),
        bonuses: new Prisma.Decimal(0),
        netAmount: contract.baseAmount,
        createdById,
      })),
      tx,
    );
    return {
      month: data.month,
      year: data.year,
      eligibleContracts: contracts.length,
      createdPayments: result.count,
      skippedExistingPayments: contracts.length - result.count,
    };
  });
};

export const listPayments = async (query: ListPaymentsQuery) => {
  const { skip, take, page, limit } = getPagination(query.page, query.limit);
  const filters = {
    ...(query.status !== undefined && { status: query.status }),
    ...(query.month !== undefined && { month: query.month }),
    ...(query.year !== undefined && { year: query.year }),
    ...(query.userId !== undefined && { userId: parseId(query.userId) }),
  };
  const [data, total] = await Promise.all([
    paymentRepository.findMany(filters, skip, take),
    paymentRepository.count(filters),
  ]);
  return { data, meta: buildPaginationMeta(total, page, limit) };
};

export const getPaymentById = async (idValue: string) => {
  const payment = await paymentRepository.findById(parseId(idValue));
  if (!payment) throw new Error("Salary payment not found");
  return payment;
};

export const updatePendingPayment = async (
  idValue: string,
  data: UpdatePendingPaymentDto,
  requestUser: AuthUser,
) => {
  const paymentId = parseId(idValue);
  const userId = parseId(requestUser.sub);

  return paymentRepository.withTransaction(async (tx) => {
    await paymentRepository.lockPayment(paymentId, tx);
    const oldPayment = await paymentRepository.findById(paymentId, tx);
    if (!oldPayment) throw new Error("Salary payment not found");
    if (oldPayment.status !== SalaryStatus.PENDING) {
      throw new Error("Only pending salary payments can be updated");
    }

    const deductions = data.deductions === undefined
      ? oldPayment.deductions
      : new Prisma.Decimal(data.deductions);
    const bonuses = data.bonuses === undefined
      ? oldPayment.bonuses
      : new Prisma.Decimal(data.bonuses);
    const netAmount = calculateNetAmount(oldPayment.baseAmount, bonuses, deductions);
    if (netAmount.lessThanOrEqualTo(0)) {
      throw new Error("Salary net amount must be greater than zero");
    }

    const updatedPayment = await paymentRepository.updateAmounts(
      paymentId,
      { deductions, bonuses, netAmount },
      tx,
    );
    await recordAudit({
      userId,
      principalType: requestUser.principalType,
      action: AuditAction.UPDATE,
      entityType: AuditEntityType.SALARY,
      entityId: paymentId,
      oldValues: { salaryPayment: oldPayment },
      newValues: { salaryPayment: updatedPayment },
    }, tx);
    return updatedPayment;
  });
};

export const paySalary = async (
  paymentIdValue: string,
  data: PaySalaryDto,
  requestUser: AuthUser,
) => {
  const paymentId = parseId(paymentIdValue);
  const financialAccountId = parseId(data.financialAccountId);
  const userId = parseId(requestUser.sub);

  return paymentRepository.withTransaction(async (tx) => {
    await paymentRepository.lockPayment(paymentId, tx);
    const payment = await paymentRepository.findById(paymentId, tx);
    if (!payment) throw new Error("Salary payment not found");
    if (payment.status !== SalaryStatus.PENDING) {
      throw new Error("Only pending salary payments can be paid");
    }

    await accountRepository.lockForPosting(financialAccountId, tx);
    const account = await accountRepository.findById(financialAccountId, tx);
    if (!account || !account.isActive) throw new Error("Financial account not found or inactive");
    if (account.currency !== payment.userSalary.currency) {
      throw new Error("Financial account currency must match the salary currency");
    }

    const netAmount = calculateNetAmount(
      payment.baseAmount,
      payment.bonuses,
      payment.deductions,
    );
    if (netAmount.lessThanOrEqualTo(0)) {
      throw new Error("Salary net amount must be greater than zero");
    }

    const balance = await accountRepository.calculateBalance(financialAccountId, tx);
    if (balance.lessThan(netAmount)) {
      throw new Error("Financial account has insufficient funds");
    }

    const oldAccount = await financialAccountSnapshot(financialAccountId, tx);
    const transaction = await paymentRepository.createSalaryTransaction({
      salaryPaymentId: paymentId,
      sourceAccountId: financialAccountId,
      amount: netAmount,
      currency: account.currency,
      createdById: userId,
    }, tx);
    const paidAt = new Date();
    const updatedPayment = await paymentRepository.markPaid(
      paymentId,
      financialAccountId,
      netAmount,
      paidAt,
      tx,
    );
    const newAccount = await financialAccountSnapshot(financialAccountId, tx);

    await recordAudit({
      userId,
      principalType: requestUser.principalType,
      action: AuditAction.PAY_SALARY,
      entityType: AuditEntityType.SALARY,
      entityId: paymentId,
      oldValues: {
        salaryPayment: payment,
        financialAccount: oldAccount,
        financialTransaction: null,
      },
      newValues: {
        salaryPayment: updatedPayment,
        financialAccount: newAccount,
        financialTransaction: transaction,
      },
    }, tx);
    return updatedPayment;
  });
};
