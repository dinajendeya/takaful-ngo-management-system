import { describe, expect, it } from "vitest";
import request from "supertest";
import app from "../../../../src/app.js";
import { FinancialTransactionType, UserRole } from "../../../../src/generated/prisma/enums.js";
import * as transactionService from "../../../../src/modules/financial/transactions/transaction.service.js";
import {
  createTestAuthUser,
  createTestAccessToken,
  createTestFinancialAccount,
  createTestLedgerEntry,
  createTestProject,
  createTestProjectFund,
  createTestUser,
} from "../../../builders/financial.builder.js";

describe("project manager financial ledger access", () => {
  it("lists only assigned-project ledger entries and hides unrelated entries by id", async () => {
    const admin = await createTestUser(UserRole.ADMIN, "Test Ledger Admin");
    const manager = await createTestUser(UserRole.PROJECT_MANAGER, "Test Ledger Manager");
    const otherManager = await createTestUser(UserRole.PROJECT_MANAGER, "Other Test Manager");
    const account = await createTestFinancialAccount();
    const ownProject = await createTestProject(admin.id, manager.id);
    const otherProject = await createTestProject(admin.id, otherManager.id);
    const ownFund = await createTestProjectFund(ownProject.id, account.id);
    const otherFund = await createTestProjectFund(otherProject.id, account.id);
    const ownEntry = await createTestLedgerEntry({
      transactionType: FinancialTransactionType.ALLOCATION,
      amount: 100,
      createdById: admin.id,
      sourceAccountId: account.id,
      projectFundId: ownFund.id,
    });
    const otherEntry = await createTestLedgerEntry({
      transactionType: FinancialTransactionType.ALLOCATION,
      amount: 200,
      createdById: admin.id,
      sourceAccountId: account.id,
      projectFundId: otherFund.id,
    });
    const managerToken = createTestAccessToken(manager);
    const managerAuthUser = createTestAuthUser(manager);

    const listResponse = await request(app)
      .get("/api/financial/transactions")
      .set("Authorization", `Bearer ${managerToken}`)
      .expect(200);

    expect(listResponse.body.data.map((entry: { id: string }) => entry.id))
      .toContain(ownEntry.id.toString());
    expect(listResponse.body.data.map((entry: { id: string }) => entry.id))
      .not.toContain(otherEntry.id.toString());

    await expect(transactionService.getById(otherEntry.id.toString(), managerAuthUser))
      .rejects.toThrow("Transaction not found");
  });
});
