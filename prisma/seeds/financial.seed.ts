import type { PrismaClient } from "../../src/generated/prisma/client.js";
import { Prisma } from "../../src/generated/prisma/client.js";
import {
  AuditAction,
  AuditEntityType,
  ExpenseCategoryEnum,
  FinancialTransactionType,
  PrincipalType,
  ProjectExpenseCategory,
  ProjectStatus,
  SalaryStatus,
  UserRole,
} from "../../src/generated/prisma/enums.js";
import type { AuditData } from "../../src/common/utils/audit.js";
import { recordAudit } from "../../src/common/utils/audit.js";
import * as accountRepository from "../../src/modules/financial/accounts/account.repository.js";
import * as projectFundRepository from "../../src/modules/project/project-funds/fund.repository.js";

type SeedTx = Prisma.TransactionClient;

type AccountSeed = {
  name: string;
  currency: "USD" | "ILS" | "JOD";
  isActive: boolean;
  createdByEmail: string;
  description: string;
};

type ExpenseSeed = {
  key: string;
  category: ExpenseCategoryEnum;
  accountName: string;
  amount: string;
  description: string;
};

type ProjectExpenseSeed = {
  key: string;
  projectName: string;
  currency: "USD" | "ILS" | "JOD";
  category: ProjectExpenseCategory;
  amount: string;
  description: string;
};

const accountsToSeed: AccountSeed[] = [
  {
    name: "Bank of Palestine - USD",
    currency: "USD",
    isActive: true,
    createdByEmail: "admin@takaful.org",
    description: "Primary USD operating account for humanitarian programmes.",
  },
  {
    name: "Bank of Palestine - ILS",
    currency: "ILS",
    isActive: true,
    createdByEmail: "admin@takaful.org",
    description: "Primary ILS operating account for local programme costs.",
  },
  {
    name: "Bank of Palestine - JOD",
    currency: "JOD",
    isActive: true,
    createdByEmail: "admin@takaful.org",
    description: "Primary JOD account for student support and regional payments.",
  },
  {
    name: "Jawal Pay - USD",
    currency: "USD",
    isActive: true,
    createdByEmail: "finance1@takaful.org",
    description: "Digital USD payment account for field operations.",
  },
  {
    name: "PalPay - ILS",
    currency: "ILS",
    isActive: false,
    createdByEmail: "finance1@takaful.org",
    description: "ILS digital payment account, currently inactive.",
  },
  {
    name: "PayPal - USD",
    currency: "USD",
    isActive: true,
    createdByEmail: "finance1@takaful.org",
    description: "Digital USD account for eligible international payments.",
  },
  {
    name: "Cash Box - ILS",
    currency: "ILS",
    isActive: true,
    createdByEmail: "admin@takaful.org",
    description: "Petty cash account for approved local operating expenses.",
  },
];

const openingBalances = [
  { accountName: "Bank of Palestine - USD", currency: "USD", amount: "100000.00" },
  { accountName: "Bank of Palestine - ILS", currency: "ILS", amount: "50000.00" },
  { accountName: "Bank of Palestine - JOD", currency: "JOD", amount: "5000.00" },
] as const;

const expensesToSeed: ExpenseSeed[] = [
  {
    key: "office-rent-q4-2026",
    category: ExpenseCategoryEnum.RENT,
    accountName: "Bank of Palestine - USD",
    amount: "1200.00",
    description: "Q4 2026 lease contribution for the Deir al-Balah relief coordination office.",
  },
  {
    key: "relief-fleet-fuel-q4-2026",
    category: ExpenseCategoryEnum.FUEL,
    accountName: "Bank of Palestine - ILS",
    amount: "1800.00",
    description: "Fuel for relief fleet movements between active distribution areas.",
  },
  {
    key: "office-utilities-q4-2026",
    category: ExpenseCategoryEnum.UTILITIES,
    accountName: "Bank of Palestine - USD",
    amount: "650.00",
    description: "Q4 2026 generator, communications, and office utility costs.",
  },
];

const projectExpensesToSeed: ProjectExpenseSeed[] = [
  {
    key: "orphan-school-procurement",
    projectName: "Orphan School Support 2026",
    currency: "USD",
    category: ProjectExpenseCategory.PROCUREMENT,
    amount: "2000.00",
    description: "Procurement of essential learning materials for enrolled children.",
  },
  {
    key: "ramadan-food-logistics",
    projectName: "Ramadan Food Assistance 2026",
    currency: "USD",
    category: ProjectExpenseCategory.LOGISTICS,
    amount: "1000.00",
    description: "Local transport and handling for planned Ramadan food assistance.",
  },
  {
    key: "emergency-shelter-logistics",
    projectName: "Emergency Shelter Assistance",
    currency: "USD",
    category: ProjectExpenseCategory.LOGISTICS,
    amount: "1500.00",
    description: "Transport and handling of emergency shelter materials to field sites.",
  },
];

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const recordSeedAuditOnce = async (
  tx: SeedTx,
  data: AuditData,
  seedMarker: string,
) => {
  const priorAudits = await tx.auditLog.findMany({
    where: {
      entityType: data.entityType,
      entityId: data.entityId,
      action: data.action,
    },
    select: { newValues: true },
  });
  if (priorAudits.some((audit) =>
    isObject(audit.newValues) && audit.newValues.seedMarker === seedMarker
  )) {
    return;
  }

  await recordAudit({
    ...data,
    newValues: {
      ...(isObject(data.newValues) ? data.newValues : {}),
      seedMarker,
    },
  }, tx);
};

const getAccountSnapshot = async (tx: SeedTx, accountId: bigint) => {
  const account = await tx.financialAccount.findUnique({ where: { id: accountId } });
  if (!account) throw new Error(`Financial account ${accountId} not found.`);
  const [balance, totalReceived, totalSpent] = await Promise.all([
    accountRepository.calculateBalance(accountId, tx),
    accountRepository.calculateTotalReceived(accountId, tx),
    accountRepository.calculateTotalSpent(accountId, tx),
  ]);
  return { ...account, balance, totalReceived, totalSpent };
};

const getProjectFundSnapshot = async (tx: SeedTx, projectFundId: bigint) => {
  const projectFund = await tx.projectFund.findUnique({
    where: { id: projectFundId },
    include: { project: true, financialAccount: true },
  });
  if (!projectFund) throw new Error(`Project fund ${projectFundId} not found.`);
  const [allocatedBalance, totalReceived, totalSpent] = await Promise.all([
    projectFundRepository.calculateBalance(projectFundId, tx),
    projectFundRepository.calculateTotalReceived(projectFundId, tx),
    projectFundRepository.calculateTotalSpent(projectFundId, tx),
  ]);
  return { ...projectFund, allocatedBalance, totalReceived, totalSpent };
};

export async function seedFinancial(prisma: PrismaClient) {
  console.log("  -> Seeding Financial Ledger...");

  await prisma.$transaction(async (tx) => {
    const [admin, financeManager] = await Promise.all([
      tx.user.findUnique({ where: { email: "admin@takaful.org" } }),
      tx.user.findUnique({ where: { email: "finance1@takaful.org" } }),
    ]);

    if (!admin?.isActive || admin.role !== UserRole.ADMIN) {
      throw new Error('Active administrator "admin@takaful.org" not found. Run seedUsers first.');
    }
    if (!financeManager?.isActive || financeManager.role !== UserRole.FINANCE_MANAGER) {
      throw new Error('Active finance manager "finance1@takaful.org" not found. Run seedUsers first.');
    }

    const usersByEmail = new Map([
      [admin.email, admin],
      [financeManager.email, financeManager],
    ]);
    const accountsByName = new Map<string, Awaited<ReturnType<typeof tx.financialAccount.upsert>>>();

    for (const accountSeed of accountsToSeed) {
      const creator = usersByEmail.get(accountSeed.createdByEmail);
      if (!creator) throw new Error(`Account creator "${accountSeed.createdByEmail}" was not fetched.`);

      const existing = await tx.financialAccount.findUnique({
        where: {
          name_currency: {
            name: accountSeed.name,
            currency: accountSeed.currency,
          },
        },
      });
      const account = await tx.financialAccount.upsert({
        where: {
          name_currency: {
            name: accountSeed.name,
            currency: accountSeed.currency,
          },
        },
        update: {
          description: accountSeed.description,
          isActive: accountSeed.isActive,
        },
        create: {
          name: accountSeed.name,
          currency: accountSeed.currency,
          description: accountSeed.description,
          isActive: accountSeed.isActive,
        },
      });
      accountsByName.set(account.name, account);

      await recordSeedAuditOnce(tx, {
        userId: creator.id,
        principalType: PrincipalType.USER,
        action: existing
          && (existing.description !== account.description || existing.isActive !== account.isActive)
          ? AuditAction.UPDATE
          : AuditAction.CREATE,
        entityType: AuditEntityType.FINANCIAL_ACCOUNT,
        entityId: account.id,
        ...(existing && { oldValues: existing }),
        newValues: { financialAccount: account },
      }, `financial-account:${account.id}`);
    }

    for (const balanceSeed of openingBalances) {
      const account = accountsByName.get(balanceSeed.accountName);
      if (!account) throw new Error(`Opening balance account "${balanceSeed.accountName}" was not seeded.`);

      const notes = `Seed opening balance ${balanceSeed.accountName} [seed:financial:v1:opening:${balanceSeed.currency}]`;
      const existing = await tx.financialTransaction.findFirst({
        where: {
          transactionType: FinancialTransactionType.ADJUSTMENT,
          destinationAccountId: account.id,
          notes,
        },
      });
      if (existing) continue;

      const oldAccount = await getAccountSnapshot(tx, account.id);
      const transaction = await tx.financialTransaction.create({
        data: {
          transactionType: FinancialTransactionType.ADJUSTMENT,
          amount: new Prisma.Decimal(balanceSeed.amount),
          currency: balanceSeed.currency,
          notes,
          destinationAccountId: account.id,
          createdById: admin.id,
        },
      });
      const newAccount = await getAccountSnapshot(tx, account.id);
      await recordSeedAuditOnce(tx, {
        userId: admin.id,
        principalType: PrincipalType.USER,
        action: AuditAction.ADJUSTMENT,
        entityType: AuditEntityType.FINANCIAL_TRANSACTION,
        entityId: transaction.id,
        oldValues: {
          sourceAccount: null,
          destinationAccount: oldAccount,
          projectFund: null,
          financialTransaction: null,
        },
        newValues: {
          sourceAccount: null,
          destinationAccount: newAccount,
          projectFund: null,
          financialTransaction: transaction,
        },
      }, `opening-adjustment:${balanceSeed.currency}`);
    }

    for (const expenseSeed of expensesToSeed) {
      const account = accountsByName.get(expenseSeed.accountName);
      if (!account) throw new Error(`Expense account "${expenseSeed.accountName}" was not seeded.`);

      const existingExpense = await tx.expense.findFirst({
        where: { description: expenseSeed.description },
      });
      const amount = new Prisma.Decimal(expenseSeed.amount);
      if (existingExpense && (
        existingExpense.category !== expenseSeed.category
        || existingExpense.financialAccountId !== account.id
        || !existingExpense.amount.equals(amount)
      )) {
        throw new Error(`Existing seeded expense "${expenseSeed.key}" has inconsistent values.`);
      }

      const oldAccount = await getAccountSnapshot(tx, account.id);
      const expense = existingExpense ?? await tx.expense.create({
        data: {
          category: expenseSeed.category,
          amount,
          financialAccountId: account.id,
          createdById: financeManager.id,
          description: expenseSeed.description,
        },
      });
      const existingTransaction = await tx.financialTransaction.findUnique({
        where: { expenseCategoryId: expense.id },
      });
      const transaction = existingTransaction ?? await tx.financialTransaction.create({
        data: {
          transactionType: FinancialTransactionType.EXPENSE,
          amount,
          currency: account.currency,
          notes: `Seed expense ${expenseSeed.key}`,
          sourceAccountId: account.id,
          expenseCategoryId: expense.id,
          createdById: financeManager.id,
        },
      });
      if (transaction.transactionType !== FinancialTransactionType.EXPENSE
        || transaction.currency !== account.currency
        || transaction.sourceAccountId !== account.id
        || !transaction.amount.equals(amount)) {
        throw new Error(`Existing transaction for expense "${expenseSeed.key}" is inconsistent.`);
      }

      const newAccount = await getAccountSnapshot(tx, account.id);
      await recordSeedAuditOnce(tx, {
        userId: financeManager.id,
        principalType: PrincipalType.USER,
        action: AuditAction.EXPENSE,
        entityType: AuditEntityType.FINANCIAL_TRANSACTION,
        entityId: transaction.id,
        oldValues: {
          sourceAccount: oldAccount,
          destinationAccount: null,
          projectFund: null,
          financialTransaction: null,
        },
        newValues: {
          sourceAccount: newAccount,
          destinationAccount: null,
          projectFund: null,
          financialTransaction: transaction,
        },
      }, `expense-transaction:${expenseSeed.key}`);
      await recordSeedAuditOnce(tx, {
        userId: financeManager.id,
        principalType: PrincipalType.USER,
        action: AuditAction.CREATE,
        entityType: AuditEntityType.EXPENSE,
        entityId: expense.id,
        oldValues: null,
        newValues: { expense, financialTransaction: transaction },
      }, `expense:${expenseSeed.key}`);
    }

    const usdAccount = accountsByName.get("Bank of Palestine - USD");
    if (!usdAccount) throw new Error("The primary USD account was not seeded.");
    const selectedSalaryEmails = new Set([
      "finance2@takaful.org",
      "inventory1@takaful.org",
      "inventory2@takaful.org",
    ]);
    const pendingPayments = await tx.salaryPayment.findMany({
      where: {
        status: SalaryStatus.PENDING,
        month: 11,
        year: 2026,
        financialTransaction: { is: null },
      },
      include: {
        userSalary: { include: { user: true } },
        financialTransaction: true,
      },
      orderBy: { id: "asc" },
    });

    for (const payment of pendingPayments) {
      if (!selectedSalaryEmails.has(payment.userSalary.user.email)
        || payment.userSalary.currency !== usdAccount.currency) {
        continue;
      }

      const oldAccount = await getAccountSnapshot(tx, usdAccount.id);
      const amount = payment.netAmount;
      if (oldAccount.balance.lessThan(amount)) {
        throw new Error(`Insufficient USD funds to pay salary payment ${payment.id}.`);
      }

      const notes = `Seed salary payment ${payment.userSalary.user.email} 2026-11`;
      const transaction = await tx.financialTransaction.create({
        data: {
          transactionType: FinancialTransactionType.SALARY,
          amount,
          currency: usdAccount.currency,
          notes,
          sourceAccountId: usdAccount.id,
          salaryPaymentId: payment.id,
          createdById: financeManager.id,
        },
      });
      const paidAt = new Date(Date.UTC(payment.year, payment.month, 0));
      const updatedPayment = await tx.salaryPayment.update({
        where: { id: payment.id },
        data: {
          status: SalaryStatus.PAID,
          paidAt,
          financialAccountId: usdAccount.id,
        },
      });
      const newAccount = await getAccountSnapshot(tx, usdAccount.id);

      await recordSeedAuditOnce(tx, {
        userId: financeManager.id,
        principalType: PrincipalType.USER,
        action: AuditAction.PAY_SALARY,
        entityType: AuditEntityType.FINANCIAL_TRANSACTION,
        entityId: transaction.id,
        oldValues: {
          sourceAccount: oldAccount,
          destinationAccount: null,
          projectFund: null,
          salaryPayment: payment,
          financialTransaction: null,
        },
        newValues: {
          sourceAccount: newAccount,
          destinationAccount: null,
          projectFund: null,
          salaryPayment: updatedPayment,
          financialTransaction: transaction,
        },
      }, `salary-transaction:${payment.id}`);
      await recordSeedAuditOnce(tx, {
        userId: financeManager.id,
        principalType: PrincipalType.USER,
        action: AuditAction.PAY_SALARY,
        entityType: AuditEntityType.SALARY,
        entityId: payment.id,
        oldValues: payment,
        newValues: { salaryPayment: updatedPayment, financialTransaction: transaction },
      }, `salary-payment-paid:${payment.id}`);
    }

    const projects = await tx.project.findMany({
      where: { status: ProjectStatus.ACTIVE },
      include: {
        projectParcels: { select: { id: true } },
        monetaryAids: { select: { currency: true } },
      },
      orderBy: { name: "asc" },
    });
    const fundByProjectCurrency = new Map<string, Awaited<ReturnType<typeof tx.projectFund.upsert>>>();

    for (const project of projects) {
      if (project.projectParcels.length === 0 && project.monetaryAids.length === 0) continue;

      const currencies = new Set(project.monetaryAids.map((aid) => aid.currency));
      if (currencies.size === 0) currencies.add("USD");

      for (const currency of currencies) {
        if (currency !== "USD" && currency !== "ILS" && currency !== "JOD") {
          throw new Error(`Unsupported project-fund currency "${currency}" for "${project.name}".`);
        }
        const accountName = `Bank of Palestine - ${currency}`;
        const account = accountsByName.get(accountName);
        if (!account) throw new Error(`No seeded financial account exists for currency "${currency}".`);

        const hasMonetaryAid = project.monetaryAids.length > 0;
        const allocationAmount = new Prisma.Decimal(hasMonetaryAid
          ? currency === "JOD" ? "4000.00" : currency === "ILS" ? "20000.00" : "30000.00"
          : "10000.00");
        const fundKey = `${project.id}:${account.id}`;
        const existingFund = await projectFundRepository.findByProjectFinancialAccount(
          project.id,
          account.id,
          tx,
        );
        const fund = await projectFundRepository.upsertForDonation(project.id, account.id, tx);
        fundByProjectCurrency.set(`${project.name}:${currency}`, fund);

        const notes = `Seed allocation for ${project.name} [seed:financial:v1:allocation:${project.id}:${currency}]`;
        const existingTransaction = await tx.financialTransaction.findFirst({
          where: {
            transactionType: FinancialTransactionType.ALLOCATION,
            projectFundId: fund.id,
            notes,
          },
        });
        if (existingTransaction) continue;

        const available = await accountRepository.calculateAvailableForAllocation(account.id, tx);
        if (available.lessThan(allocationAmount)) {
          throw new Error(
            `Insufficient ${currency} funds to allocate ${allocationAmount.toFixed(2)} to "${project.name}".`,
          );
        }

        const oldAccount = await getAccountSnapshot(tx, account.id);
        const oldFund = existingFund
          ? await getProjectFundSnapshot(tx, fund.id)
          : null;
        const transaction = await tx.financialTransaction.create({
          data: {
            transactionType: FinancialTransactionType.ALLOCATION,
            amount: allocationAmount,
            currency,
            notes,
            sourceAccountId: account.id,
            projectFundId: fund.id,
            createdById: financeManager.id,
          },
        });
        const [newAccount, newFund] = await Promise.all([
          getAccountSnapshot(tx, account.id),
          getProjectFundSnapshot(tx, fund.id),
        ]);

        await recordSeedAuditOnce(tx, {
          userId: financeManager.id,
          principalType: PrincipalType.USER,
          action: AuditAction.PROCESS,
          entityType: AuditEntityType.FINANCIAL_TRANSACTION,
          entityId: transaction.id,
          projectId: project.id,
          oldValues: {
            sourceAccount: oldAccount,
            destinationAccount: null,
            projectFund: oldFund,
            financialTransaction: null,
          },
          newValues: {
            sourceAccount: newAccount,
            destinationAccount: null,
            projectFund: newFund,
            financialTransaction: transaction,
          },
        }, `project-allocation:${fundKey}`);

        if (!existingFund) {
          await recordSeedAuditOnce(tx, {
            userId: financeManager.id,
            principalType: PrincipalType.USER,
            action: AuditAction.PROCESS,
            entityType: AuditEntityType.PROJECT,
            entityId: project.id,
            projectId: project.id,
            oldValues: { projectFund: null },
            newValues: { projectFund: newFund, financialTransaction: transaction },
          }, `project-fund:${fund.id}`);
        }
      }
    }

    for (const expenseSeed of projectExpensesToSeed) {
      const project = projects.find((candidate) => candidate.name === expenseSeed.projectName);
      if (!project) {
        throw new Error(`Active project "${expenseSeed.projectName}" required for project expense was not found.`);
      }
      const fund = fundByProjectCurrency.get(`${project.name}:${expenseSeed.currency}`);
      if (!fund) throw new Error(`Project fund for "${project.name}" in ${expenseSeed.currency} was not seeded.`);
      const account = accountsByName.get(`Bank of Palestine - ${expenseSeed.currency}`);
      if (!account) throw new Error(`Financial account for ${expenseSeed.currency} was not seeded.`);

      const description = `${expenseSeed.description} [seed:financial:v1:project-expense:${expenseSeed.key}]`;
      const existingExpense = await tx.projectExpense.findFirst({
        where: { projectFundId: fund.id, description },
      });
      const amount = new Prisma.Decimal(expenseSeed.amount);
      if (existingExpense && (
        existingExpense.category !== expenseSeed.category
        || !existingExpense.amount.equals(amount)
      )) {
        throw new Error(`Existing project expense "${expenseSeed.key}" has inconsistent values.`);
      }

      const oldAccount = await getAccountSnapshot(tx, account.id);
      const oldFund = await getProjectFundSnapshot(tx, fund.id);
      const expense = existingExpense ?? await tx.projectExpense.create({
        data: {
          projectFundId: fund.id,
          category: expenseSeed.category,
          amount,
          description,
          createdById: financeManager.id,
        },
      });
      const existingTransaction = await tx.financialTransaction.findUnique({
        where: { projectExpenseId: expense.id },
      });
      const transaction = existingTransaction ?? await tx.financialTransaction.create({
        data: {
          transactionType: FinancialTransactionType.PROJECT_EXPENSE,
          amount,
          currency: expenseSeed.currency,
          notes: `Seed project expense ${expenseSeed.key}`,
          sourceAccountId: account.id,
          projectFundId: fund.id,
          projectExpenseId: expense.id,
          createdById: financeManager.id,
        },
      });
      if (transaction.transactionType !== FinancialTransactionType.PROJECT_EXPENSE
        || transaction.currency !== expenseSeed.currency
        || transaction.sourceAccountId !== account.id
        || transaction.projectFundId !== fund.id
        || !transaction.amount.equals(amount)) {
        throw new Error(`Existing transaction for project expense "${expenseSeed.key}" is inconsistent.`);
      }
      if (!existingTransaction) await projectFundRepository.touch(fund.id, tx);
      const [newAccount, newFund] = await Promise.all([
        getAccountSnapshot(tx, account.id),
        getProjectFundSnapshot(tx, fund.id),
      ]);

      await recordSeedAuditOnce(tx, {
        userId: financeManager.id,
        principalType: PrincipalType.USER,
        action: AuditAction.PROCESS,
        entityType: AuditEntityType.FINANCIAL_TRANSACTION,
        entityId: transaction.id,
        projectId: project.id,
        oldValues: {
          sourceAccount: oldAccount,
          projectFund: oldFund,
          projectExpense: null,
          financialTransaction: null,
        },
        newValues: {
          sourceAccount: newAccount,
          projectFund: newFund,
          projectExpense: expense,
          financialTransaction: transaction,
        },
      }, `project-expense-transaction:${expenseSeed.key}`);
      await recordSeedAuditOnce(tx, {
        userId: financeManager.id,
        principalType: PrincipalType.USER,
        action: AuditAction.CREATE,
        entityType: AuditEntityType.PROJECT_EXPENSE,
        entityId: expense.id,
        projectId: project.id,
        oldValues: null,
        newValues: { projectExpense: expense, financialTransaction: transaction },
      }, `project-expense:${expenseSeed.key}`);
    }
  }, { timeout: 60_000 });

  console.log("  ✅ Financial accounts, ledger transactions, expenses, salaries, and project funds seeded.");
}
