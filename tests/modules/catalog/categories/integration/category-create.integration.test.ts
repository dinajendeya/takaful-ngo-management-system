import { describe, expect, it } from "vitest";
import request from "supertest";
import app from "../../../../../src/app.js";
import { AuditAction, AuditEntityType, CategoryType, UserRole } from "../../../../../src/generated/prisma/enums.js";
import { prisma } from "../../../../../src/lib/prisma.js";
import {
  authAs,
  authFor,
  buildCategory,
  buildUser,
  expectAuditLog,
} from "../../catalog-test-helpers.js";

describe("category creation", () => {
  it("requires authentication", async () => {
    await request(app).post("/api/categories").send({ name: CategoryType.FOOD }).expect(401);
  });

  it("rejects roles not authorized to create categories", async () => {
    await request(app)
      .post("/api/categories")
      .set("Authorization", await authAs(UserRole.DISTRIBUTOR))
      .send({ name: CategoryType.FOOD })
      .expect(403);
  });

  it("rejects invalid category data", async () => {
    const response = await request(app)
      .post("/api/categories")
      .set("Authorization", await authAs(UserRole.ADMIN))
      .send({ name: " FOOD " })
      .expect(400);

    expect(response.body).toMatchObject({ success: false, message: "validation failed" });
  });

  it("creates a category and writes a CREATE audit", async () => {
    const admin = await buildUser(UserRole.ADMIN);
    const response = await request(app)
      .post("/api/categories")
      .set("Authorization", authFor(admin))
      .send({ name: CategoryType.FOOD, description: "Food supplies" })
      .expect(201);

    expect(response.body).toMatchObject({
      success: true,
      data: { name: CategoryType.FOOD, description: "Food supplies" },
    });
    const categoryId = BigInt(response.body.data.id);
    const audit = await expectAuditLog({
      action: AuditAction.CREATE,
      entityType: AuditEntityType.CATEGORY,
      entityId: categoryId,
      userId: admin.id,
    });
    expect(audit.newValues).toMatchObject({ name: CategoryType.FOOD });
  });

  it("rejects a duplicate category name", async () => {
    const admin = await buildUser(UserRole.ADMIN);
    const category = await buildCategory();

    const response = await request(app)
      .post("/api/categories")
      .set("Authorization", authFor(admin))
      .send({ name: category.name })
      .expect(409);

    expect(response.body).toEqual({
      success: false,
      message: "A category with this name already exists",
    });
    expect(await prisma.category.count({ where: { name: category.name } })).toBe(1);
  });
});
