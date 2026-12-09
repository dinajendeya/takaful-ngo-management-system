import { describe, expect, it } from "vitest";
import request from "supertest";
import app from "../../../../../src/app.js";
import { UserRole } from "../../../../../src/generated/prisma/enums.js";
import { createTestBranch } from "../../../../builders/branch.builder.js";
import { createTestInventory } from "../../../../builders/inventory.builder.js";
import { createTestAccessToken, createTestUser } from "../../../../builders/user.builder.js";

describe("inventory RBAC", () => {
  it("allows inventory managers and branch managers to create only within their branch", async () => {
    const branchA = await createTestBranch();
    const branchB = await createTestBranch();
    const admin = await createTestUser({ role: UserRole.ADMIN });
    const inventoryManager = await createTestUser({ role: UserRole.INVENTORY_MANAGER });
    const branchManager = await createTestUser({ role: UserRole.BRANCH_MANAGER, branchId: branchA.id });
    const distributor = await createTestUser({ role: UserRole.DISTRIBUTOR });

    await request(app)
      .post("/api/inventories")
      .set("Authorization", `Bearer ${createTestAccessToken(admin)}`)
      .send({ name: "Admin Store", branchId: branchB.id.toString() })
      .expect(201);

    await request(app)
      .post("/api/inventories")
      .set("Authorization", `Bearer ${createTestAccessToken(inventoryManager)}`)
      .send({ name: "Manager Store", branchId: branchB.id.toString() })
      .expect(201);

    const branchResponse = await request(app)
      .post("/api/inventories")
      .set("Authorization", `Bearer ${createTestAccessToken(branchManager)}`)
      .send({ name: "Branch Store", branchId: branchA.id.toString() })
      .expect(201);
    expect(branchResponse.body.data.branchId).toBe(branchA.id.toString());

    await request(app)
      .post("/api/inventories")
      .set("Authorization", `Bearer ${createTestAccessToken(distributor)}`)
      .send({ name: "Forbidden Store", branchId: branchA.id.toString() })
      .expect(403);

    const adminList = await request(app)
      .get("/api/inventories")
      .set("Authorization", `Bearer ${createTestAccessToken(admin)}`)
      .expect(200);
    const managerList = await request(app)
      .get("/api/inventories")
      .set("Authorization", `Bearer ${createTestAccessToken(inventoryManager)}`)
      .expect(200);
    const branchList = await request(app)
      .get("/api/inventories")
      .set("Authorization", `Bearer ${createTestAccessToken(branchManager)}`)
      .expect(200);

    expect(adminList.body.data).toHaveLength(3);
    expect(managerList.body.data).toHaveLength(3);
    expect(branchList.body.data).toHaveLength(1);
    expect(branchList.body.data[0].branchId).toBe(branchA.id.toString());
  });

  it("scopes branch managers to their branch when listing inventories", async () => {
    const branchA = await createTestBranch();
    const branchB = await createTestBranch();
    const admin = await createTestUser({ role: UserRole.ADMIN });
    const branchManager = await createTestUser({ role: UserRole.BRANCH_MANAGER, branchId: branchA.id });
    await createTestInventory(branchA.id, admin.id);
    await createTestInventory(branchB.id, admin.id);

    const response = await request(app)
      .get("/api/inventories")
      .set("Authorization", `Bearer ${createTestAccessToken(branchManager)}`)
      .expect(200);

    expect(response.body.data).toHaveLength(1);
    expect(response.body.data[0].branchId).toBe(branchA.id.toString());
  });
});
