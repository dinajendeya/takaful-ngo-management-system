import { describe, expect, it } from "vitest";
import request from "supertest";
import app from "../../../../../src/app.js";
import {
  AuditAction,
  AuditEntityType,
  FinancialTransactionType,
  UserRole,
} from "../../../../../src/generated/prisma/enums.js";
import * as accountRepository from "../../../../../src/modules/financial/accounts/account.repository.js";
import { prisma } from "../../../../../src/lib/prisma.js";
import { createTestFinancialAccount } from "../../../../builders/financial-account.builder.js";
import { createTestAccessToken, createTestUser } from "../../../../builders/user.builder.js";

describe("financial account adjustments", () => {
  it("adds a ledger credit and audits the before-and-after balance", async () => {
    const admin = await createTestUser({ role: UserRole.ADMIN });
    const account = await createTestFinancialAccount({ currency: "USD" });
    expect((await accountRepository.calculateBalance(account.id)).toNumber()).toBe(0);

    const response = await request(app)
      .post("/api/financial/transactions/adjustment")
      .set("Authorization", `Bearer ${createTestAccessToken(admin)}`)
      .send({
        destinationAccountId: account.id.toString(),
        amount: 250,
        notes: "Opening balance correction",
      })
      .expect(201);

    expect(response.body.data).toMatchObject({
      transactionType: FinancialTransactionType.ADJUSTMENT,
      amount: "250",
      currency: "USD",
      sourceAccountId: null,
      destinationAccountId: account.id.toString(),
      notes: "Opening balance correction",
    });
    expect((await accountRepository.calculateBalance(account.id)).toNumber()).toBe(250);

    const audit = await prisma.auditLog.findFirstOrThrow({
      where: {
        entityType: AuditEntityType.FINANCIAL_TRANSACTION,
        entityId: BigInt(response.body.data.id),
        action: AuditAction.ADJUSTMENT,
      },
    });
    expect(audit.oldValues).toMatchObject({
      sourceAccount: null,
      destinationAccount: { balance: "0" },
    });
    expect(audit.newValues).toMatchObject({
      destinationAccount: { balance: "250" },
      financialTransaction: { transactionType: FinancialTransactionType.ADJUSTMENT },
    });

    const filteredList = await request(app)
      .get("/api/financial/transactions?transactionType=ADJUSTMENT")
      .set("Authorization", `Bearer ${createTestAccessToken(admin)}`)
      .expect(200);
    expect(filteredList.body.data.map((transaction: { id: string }) => transaction.id))
      .toEqual([response.body.data.id]);

    const unfilteredList = await request(app)
      .get("/api/financial/transactions")
      .set("Authorization", `Bearer ${createTestAccessToken(admin)}`)
      .expect(200);
    expect(unfilteredList.body.data.map((transaction: { id: string }) => transaction.id))
      .toContain(response.body.data.id);
  });

  it("allows finance managers to adjust but blocks other roles", async () => {
    const financeManager = await createTestUser({ role: UserRole.FINANCE_MANAGER });
    const branchManager = await createTestUser({ role: UserRole.BRANCH_MANAGER });
    const account = await createTestFinancialAccount({ currency: "USD" });
    await request(app)
      .post("/api/financial/transactions/adjustment")
      .set("Authorization", `Bearer ${createTestAccessToken(financeManager)}`)
      .send({
        destinationAccountId: account.id.toString(),
        amount: 10,
        notes: "Finance correction",
      })
      .expect(201);

    const denied = await request(app)
      .post("/api/financial/transactions/adjustment")
      .set("Authorization", `Bearer ${createTestAccessToken(branchManager)}`)
      .send({
        destinationAccountId: account.id.toString(),
        amount: 10,
        notes: "Unauthorized correction",
      })
      .expect(403);
    expect(denied.body).toEqual({ success: false, message: expect.any(String) });
  });
});
