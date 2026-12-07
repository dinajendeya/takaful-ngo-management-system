import { describe, expect, it } from "vitest";
import request from "supertest";
import app from "../../../../../src/app.js";
import { FinancialTransactionType, UserRole } from "../../../../../src/generated/prisma/enums.js";
import * as transactionService from "../../../../../src/modules/financial/transactions/transaction.service.js";
import {
  createTestAccessToken,
  createTestAuthUser,
  createTestUser,
} from "../../../../builders/user.builder.js";
import { createTestFinancialAccount } from "../../../../builders/financial-account.builder.js";
import { createTestProject } from "../../../../builders/project.builder.js";
import { createTestProjectFund } from "../../../../builders/project-fund.builder.js";
import { createTestFinancialTransaction } from "../../../../builders/financial-transaction.builder.js";

describe("project manager financial ledger access", () => {
  it("lists only assigned-project ledger entries and hides unrelated entries by id", async () => {
    const admin = await createTestUser({ role: UserRole.ADMIN, fullName: "Test Ledger Admin" });
    const manager = await createTestUser({ role: UserRole.PROJECT_MANAGER, fullName: "Test Ledger Manager" });
    const otherManager = await createTestUser({ role: UserRole.PROJECT_MANAGER, fullName: "Other Test Manager" });
    const account = await createTestFinancialAccount();
    const ownProject = await createTestProject(admin.id, { projectManagerId: manager.id });
    const otherProject = await createTestProject(admin.id, { projectManagerId: otherManager.id });
    const ownFund = await createTestProjectFund(ownProject.id, account.id);
    const otherFund = await createTestProjectFund(otherProject.id, account.id);
    const ownEntry = await createTestFinancialTransaction(admin.id, {
      transactionType: FinancialTransactionType.ALLOCATION,
      amount: 100,
      sourceAccountId: account.id,
      projectFundId: ownFund.id,
    });
    const otherEntry = await createTestFinancialTransaction(admin.id, {
      transactionType: FinancialTransactionType.ALLOCATION,
      amount: 200,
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
