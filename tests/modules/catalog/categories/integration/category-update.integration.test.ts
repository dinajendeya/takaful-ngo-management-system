import { describe, expect, it } from "vitest";
import request from "supertest";
import app from "../../../../../src/app.js";
import { AuditAction, AuditEntityType, UserRole } from "../../../../../src/generated/prisma/enums.js";
import {
  authAs,
  authFor,
  buildCategory,
  buildUser,
  expectAuditLog,
} from "../../catalog-test-helpers.js";

describe("category updates", () => {
  it("requires authentication", async () => {
    await request(app)
      .patch("/api/categories/1")
      .send({ description: "Updated" })
      .expect(401);
  });

  it("rejects roles not authorized to update categories", async () => {
    const category = await buildCategory();
    await request(app)
      .patch(`/api/categories/${category.id}`)
      .set("Authorization", await authAs(UserRole.DISTRIBUTOR))
      .send({ description: "Updated" })
      .expect(403);
  });

  it("rejects invalid update data", async () => {
    const category = await buildCategory();
    const response = await request(app)
      .patch(`/api/categories/${category.id}`)
      .set("Authorization", await authAs(UserRole.ADMIN))
      .send({ name: "NOT_A_CATEGORY" })
      .expect(400);
    expect(response.body).toMatchObject({ success: false, message: "validation failed" });
  });

  it("updates a category and audits old and new values", async () => {
    const admin = await buildUser(UserRole.ADMIN);
    const category = await buildCategory();
    const response = await request(app)
      .patch(`/api/categories/${category.id}`)
      .set("Authorization", authFor(admin))
      .send({ description: "Updated description" })
      .expect(200);

    expect(response.body).toMatchObject({
      success: true,
      data: { id: category.id.toString(), description: "Updated description" },
    });
    const audit = await expectAuditLog({
      action: AuditAction.UPDATE,
      entityType: AuditEntityType.CATEGORY,
      entityId: category.id,
      userId: admin.id,
    });
    expect(audit.oldValues).toMatchObject({ name: category.name, description: null });
    expect(audit.newValues).toMatchObject({ name: category.name, description: "Updated description" });
  });

  it("allows a category to retain its own name", async () => {
    const category = await buildCategory();
    const response = await request(app)
      .patch(`/api/categories/${category.id}`)
      .set("Authorization", await authAs(UserRole.ADMIN))
      .send({ name: category.name })
      .expect(200);
    expect(response.body.data).toMatchObject({ id: category.id.toString(), name: category.name });
  });

  it("rejects renaming a category to another category's name", async () => {
    const first = await buildCategory();
    const second = await buildCategory();
    const response = await request(app)
      .patch(`/api/categories/${first.id}`)
      .set("Authorization", await authAs(UserRole.ADMIN))
      .send({ name: second.name })
      .expect(409);
    expect(response.body).toEqual({
      success: false,
      message: "A category with this name already exists",
    });
  });

  it("returns 404 when updating a missing category", async () => {
    const response = await request(app)
      .patch("/api/categories/9223372036854775807")
      .set("Authorization", await authAs(UserRole.ADMIN))
      .send({ description: "Updated" })
      .expect(404);
    expect(response.body).toEqual({ success: false, message: "Category not found" });
  });

  it("returns 400 for an invalid category ID", async () => {
    const response = await request(app)
      .patch("/api/categories/not-an-id")
      .set("Authorization", await authAs(UserRole.ADMIN))
      .send({ description: "Updated" })
      .expect(400);
    expect(response.body).toMatchObject({ success: false, message: "validation failed" });
  });

});
