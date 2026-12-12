import { describe, expect, it } from "vitest";
import request from "supertest";
import app from "../../../../../src/app.js";
import { ProjectExpenseCategory, UserRole } from "../../../../../src/generated/prisma/enums.js";
import { prisma } from "../../../../../src/lib/prisma.js";
import { createTestAccessToken, createTestUser } from "../../../../builders/user.builder.js";
import {
  createApprovedAssignedVolunteer,
  createStipendFixture,
  payVolunteerStipend,
} from "../../../volunteers/integration/stipend-test-helpers.js";

describe("project expense lifecycle", () => {
  it("filters project and volunteer expenses by category and volunteer", async () => {
    const fixture = await createStipendFixture();
    const volunteerA = await createApprovedAssignedVolunteer(
      fixture.adminToken,
      fixture.project.id,
      "Volunteer A",
    );
    const volunteerB = await createApprovedAssignedVolunteer(
      fixture.adminToken,
      fixture.project.id,
      "Volunteer B",
    );

    await payVolunteerStipend(
      volunteerA.id,
      fixture.financeToken,
      fixture.fund.id,
      25,
    ).expect(201);
    await payVolunteerStipend(
      volunteerA.id,
      fixture.financeToken,
      fixture.fund.id,
      30,
    ).expect(201);
    await payVolunteerStipend(
      volunteerB.id,
      fixture.financeToken,
      fixture.fund.id,
      35,
    ).expect(201);

    for (const category of [ProjectExpenseCategory.DIRECT_AID, ProjectExpenseCategory.PROCUREMENT]) {
      await request(app)
        .post("/api/project-expenses")
        .set("Authorization", fixture.financeToken)
        .send({
          projectFundId: fixture.fund.id.toString(),
          category,
          amount: 10,
          description: `test ${category} expense`,
        })
        .expect(201);
    }

    const unlinkedVolunteerExpense = await request(app)
      .post("/api/project-expenses")
      .set("Authorization", fixture.financeToken)
      .send({
        projectFundId: fixture.fund.id.toString(),
        category: ProjectExpenseCategory.VOLUNTEERS,
        amount: 10,
      })
      .expect(400);
    expect(unlinkedVolunteerExpense.body).toEqual({
      success: false,
      message: "Volunteer expenses must be paid through the stipend workflow",
    });

    const volunteerCategoryResponse = await request(app)
      .get("/api/project-expenses")
      .set("Authorization", fixture.financeToken)
      .query({ category: ProjectExpenseCategory.VOLUNTEERS })
      .expect(200);
    expect(volunteerCategoryResponse.body.success).toBe(true);
    expect(volunteerCategoryResponse.body.meta).toEqual({
      page: 1,
      limit: 20,
      total: 3,
      totalPages: 1,
      hasNextPage: false,
      hasPrevPage: false,
    });
    expect(volunteerCategoryResponse.body.data).toHaveLength(3);
    expect(volunteerCategoryResponse.body.data.map((expense: { volunteerId: string }) => expense.volunteerId))
      .toEqual(expect.arrayContaining([volunteerA.id, volunteerA.id, volunteerB.id]));
    expect(volunteerCategoryResponse.body.data.every(
      (expense: { category: string }) => expense.category === ProjectExpenseCategory.VOLUNTEERS,
    )).toBe(true);

    const directAidResponse = await request(app)
      .get("/api/project-expenses")
      .set("Authorization", fixture.financeToken)
      .query({ category: ProjectExpenseCategory.DIRECT_AID })
      .expect(200);
    expect(directAidResponse.body.data).toHaveLength(1);
    expect(directAidResponse.body.data[0].category).toBe(ProjectExpenseCategory.DIRECT_AID);

    const procurementResponse = await request(app)
      .get("/api/project-expenses")
      .set("Authorization", fixture.financeToken)
      .query({ category: ProjectExpenseCategory.PROCUREMENT })
      .expect(200);
    expect(procurementResponse.body.data).toHaveLength(1);
    expect(procurementResponse.body.data[0].category).toBe(ProjectExpenseCategory.PROCUREMENT);

    const volunteerAResponse = await request(app)
      .get("/api/project-expenses")
      .set("Authorization", fixture.financeToken)
      .query({ volunteerId: volunteerA.id })
      .expect(200);
    expect(volunteerAResponse.body.data).toHaveLength(2);
    expect(volunteerAResponse.body.data.every(
      (expense: { volunteerId: string }) => expense.volunteerId === volunteerA.id,
    )).toBe(true);

    const combinedFilterResponse = await request(app)
      .get("/api/project-expenses")
      .set("Authorization", fixture.financeToken)
      .query({ category: ProjectExpenseCategory.VOLUNTEERS, volunteerId: volunteerA.id })
      .expect(200);
    expect(combinedFilterResponse.body.data).toHaveLength(2);
    expect(combinedFilterResponse.body.data.every(
      (expense: { volunteerId: string; category: string }) =>
        expense.volunteerId === volunteerA.id
        && expense.category === ProjectExpenseCategory.VOLUNTEERS,
    )).toBe(true);
  });

  it("forbids HR from paying a volunteer stipend", async () => {
    const fixture = await createStipendFixture();
    const volunteer = await createApprovedAssignedVolunteer(
      fixture.adminToken,
      fixture.project.id,
      "HR Access Test Volunteer",
    );
    const hr = await createTestUser({ role: UserRole.HR });

    const response = await request(app)
      .post(`/api/volunteers/${volunteer.id}/pay-stipend`)
      .set("Authorization", `Bearer ${createTestAccessToken(hr)}`)
      .send({ projectFundId: fixture.fund.id.toString(), amount: 25 })
      .expect(403);

    expect(response.body).toEqual({ success: false, message: "Forbidden" });
    expect(await prisma.projectExpense.count()).toBe(0);
  });
});
