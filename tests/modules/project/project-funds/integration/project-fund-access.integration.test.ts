import { describe, expect, it } from "vitest";
import request from "supertest";
import app from "../../../../../src/app.js";
import { UserRole } from "../../../../../src/generated/prisma/enums.js";
import { createTestFinancialAccount } from "../../../../builders/financial-account.builder.js";
import { createTestProject } from "../../../../builders/project.builder.js";
import { createTestProjectFund } from "../../../../builders/project-fund.builder.js";
import { createTestAccessToken, createTestUser } from "../../../../builders/user.builder.js";

describe("project fund access", () => {
  it("shows all funds to finance admins and only assigned funds to project managers", async () => {
    const admin = await createTestUser({ role: UserRole.ADMIN });
    const financeManager = await createTestUser({ role: UserRole.FINANCE_MANAGER });
    const managerA = await createTestUser({ role: UserRole.PROJECT_MANAGER });
    const managerB = await createTestUser({ role: UserRole.PROJECT_MANAGER });
    const projectA = await createTestProject(admin.id, { projectManagerId: managerA.id });
    const projectB = await createTestProject(admin.id, { projectManagerId: managerB.id });
    const account = await createTestFinancialAccount();
    const fundA = await createTestProjectFund(projectA.id, account.id);
    const fundB = await createTestProjectFund(projectB.id, account.id);

    const adminResponse = await request(app)
      .get("/api/project-funds")
      .set("Authorization", `Bearer ${createTestAccessToken(admin)}`)
      .expect(200);
    expect(adminResponse.body.data.map((fund: { id: string }) => fund.id).sort())
      .toEqual([fundA.id.toString(), fundB.id.toString()].sort());

    const financeResponse = await request(app)
      .get("/api/project-funds")
      .set("Authorization", `Bearer ${createTestAccessToken(financeManager)}`)
      .expect(200);
    expect(financeResponse.body.data).toHaveLength(2);

    const managerResponse = await request(app)
      .get("/api/project-funds")
      .set("Authorization", `Bearer ${createTestAccessToken(managerA)}`)
      .expect(200);
    expect(managerResponse.body.data.map((fund: { id: string }) => fund.id))
      .toEqual([fundA.id.toString()]);
  });
});
