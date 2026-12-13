import { describe, expect, it } from "vitest";
import request from "supertest";
import app from "../../../../../src/app.js";
import { AuditAction, AuditEntityType, Unit, UserRole } from "../../../../../src/generated/prisma/enums.js";
import { prisma } from "../../../../../src/lib/prisma.js";
import {
  authAs,
  authFor,
  buildCategory,
  buildItem,
  buildUser,
  expectAuditLog,
} from "../../catalog-test-helpers.js";

describe("item creation", () => {
  it("requires authentication", async () => {
    await request(app)
      .post("/api/items")
      .send({ categoryId: "1", name: "Rice", unit: Unit.PIECE })
      .expect(401);
  });

  it("rejects roles not authorized to create items", async () => {
    const category = await buildCategory();
    await request(app)
      .post("/api/items")
      .set("Authorization", await authAs(UserRole.DISTRIBUTOR))
      .send({ categoryId: category.id.toString(), name: "Rice", unit: Unit.PIECE })
      .expect(403);
  });

  it("rejects invalid item body data", async () => {
    const response = await request(app)
      .post("/api/items")
      .set("Authorization", await authAs(UserRole.ADMIN))
      .send({ categoryId: "invalid", name: "", unit: "UNKNOWN" })
      .expect(400);
    expect(response.body).toMatchObject({ success: false, message: "validation failed" });
  });

  it("returns 404 when creating an item for a missing category", async () => {
    const response = await request(app)
      .post("/api/items")
      .set("Authorization", await authAs(UserRole.ADMIN))
      .send({ categoryId: "9223372036854775807", name: "Rice", unit: Unit.PIECE })
      .expect(404);
    expect(response.body).toEqual({ success: false, message: "Category not found" });
  });

  it("rejects a duplicate name in the same category", async () => {
    const admin = await buildUser(UserRole.ADMIN);
    const category = await buildCategory();
    await buildItem(category.id, { name: "Rice" });

    const response = await request(app)
      .post("/api/items")
      .set("Authorization", authFor(admin))
      .send({ categoryId: category.id.toString(), name: "Rice", unit: Unit.KILOGRAM })
      .expect(409);
    expect(response.body).toEqual({
      success: false,
      message: "An item with this name already exists in this category",
    });
  });

  it("allows the same item name in a different category", async () => {
    const admin = await buildUser(UserRole.ADMIN);
    const categoryA = await buildCategory();
    const categoryB = await buildCategory();
    await buildItem(categoryA.id, { name: "Rice" });

    const response = await request(app)
      .post("/api/items")
      .set("Authorization", authFor(admin))
      .send({ categoryId: categoryB.id.toString(), name: "Rice", unit: Unit.KILOGRAM })
      .expect(201);
    expect(response.body).toMatchObject({
      success: true,
      data: {
        categoryId: categoryB.id.toString(),
        name: "Rice",
        unit: Unit.KILOGRAM,
      },
    });
  });

  it("trims item names and writes a CREATE audit", async () => {
    const admin = await buildUser(UserRole.ADMIN);
    const category = await buildCategory();
    const response = await request(app)
      .post("/api/items")
      .set("Authorization", authFor(admin))
      .send({
        categoryId: category.id.toString(),
        name: "  Lentils  ",
        unit: Unit.KILOGRAM,
      })
      .expect(201);

    expect(response.body).toMatchObject({
      success: true,
      data: { categoryId: category.id.toString(), name: "Lentils" },
    });
    const audit = await expectAuditLog({
      action: AuditAction.CREATE,
      entityType: AuditEntityType.ITEM,
      entityId: BigInt(response.body.data.id),
      userId: admin.id,
    });
    expect(audit.newValues).toMatchObject({ name: "Lentils", categoryId: category.id.toString() });
    expect(await prisma.item.count({
      where: { categoryId: category.id, name: "Lentils", deletedAt: null },
    })).toBe(1);
  });
});
