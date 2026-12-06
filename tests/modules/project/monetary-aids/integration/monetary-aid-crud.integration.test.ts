import { describe, expect, it } from "vitest";
import request from "supertest";
import app from "../../../../../src/app.js";
import { ProjectMonetaryAidStatus, UserRole } from "../../../../../src/generated/prisma/enums.js";
import { prisma } from "../../../../../src/lib/prisma.js";
import { createTestFinancialAccount } from "../../../../builders/financial-account.builder.js";
import { createTestProject } from "../../../../builders/project.builder.js";
import { createTestProjectFund } from "../../../../builders/project-fund.builder.js";
import { createTestAccessToken, createTestUser } from "../../../../builders/user.builder.js";

describe("project monetary aid CRUD", () => {
  it("applies write roles, project-manager ownership, audit, updates, and soft cancellation", async () => {
    const admin = await createTestUser({ role: UserRole.ADMIN });
    const financeManager = await createTestUser({ role: UserRole.FINANCE_MANAGER });
    const branchManager = await createTestUser({ role: UserRole.BRANCH_MANAGER });
    const distributor = await createTestUser({ role: UserRole.DISTRIBUTOR });
    const projectManager = await createTestUser({ role: UserRole.PROJECT_MANAGER });
    const otherProjectManager = await createTestUser({ role: UserRole.PROJECT_MANAGER });
    const project = await createTestProject(admin.id, { projectManagerId: projectManager.id });
    const otherProject = await createTestProject(admin.id, { projectManagerId: otherProjectManager.id });
    const account = await createTestFinancialAccount({ currency: "USD" });
    const fund = await createTestProjectFund(project.id, account.id);
    const url = `/api/projects/${project.id}/monetary-aids`;

    await request(app)
      .post(url)
      .set("Authorization", `Bearer ${createTestAccessToken(branchManager)}`)
      .send({ projectFundId: fund.id.toString(), amount: 125, currency: "USD" })
      .expect(403);

    const createdResponse = await request(app)
      .post(url)
      .set("Authorization", `Bearer ${createTestAccessToken(financeManager)}`)
      .send({ projectFundId: fund.id.toString(), amount: 125, currency: "USD" })
      .expect(201);
    const aidId = createdResponse.body.data.id as string;
    expect(createdResponse.body.data.status).toBe(ProjectMonetaryAidStatus.ACTIVE);

    await request(app)
      .get(`${url}/${aidId}`)
      .set("Authorization", `Bearer ${createTestAccessToken(projectManager)}`)
      .expect(200);
    await request(app)
      .get(`${url}/${aidId}`)
      .set("Authorization", `Bearer ${createTestAccessToken(otherProjectManager)}`)
      .expect(403);
    await request(app)
      .get(url)
      .set("Authorization", `Bearer ${createTestAccessToken(branchManager)}`)
      .expect(200);
    await request(app)
      .get(url)
      .set("Authorization", `Bearer ${createTestAccessToken(distributor)}`)
      .expect(200);
    await request(app)
      .get(`/api/projects/${otherProject.id}/monetary-aids`)
      .set("Authorization", `Bearer ${createTestAccessToken(projectManager)}`)
      .expect(403);

    await request(app)
      .patch(`${url}/${aidId}`)
      .set("Authorization", `Bearer ${createTestAccessToken(financeManager)}`)
      .send({ amount: 175, description: "Updated assistance" })
      .expect(200);
    const cancelResponse = await request(app)
      .patch(`${url}/${aidId}/cancel`)
      .set("Authorization", `Bearer ${createTestAccessToken(admin)}`)
      .expect(200);
    expect(cancelResponse.body.data.status).toBe(ProjectMonetaryAidStatus.CANCELLED);

    const [aid, audit] = await Promise.all([
      prisma.projectMonetaryAid.findUniqueOrThrow({ where: { id: BigInt(aidId) } }),
      prisma.auditLog.findFirstOrThrow({
        where: { entityId: BigInt(aidId), entityType: "PROJECT_MONETARY_AID", action: "CANCEL" },
      }),
    ]);
    expect(aid.amount.toString()).toBe("175");
    expect(aid.status).toBe(ProjectMonetaryAidStatus.CANCELLED);
    expect(audit.oldValues).toMatchObject({ status: ProjectMonetaryAidStatus.ACTIVE });
    expect(audit.newValues).toMatchObject({ status: ProjectMonetaryAidStatus.CANCELLED });
  });
});

