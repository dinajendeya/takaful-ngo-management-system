import { describe, expect, it } from "vitest";
import request from "supertest";
import app from "../../../../../src/app.js";
import { UserRole } from "../../../../../src/generated/prisma/enums.js";
import { prisma } from "../../../../../src/lib/prisma.js";
import { authAs, buildCategory, buildItem } from "../../catalog-test-helpers.js";

describe("item reads", () => {
  it("requires authentication to list items", async () => {
    await request(app).get("/api/items").expect(401);
  });

  it("forbids distributor role from listing items", async () => {
    await request(app)
      .get("/api/items")
      .set("Authorization", await authAs(UserRole.DISTRIBUTOR))
      .expect(403);
  });

  it("rejects invalid list query data", async () => {
    const response = await request(app)
      .get("/api/items?page=0")
      .set("Authorization", await authAs(UserRole.ADMIN))
      .expect(400);
    expect(response.body).toMatchObject({ success: false, message: "validation failed" });
  });

  it("filters items by category ID", async () => {
    const categoryA = await buildCategory();
    const categoryB = await buildCategory();
    const itemA = await buildItem(categoryA.id);
    await buildItem(categoryB.id);

    const response = await request(app)
      .get(`/api/items?categoryId=${categoryA.id}`)
      .set("Authorization", await authAs(UserRole.ADMIN))
      .expect(200);
    expect(response.body.data).toHaveLength(1);
    expect(response.body.data[0]).toMatchObject({
      id: itemA.id.toString(),
      categoryId: categoryA.id.toString(),
    });
  });

  it("searches item names case-insensitively", async () => {
    const category = await buildCategory();
    const item = await buildItem(category.id, { name: "Fresh Lentils" });

    const response = await request(app)
      .get("/api/items?search=lEnTiLs")
      .set("Authorization", await authAs(UserRole.INVENTORY_MANAGER))
      .expect(200);
    expect(response.body.data).toHaveLength(1);
    expect(response.body.data[0]).toMatchObject({ id: item.id.toString(), name: "Fresh Lentils" });
  });

  it("excludes soft-deleted items by default and when includeDeleted is false", async () => {
    const category = await buildCategory();
    const active = await buildItem(category.id, { name: "Active Item" });
    const deleted = await buildItem(category.id, { name: "Deleted Item" });
    await prisma.item.update({
      where: { id: deleted.id },
      data: { deletedAt: new Date("2026-01-01T00:00:00.000Z") },
    });
    const token = await authAs(UserRole.ADMIN);

    const defaultResponse = await request(app)
      .get("/api/items")
      .set("Authorization", token)
      .expect(200);
    expect(defaultResponse.body.data.map((item: { id: string }) => item.id))
      .toContain(active.id.toString());
    expect(defaultResponse.body.data.map((item: { id: string }) => item.id))
      .not.toContain(deleted.id.toString());

    const explicitFalse = await request(app)
      .get("/api/items?includeDeleted=false")
      .set("Authorization", token)
      .expect(200);
    expect(explicitFalse.body.data.map((item: { id: string }) => item.id))
      .not.toContain(deleted.id.toString());
  });

  it("includes deleted items when includeDeleted is true", async () => {
    const category = await buildCategory();
    const deleted = await buildItem(category.id, { name: "Archived Item" });
    await prisma.item.update({
      where: { id: deleted.id },
      data: { deletedAt: new Date("2026-01-01T00:00:00.000Z") },
    });

    const response = await request(app)
      .get("/api/items?includeDeleted=true")
      .set("Authorization", await authAs(UserRole.ADMIN))
      .expect(200);
    expect(response.body.data.map((item: { id: string }) => item.id))
      .toContain(deleted.id.toString());
  });

  it("paginates item results", async () => {
    const category = await buildCategory();
    await Promise.all([
      buildItem(category.id),
      buildItem(category.id),
      buildItem(category.id),
    ]);

    const response = await request(app)
      .get("/api/items?page=1&limit=2")
      .set("Authorization", await authAs(UserRole.ADMIN))
      .expect(200);
    expect(response.body.data).toHaveLength(2);
    expect(response.body.meta).toEqual({
      page: 1,
      limit: 2,
      total: 3,
      totalPages: 2,
      hasNextPage: true,
      hasPrevPage: false,
    });
  });

  it("returns a soft-deleted item by ID", async () => {
    const category = await buildCategory();
    const item = await buildItem(category.id, { name: "Soft Deleted Item" });
    await prisma.item.update({
      where: { id: item.id },
      data: { deletedAt: new Date("2026-01-01T00:00:00.000Z") },
    });

    const response = await request(app)
      .get(`/api/items/${item.id}`)
      .set("Authorization", await authAs(UserRole.ADMIN))
      .expect(200);
    expect(response.body).toMatchObject({
      success: true,
      data: { id: item.id.toString(), name: "Soft Deleted Item" },
    });
    expect(response.body.data.deletedAt).not.toBeNull();
  });

  it("returns 404 when an item ID does not exist", async () => {
    const response = await request(app)
      .get("/api/items/9223372036854775807")
      .set("Authorization", await authAs(UserRole.ADMIN))
      .expect(404);
    expect(response.body).toEqual({ success: false, message: "Item not found" });
  });

  it("returns 400 for an invalid item ID parameter", async () => {
    const response = await request(app)
      .get("/api/items/not-an-id")
      .set("Authorization", await authAs(UserRole.ADMIN))
      .expect(400);
    expect(response.body).toMatchObject({ success: false, message: "validation failed" });
  });
});
