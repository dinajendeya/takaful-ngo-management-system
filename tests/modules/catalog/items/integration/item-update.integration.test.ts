import { describe, expect, it } from "vitest";
import request from "supertest";
import app from "../../../../../src/app.js";
import { AuditAction, AuditEntityType, Unit, UserRole } from "../../../../../src/generated/prisma/enums.js";
import {
  authAs,
  authFor,
  buildCategory,
  buildItem,
  buildUser,
  expectAuditLog,
} from "../../catalog-test-helpers.js";

describe("item updates", () => {
  it("requires authentication", async () => {
    await request(app).patch("/api/items/1").send({ name: "Updated" }).expect(401);
  });

  it("rejects roles not authorized to update items", async () => {
    const category = await buildCategory();
    const item = await buildItem(category.id);
    await request(app)
      .patch(`/api/items/${item.id}`)
      .set("Authorization", await authAs(UserRole.DISTRIBUTOR))
      .send({ name: "Updated" })
      .expect(403);
  });

  it("rejects invalid update data", async () => {
    const category = await buildCategory();
    const item = await buildItem(category.id);
    const response = await request(app)
      .patch(`/api/items/${item.id}`)
      .set("Authorization", await authAs(UserRole.ADMIN))
      .send({ unit: "NOT_A_UNIT" })
      .expect(400);
    expect(response.body).toMatchObject({ success: false, message: "validation failed" });
  });

  it("updates an item and audits old and new values", async () => {
    const admin = await buildUser(UserRole.ADMIN);
    const category = await buildCategory();
    const item = await buildItem(category.id, { name: "Before Update", unit: Unit.PIECE });
    const response = await request(app)
      .patch(`/api/items/${item.id}`)
      .set("Authorization", authFor(admin))
      .send({ name: "  After Update  ", unit: Unit.KILOGRAM })
      .expect(200);

    expect(response.body).toMatchObject({
      success: true,
      data: { id: item.id.toString(), name: "After Update", unit: Unit.KILOGRAM },
    });
    const audit = await expectAuditLog({
      action: AuditAction.UPDATE,
      entityType: AuditEntityType.ITEM,
      entityId: item.id,
      userId: admin.id,
    });
    expect(audit.oldValues).toMatchObject({ name: "Before Update", unit: Unit.PIECE });
    expect(audit.newValues).toMatchObject({ name: "After Update", unit: Unit.KILOGRAM });
  });

  it("allows an item to retain its own name", async () => {
    const category = await buildCategory();
    const item = await buildItem(category.id, { name: "Own Name" });
    const response = await request(app)
      .patch(`/api/items/${item.id}`)
      .set("Authorization", await authAs(UserRole.ADMIN))
      .send({ name: item.name })
      .expect(200);
    expect(response.body.data).toMatchObject({ id: item.id.toString(), name: item.name });
  });

  it("rejects a duplicate item name in the same category", async () => {
    const category = await buildCategory();
    const item = await buildItem(category.id, { name: "Current Name" });
    await buildItem(category.id, { name: "Taken Name" });
    const response = await request(app)
      .patch(`/api/items/${item.id}`)
      .set("Authorization", await authAs(UserRole.ADMIN))
      .send({ name: "Taken Name" })
      .expect(409);
    expect(response.body).toEqual({
      success: false,
      message: "An item with this name already exists in this category",
    });
  });

  it("rejects moving an item into a category with a conflicting item name", async () => {
    const sourceCategory = await buildCategory();
    const targetCategory = await buildCategory();
    const movingItem = await buildItem(sourceCategory.id, { name: "Moving Item" });
    await buildItem(targetCategory.id, { name: "Target Name" });

    const response = await request(app)
      .patch(`/api/items/${movingItem.id}`)
      .set("Authorization", await authAs(UserRole.ADMIN))
      .send({ categoryId: targetCategory.id.toString(), name: "Target Name" })
      .expect(409);
    expect(response.body).toEqual({
      success: false,
      message: "An item with this name already exists in this category",
    });
  });

  it("returns 404 when moving an item to a missing category", async () => {
    const category = await buildCategory();
    const item = await buildItem(category.id);
    const response = await request(app)
      .patch(`/api/items/${item.id}`)
      .set("Authorization", await authAs(UserRole.ADMIN))
      .send({ categoryId: "9223372036854775807" })
      .expect(404);
    expect(response.body).toEqual({ success: false, message: "Category not found" });
  });

  it("returns 404 when the item to update does not exist", async () => {
    const response = await request(app)
      .patch("/api/items/9223372036854775807")
      .set("Authorization", await authAs(UserRole.ADMIN))
      .send({ name: "Updated" })
      .expect(404);
    expect(response.body).toEqual({ success: false, message: "Item not found" });
  });

  it("returns 400 for an invalid item ID parameter", async () => {
    const response = await request(app)
      .patch("/api/items/not-an-id")
      .set("Authorization", await authAs(UserRole.ADMIN))
      .send({ name: "Updated" })
      .expect(400);
    expect(response.body).toMatchObject({ success: false, message: "validation failed" });
  });
});
