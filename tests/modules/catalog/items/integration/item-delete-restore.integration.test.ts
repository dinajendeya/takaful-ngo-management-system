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

describe("item delete and restore", () => {
  it("requires authentication to delete an item", async () => {
    await request(app).delete("/api/items/1").expect(401);
  });

  it("rejects non-admin users from deleting items", async () => {
    const category = await buildCategory();
    const item = await buildItem(category.id);
    await request(app)
      .delete(`/api/items/${item.id}`)
      .set("Authorization", await authAs(UserRole.INVENTORY_MANAGER))
      .expect(403);
  });

  it("rejects an invalid item ID", async () => {
    const response = await request(app)
      .delete("/api/items/not-an-id")
      .set("Authorization", await authAs(UserRole.ADMIN))
      .expect(400);
    expect(response.body).toMatchObject({ success: false, message: "validation failed" });
  });

  it("soft-deletes an item and audits null deletedAt to a valid timestamp", async () => {
    const admin = await buildUser(UserRole.ADMIN);
    const category = await buildCategory();
    const item = await buildItem(category.id);
    const response = await request(app)
      .delete(`/api/items/${item.id}`)
      .set("Authorization", authFor(admin))
      .expect(204);
    expect(response.text).toBe("");

    const stored = await prisma.item.findUnique({ where: { id: item.id } });
    expect(stored?.deletedAt).toBeInstanceOf(Date);
    const audit = await expectAuditLog({
      action: AuditAction.DELETE,
      entityType: AuditEntityType.ITEM,
      entityId: item.id,
      userId: admin.id,
    });
    expect(audit.oldValues).toEqual({ deletedAt: null });
    const deletedAt = (audit.newValues as { deletedAt: string }).deletedAt;
    expect(Number.isNaN(new Date(deletedAt).getTime())).toBe(false);
  });

  it("allows repeated soft deletion without restoring the item", async () => {
    const admin = await buildUser(UserRole.ADMIN);
    const category = await buildCategory();
    const item = await buildItem(category.id);
    const token = authFor(admin);

    await request(app).delete(`/api/items/${item.id}`).set("Authorization", token).expect(204);
    const firstDeletedAt = (await prisma.item.findUniqueOrThrow({ where: { id: item.id } })).deletedAt;
    await request(app).delete(`/api/items/${item.id}`).set("Authorization", token).expect(204);

    const afterSecondDelete = await prisma.item.findUniqueOrThrow({ where: { id: item.id } });
    expect(afterSecondDelete.deletedAt).toBeInstanceOf(Date);
    expect(afterSecondDelete.deletedAt!.getTime()).toBeGreaterThanOrEqual(firstDeletedAt!.getTime());
    expect(await prisma.auditLog.count({
      where: { action: AuditAction.DELETE, entityType: AuditEntityType.ITEM, entityId: item.id },
    })).toBe(2);
  });

  it("restores a soft-deleted item and audits the deletedAt transition", async () => {
    const admin = await buildUser(UserRole.ADMIN);
    const category = await buildCategory();
    const item = await buildItem(category.id);
    await prisma.item.update({
      where: { id: item.id },
      data: { deletedAt: new Date("2026-01-01T00:00:00.000Z") },
    });

    const response = await request(app)
      .patch(`/api/items/${item.id}/restore`)
      .set("Authorization", authFor(admin))
      .expect(200);
    expect(response.body).toMatchObject({
      success: true,
      data: { id: item.id.toString(), deletedAt: null },
    });
    const audit = await expectAuditLog({
      action: AuditAction.UPDATE,
      entityType: AuditEntityType.ITEM,
      entityId: item.id,
      userId: admin.id,
    });
    expect(audit.oldValues).toEqual({ deletedAt: "2026-01-01T00:00:00.000Z" });
    expect(audit.newValues).toEqual({ deletedAt: null });
  });

  it("blocks restoring when an active same-name item already exists in the category", async () => {
    const admin = await buildUser(UserRole.ADMIN);
    const category = await buildCategory();
    const deleted = await buildItem(category.id, { name: "Duplicate Name" });
    await prisma.item.update({
      where: { id: deleted.id },
      data: { deletedAt: new Date("2026-01-01T00:00:00.000Z") },
    });
    const active = await buildItem(category.id, { name: "Duplicate Name" });

    const response = await request(app)
      .patch(`/api/items/${deleted.id}/restore`)
      .set("Authorization", authFor(admin))
      .expect(409);
    expect(response.body).toEqual({
      success: false,
      message: "An active item with this name already exists in this category",
    });
    expect((await prisma.item.findUnique({ where: { id: deleted.id } }))?.deletedAt).not.toBeNull();
    expect((await prisma.item.findUnique({ where: { id: active.id } }))?.deletedAt).toBeNull();
    expect(await prisma.auditLog.count({
      where: { entityType: AuditEntityType.ITEM, entityId: deleted.id },
    })).toBe(0);
  });

  it("allows restore of an item that is not soft-deleted", async () => {
    const admin = await buildUser(UserRole.ADMIN);
    const category = await buildCategory();
    const item = await buildItem(category.id);

    const response = await request(app)
      .patch(`/api/items/${item.id}/restore`)
      .set("Authorization", authFor(admin))
      .expect(200);
    expect(response.body).toMatchObject({
      success: true,
      data: { id: item.id.toString(), deletedAt: null },
    });
  });

  it("returns 404 when deleting an item that does not exist", async () => {
    const response = await request(app)
      .delete("/api/items/9223372036854775807")
      .set("Authorization", await authAs(UserRole.ADMIN))
      .expect(404);
    expect(response.body).toEqual({ success: false, message: "Item not found" });
  });

  it("returns 401 for restore without authentication", async () => {
    await request(app).patch("/api/items/1/restore").expect(401);
  });

  it("returns 403 when a non-admin tries to restore an item", async () => {
    const category = await buildCategory();
    const item = await buildItem(category.id);
    await request(app)
      .patch(`/api/items/${item.id}/restore`)
      .set("Authorization", await authAs(UserRole.INVENTORY_MANAGER))
      .expect(403);
  });

  it("returns 400 for an invalid restore ID", async () => {
    const response = await request(app)
      .patch("/api/items/not-an-id/restore")
      .set("Authorization", await authAs(UserRole.ADMIN))
      .expect(400);
    expect(response.body).toMatchObject({ success: false, message: "validation failed" });
  });

  it("returns 404 when restoring an item that does not exist", async () => {
    const response = await request(app)
      .patch("/api/items/9223372036854775807/restore")
      .set("Authorization", await authAs(UserRole.ADMIN))
      .expect(404);
    expect(response.body).toEqual({ success: false, message: "Item not found" });
  });
});
