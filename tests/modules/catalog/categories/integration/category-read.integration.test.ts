import { describe, expect, it } from "vitest";
import request from "supertest";
import app from "../../../../../src/app.js";
import { CategoryType, UserRole } from "@generated/enums.js";
import { prisma } from "../../../../../src/lib/prisma.js";
import { authAs, buildCategory } from "../../catalog-test-helpers.js";

describe("category reads", () => {
  it("requires authentication to list categories", async () => {
    await request(app).get("/api/categories").expect(401);
  });

  it("forbids distributor role from listing categories", async () => {
    await request(app)
      .get("/api/categories")
      .set("Authorization", await authAs(UserRole.DISTRIBUTOR))
      .expect(403);
  });

  it("rejects invalid pagination query values", async () => {
    const response = await request(app)
      .get("/api/categories?page=0")
      .set("Authorization", await authAs(UserRole.ADMIN))
      .expect(400);
    expect(response.body).toMatchObject({ success: false, message: "validation failed" });
  });

  it("lists categories with pagination metadata", async () => {
    const first = await buildCategory();
    const second = await buildCategory();
    const third = await buildCategory();
    const response = await request(app)
      .get("/api/categories?page=1&limit=2")
      .set("Authorization", await authAs(UserRole.ADMIN))
      .expect(200);

    expect(response.body.success).toBe(true);
    expect(response.body.data).toHaveLength(2);
    expect(response.body.meta).toEqual({
      page: 1,
      limit: 2,
      total: 3,
      totalPages: 2,
      hasNextPage: true,
      hasPrevPage: false,
    });
    expect([first.name, second.name, third.name]).toContain(response.body.data[0].name);
  });

  it("returns a category by ID", async () => {
    const category = await buildCategory();
    const response = await request(app)
      .get(`/api/categories/${category.id}`)
      .set("Authorization", await authAs(UserRole.INVENTORY_MANAGER))
      .expect(200);

    expect(response.body).toMatchObject({
      success: true,
      data: { id: category.id.toString(), name: category.name },
    });
  });

  it("returns 404 for a category that does not exist", async () => {
    const response = await request(app)
      .get("/api/categories/9223372036854775807")
      .set("Authorization", await authAs(UserRole.ADMIN))
      .expect(404);
    expect(response.body).toEqual({ success: false, message: "Category not found" });
  });

  it("returns 400 for an invalid category ID parameter", async () => {
    const response = await request(app)
      .get("/api/categories/not-an-id")
      .set("Authorization", await authAs(UserRole.ADMIN))
      .expect(400);
    expect(response.body).toMatchObject({ success: false, message: "validation failed" });
  });
});
