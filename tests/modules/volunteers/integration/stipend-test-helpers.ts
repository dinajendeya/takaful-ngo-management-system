import { randomUUID } from "node:crypto";
import request from "supertest";
import app from "../../../../src/app.js";
import { FinancialTransactionType, UserRole } from "../../../../src/generated/prisma/enums.js";
import { prisma } from "../../../../src/lib/prisma.js";
import * as transactionService from "../../../../src/modules/financial/transactions/transaction.service.js";
import { createTestFinancialAccount } from "../../../builders/financial-account.builder.js";
import { createTestFinancialTransaction } from "../../../builders/financial-transaction.builder.js";
import { createTestProject } from "../../../builders/project.builder.js";
import { createTestAccessToken, createTestAuthUser, createTestUser } from "../../../builders/user.builder.js";

export const createStipendFixture = async () => {
  const admin = await createTestUser({ role: UserRole.ADMIN });
  const financeManager = await createTestUser({ role: UserRole.FINANCE_MANAGER });
  const account = await createTestFinancialAccount();
  const project = await createTestProject(admin.id);
  await createTestFinancialTransaction(admin.id, {
    transactionType: FinancialTransactionType.DONATION,
    amount: 1_000,
    destinationAccountId: account.id,
  });
  await transactionService.createAllocation({
    amount: 500,
    sourceAccountId: account.id.toString(),
    projectId: project.id.toString(),
  }, createTestAuthUser(admin));

  const fund = await prisma.projectFund.findUniqueOrThrow({
    where: {
      projectId_financialAccountId: {
        projectId: project.id,
        financialAccountId: account.id,
      },
    },
  });

  return {
    admin,
    adminToken: `Bearer ${createTestAccessToken(admin)}`,
    financeManager,
    financeToken: `Bearer ${createTestAccessToken(financeManager)}`,
    account,
    project,
    fund,
  };
};

export const createApprovedAssignedVolunteer = async (
  adminToken: string,
  projectId: bigint,
  fullName: string,
) => {
  const email = `volunteer-${randomUUID()}@test.com`;
  const application = await request(app)
    .post("/api/volunteers/apply")
    .send({ fullName, email, phone: "+970599123456" })
    .expect(201);
  const volunteerId = application.body.data.id as string;

  await request(app)
    .patch(`/api/volunteers/${volunteerId}/review`)
    .set("Authorization", adminToken)
    .send({ status: "APPROVED" })
    .expect(200);
  await request(app)
    .post(`/api/volunteers/${volunteerId}/assign`)
    .set("Authorization", adminToken)
    .send({ projectId: projectId.toString() })
    .expect(201);

  return { id: volunteerId, bigintId: BigInt(volunteerId), fullName };
};

export const payVolunteerStipend = (
  volunteerId: string,
  financeToken: string,
  projectFundId: bigint,
  amount: number,
) =>
  request(app)
    .post(`/api/volunteers/${volunteerId}/pay-stipend`)
    .set("Authorization", financeToken)
    .send({ projectFundId: projectFundId.toString(), amount });
