import { describe, expect, it } from "vitest";
import request from "supertest";
import app from "../../../../src/app.js";
import {
  AuditAction,
  AuditEntityType,
  FinancialTransactionType,
  ProjectExpenseCategory,
} from "../../../../src/generated/prisma/enums.js";
import * as accountRepository from "../../../../src/modules/financial/accounts/account.repository.js";
import * as projectFundRepository from "../../../../src/modules/project/project-funds/fund.repository.js";
import { prisma } from "../../../../src/lib/prisma.js";
import {
  createApprovedAssignedVolunteer,
  createStipendFixture,
  payVolunteerStipend,
} from "./stipend-test-helpers.js";

describe("volunteer stipends", () => {
  it("posts the stipend through the project expense ledger and audits the volunteer", async () => {
    const fixture = await createStipendFixture();
    const volunteer = await createApprovedAssignedVolunteer(
      fixture.adminToken,
      fixture.project.id,
      "Stipend Test Volunteer",
    );
    const accountBalanceBefore = await accountRepository.calculateBalance(fixture.account.id);
    const fundBalanceBefore = await projectFundRepository.calculateBalance(fixture.fund.id);

    const response = await payVolunteerStipend(
      volunteer.id,
      fixture.financeToken,
      fixture.fund.id,
      75,
    ).expect(201);
    expect(response.body).toEqual({
      success: true,
      data: expect.objectContaining({
        projectFundId: fixture.fund.id.toString(),
        volunteerId: volunteer.id,
        category: ProjectExpenseCategory.VOLUNTEERS,
        amount: "75",
        description: expect.stringContaining(volunteer.fullName),
      }),
    });

    const expense = await prisma.projectExpense.findUniqueOrThrow({
      where: { id: BigInt(response.body.data.id) },
    });
    expect(expense.volunteerId).toBe(volunteer.bigintId);
    expect(expense.category).toBe(ProjectExpenseCategory.VOLUNTEERS);

    const financialTransaction = await prisma.financialTransaction.findUniqueOrThrow({
      where: { projectExpenseId: expense.id },
    });
    expect(financialTransaction).toMatchObject({
      transactionType: FinancialTransactionType.PROJECT_EXPENSE,
      sourceAccountId: fixture.account.id,
      projectFundId: fixture.fund.id,
      projectExpenseId: expense.id,
    });
    expect(financialTransaction.amount.toString()).toBe("75");

    expect((await accountRepository.calculateBalance(fixture.account.id)).toNumber())
      .toBe(accountBalanceBefore.minus(75).toNumber());
    expect((await projectFundRepository.calculateBalance(fixture.fund.id)).toNumber())
      .toBe(fundBalanceBefore.minus(75).toNumber());

    const audit = await prisma.auditLog.findFirstOrThrow({
      where: {
        userId: fixture.financeManager.id,
        action: AuditAction.EXPENSE,
        entityType: AuditEntityType.VOLUNTEER,
        entityId: volunteer.bigintId,
      },
    });
    expect(audit.principalType).toBe("USER");
    expect(audit.newValues).toMatchObject({
      id: expense.id.toString(),
      volunteerId: volunteer.id,
      category: ProjectExpenseCategory.VOLUNTEERS,
    });
  });

  it("does not create stipend records when validation rejects the volunteer or assignment", async () => {
    const fixture = await createStipendFixture();
    const application = await request(app)
      .post("/api/volunteers/apply")
      .send({
        fullName: "Pending Volunteer",
        email: "pending-stipend-volunteer@test.com",
        phone: "+970599123456",
      })
      .expect(201);

    const response = await payVolunteerStipend(
      application.body.data.id,
      fixture.financeToken,
      fixture.fund.id,
      25,
    ).expect(400);

    expect(response.body).toEqual({
      success: false,
      message: "Only approved volunteers can receive stipends",
    });
    expect(await prisma.projectExpense.count()).toBe(0);
    expect(await prisma.financialTransaction.count({
      where: { transactionType: FinancialTransactionType.PROJECT_EXPENSE },
    })).toBe(0);
  });
});
