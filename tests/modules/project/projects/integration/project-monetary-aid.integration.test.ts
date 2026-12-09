import { describe, expect, it } from "vitest";
import request from "supertest";
import app from "../../../../../src/app.js";
import { AuditAction, AuditEntityType, FinancialTransactionType, UserRole } from "../../../../../src/generated/prisma/enums.js";
import * as monetaryAidService from "../../../../../src/modules/project/monetary-aids/monetary-aid.service.js";
import { prisma } from "../../../../../src/lib/prisma.js";
import { createTestFinancialAccount } from "../../../../builders/financial-account.builder.js";
import { createTestFinancialTransaction } from "../../../../builders/financial-transaction.builder.js";
import { createTestProject } from "../../../../builders/project.builder.js";
import { createTestProjectFund } from "../../../../builders/project-fund.builder.js";
import { createTestAccessToken, createTestAuthUser, createTestUser } from "../../../../builders/user.builder.js";

describe("project monetary aid templates", () => {
  it("creates an aid template and returns ledger-derived fund and account balances", async () => {
    const admin = await createTestUser({ role: UserRole.ADMIN });
    const financeManager = await createTestUser({ role: UserRole.FINANCE_MANAGER });
    const projectManager = await createTestUser({ role: UserRole.PROJECT_MANAGER });
    const project = await createTestProject(admin.id, { projectManagerId: projectManager.id });
    const account = await createTestFinancialAccount({ currency: "USD" });
    const fund = await createTestProjectFund(project.id, account.id);
    await createTestFinancialTransaction(admin.id, {
      transactionType: FinancialTransactionType.PROJECT_DESIGNATED_DONATION,
      amount: 1_000,
      currency: "USD",
      destinationAccountId: account.id,
      projectFundId: fund.id,
    });

    const createResponse = await request(app)
      .post(`/api/projects/${project.id}/monetary-aids`)
      .set("Authorization", `Bearer ${createTestAccessToken(financeManager)}`)
      .send({
        projectFundId: fund.id.toString(),
        amount: 100,
        currency: "USD",
        description: "Monthly cash support",
      })
      .expect(201);
    const aidId = BigInt(createResponse.body.data.id);

    const listResponse = await request(app)
      .get(`/api/projects/${project.id}/monetary-aids`)
      .set("Authorization", `Bearer ${createTestAccessToken(projectManager)}`)
      .expect(200);

    expect(listResponse.body.data).toHaveLength(1);
    expect(listResponse.body.data[0]).toMatchObject({
      id: aidId.toString(),
      amount: "100",
      currency: "USD",
      description: "Monthly cash support",
      projectFund: {
        id: fund.id.toString(),
        balance: "1000",
        financialAccount: {
          id: account.id.toString(),
          balance: "1000",
        },
      },
    });
    const audit = await prisma.auditLog.findFirstOrThrow({
      where: {
        action: AuditAction.CREATE,
        entityType: AuditEntityType.PROJECT_MONETARY_AID,
        entityId: aidId,
      },
    });
    expect(audit.newValues).toMatchObject({
      amount: "100",
      currency: "USD",
    });
  });

  it("rejects a project manager who does not own the project", async () => {
    const admin = await createTestUser({ role: UserRole.ADMIN });
    const owner = await createTestUser({ role: UserRole.PROJECT_MANAGER });
    const otherManager = await createTestUser({ role: UserRole.PROJECT_MANAGER });
    const project = await createTestProject(admin.id, { projectManagerId: owner.id });

    await request(app)
      .get(`/api/projects/${project.id}/monetary-aids`)
      .set("Authorization", `Bearer ${createTestAccessToken(otherManager)}`)
      .expect(403);
  });

  it("validates aid creation payloads at the route boundary", async () => {
    const financeManager = await createTestUser({ role: UserRole.FINANCE_MANAGER });
    const admin = await createTestUser({ role: UserRole.ADMIN });
    const project = await createTestProject(admin.id);

    await request(app)
      .post(`/api/projects/${project.id}/monetary-aids`)
      .set("Authorization", `Bearer ${createTestAccessToken(financeManager)}`)
      .send({ projectFundId: "not-an-id", amount: 0, currency: "EUR" })
      .expect(400);
  });

  it("allows an aid template to be independent of its optional project fund currency", async () => {
    const admin = await createTestUser({ role: UserRole.ADMIN });
    const financeManager = await createTestUser({ role: UserRole.FINANCE_MANAGER });
    const project = await createTestProject(admin.id);
    const account = await createTestFinancialAccount({ currency: "USD" });
    const fund = await createTestProjectFund(project.id, account.id);

    const aid = await monetaryAidService.create(project.id.toString(), {
      projectFundId: fund.id.toString(),
      targetQuantity: 1,
      amount: 100,
      currency: "ILS",
    }, createTestAuthUser(financeManager));

    expect(aid.currency).toBe("ILS");
    expect(aid.projectFundId).toBe(fund.id);
  });
});
