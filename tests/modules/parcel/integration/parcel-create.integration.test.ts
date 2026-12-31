import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import request from "supertest";
import app from "../../../../src/app.js";
import {
  AuditAction,
  AuditEntityType,
  CategoryType,
  GazaGovernorate,
  UserRole,
} from "../../../../src/generated/prisma/enums.js";
import { prisma } from "../../../../src/lib/prisma.js";
import { createTestCategory, createTestItem } from "../../../builders/item.builder.js";
import { createTestAccessToken, createTestUser } from "../../../builders/user.builder.js";
import { createTestParcelTemplate } from "../../../builders/parcel.builder.js";

const clearParcelTestData = async () => {
  await prisma.$transaction([
    prisma.auditLog.deleteMany(),
    prisma.parcelItem.deleteMany(),
    prisma.parcelTemplate.deleteMany(),
    prisma.item.deleteMany(),
    prisma.category.deleteMany(),
    prisma.user.deleteMany(),
  ]);
};

beforeAll(async () => {
  await prisma.$connect();
});
beforeEach(clearParcelTestData);
afterAll(clearParcelTestData);

describe("parcel template creation", () => {
  it("creates a template with nested items and writes a CREATE audit", async () => {
    const admin = await createTestUser({ role: UserRole.ADMIN });
    const category = await createTestCategory({ name: CategoryType.FOOD });
    const item = await createTestItem(category.id, { name: "Rice" });

    const response = await request(app)
      .post("/api/templates")
      .set("Authorization", `Bearer ${createTestAccessToken(admin)}`)
      .send({
        name: "Family Food Kit",
        categoryId: category.id.toString(),
        description: "Staple food supplies",
        items: [{ itemId: item.id.toString(), quantity: 2 }],
      })
      .expect(201);

    expect(response.body).toMatchObject({
      success: true,
      data: {
        name: "Family Food Kit",
        category: { id: category.id.toString(), name: category.name },
        description: "Staple food supplies",
        parcelItems: [
          expect.objectContaining({
            itemId: item.id.toString(),
            quantity: "2",
            item: expect.objectContaining({ id: item.id.toString(), name: "Rice" }),
          }),
        ],
      },
    });

    const audit = await prisma.auditLog.findFirst({
      where: {
        action: AuditAction.CREATE,
        entityType: AuditEntityType.PARCEL,
        entityId: BigInt(response.body.data.id),
      },
    });
    expect(audit).not.toBeNull();
    expect(audit?.newValues).toMatchObject({
      name: "Family Food Kit",
      parcelItems: [
        expect.objectContaining({
          itemId: item.id.toString(),
          quantity: "2",
        }),
      ],
    });
  });

  it("rejects a missing item without creating a template or audit record", async () => {
    const admin = await createTestUser({ role: UserRole.ADMIN });
    const category = await createTestCategory({ name: CategoryType.FOOD });
    const response = await request(app)
      .post("/api/templates")
      .set("Authorization", `Bearer ${createTestAccessToken(admin)}`)
      .send({
        name: "Invalid Item Kit",
        categoryId: category.id.toString(),
        items: [{ itemId: "9223372036854775807", quantity: 1 }],
      })
      .expect(404);

    expect(response.body).toEqual({
      success: false,
      message: "Item with ID 9223372036854775807 not found",
    });
    expect(await prisma.parcelTemplate.count({ where: { name: "Invalid Item Kit" } })).toBe(0);
    expect(await prisma.auditLog.count({
      where: { entityType: AuditEntityType.PARCEL },
    })).toBe(0);
  });

  it("rejects a duplicate template name with a conflict response", async () => {
    const admin = await createTestUser({ role: UserRole.ADMIN });
    const category = await createTestCategory({ name: CategoryType.FOOD });
    const item = await createTestItem(category.id);
    await createTestParcelTemplate(admin.id, {
      name: "Duplicate Kit",
      items: [{ itemId: item.id, quantity: 1 }],
    });

    const response = await request(app)
      .post("/api/templates")
      .set("Authorization", `Bearer ${createTestAccessToken(admin)}`)
      .send({
        name: "Duplicate Kit",
        categoryId: category.id.toString(),
        items: [{ itemId: item.id.toString(), quantity: 2 }],
      })
      .expect(409);

    expect(response.body).toEqual({
      success: false,
      message: "A parcel template with this name already exists",
    });
    expect(await prisma.parcelTemplate.count({ where: { name: "Duplicate Kit" } })).toBe(1);
  });
});
