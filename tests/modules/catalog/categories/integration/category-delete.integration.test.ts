import { describe, expect, it } from "vitest";
import request from "supertest";
import app from "../../../../../src/app.js";
import { AuditAction, AuditEntityType, UserRole } from "../../../../../src/generated/prisma/enums.js";
import { prisma } from "../../../../../src/lib/prisma.js";
import {
  authAs,
  authFor,
  buildCategory,
  buildItem,
  buildUser,
  expectAuditLog,
} from "../../catalog-test-helpers.js";
import { createTestParcelTemplate } from "../../../../builders/parcel.builder.js";
import { ParcelTemplateStatus } from "../../../../../src/generated/prisma/enums.js";

describe("category deletion", () => {
  it("requires authentication", async () => {
    await request(app).delete("/api/categories/1").expect(401);
  });

  it("rejects users who are not admins", async () => {
    const category = await buildCategory();
    await request(app)
      .delete(`/api/categories/${category.id}`)
      .set("Authorization", await authAs(UserRole.DISTRIBUTOR))
      .expect(403);
  });

  it("rejects an invalid category ID", async () => {
    const response = await request(app)
      .delete("/api/categories/not-an-id")
      .set("Authorization", await authAs(UserRole.ADMIN))
      .expect(400);
    expect(response.body).toMatchObject({ success: false, message: "validation failed" });
  });

  it("blocks deletion when the category has an item and writes no delete audit", async () => {
    const admin = await buildUser(UserRole.ADMIN);
    const category = await buildCategory();
    await buildItem(category.id);

    const response = await request(app)
      .delete(`/api/categories/${category.id}`)
      .set("Authorization", authFor(admin))
      .expect(409);

    expect(response.body).toMatchObject({
      success: false,
      message: expect.stringContaining("Cannot delete a category"),
    });
    expect((await prisma.category.findUnique({ where: { id: category.id } }))?.deletedAt).toBeNull();
    expect(await prisma.auditLog.count({
      where: {
        action: AuditAction.DELETE,
        entityType: AuditEntityType.CATEGORY,
        entityId: category.id,
      },
    })).toBe(0);
  });

  it("blocks deletion when a soft-deleted item remains associated", async () => {
    const admin = await buildUser(UserRole.ADMIN);
    const category = await buildCategory();
    const item = await buildItem(category.id);
    await prisma.item.update({
      where: { id: item.id },
      data: { deletedAt: new Date("2026-01-01T00:00:00.000Z") },
    });

    const response = await request(app)
      .delete(`/api/categories/${category.id}`)
      .set("Authorization", authFor(admin))
      .expect(409);

    expect(response.body.message).toBe(
      "Cannot delete a category with associated items or parcel templates",
    );
    expect((await prisma.category.findUnique({ where: { id: category.id } }))?.deletedAt).toBeNull();
  });

  it("blocks deletion when a parcel template remains associated", async () => {
    const admin = await buildUser(UserRole.ADMIN);
    const category = await buildCategory();
    await createTestParcelTemplate(admin.id, {
      categoryId: category.id,
      status: ParcelTemplateStatus.ARCHIVED,
    });

    const response = await request(app)
      .delete(`/api/categories/${category.id}`)
      .set("Authorization", authFor(admin))
      .expect(409);

    expect(response.body.message).toBe(
      "Cannot delete a category with associated items or parcel templates",
    );
    expect((await prisma.category.findUnique({ where: { id: category.id } }))?.deletedAt).toBeNull();
  });

  it("allows deletion when no items or parcel templates are associated", async () => {
    const admin = await buildUser(UserRole.ADMIN);
    const category = await buildCategory();

    const response = await request(app)
      .delete(`/api/categories/${category.id}`)
      .set("Authorization", authFor(admin))
      .expect(204);
    expect(response.text).toBe("");

    const deleted = await prisma.category.findUnique({ where: { id: category.id } });
    expect(deleted?.deletedAt).toBeInstanceOf(Date);
    const audit = await expectAuditLog({
      action: AuditAction.DELETE,
      entityType: AuditEntityType.CATEGORY,
      entityId: category.id,
      userId: admin.id,
    });
    const deletedAt = (audit.newValues as { deletedAt: string }).deletedAt;
    expect(Number.isNaN(new Date(deletedAt).getTime())).toBe(false);
    expect(audit.oldValues).toMatchObject({ deletedAt: null });
  });

  it("returns 404 when deleting a missing category", async () => {
    const response = await request(app)
      .delete("/api/categories/9223372036854775807")
      .set("Authorization", await authAs(UserRole.ADMIN))
      .expect(404);
    expect(response.body).toEqual({ success: false, message: "Category not found" });
  });
});
