import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import request from "supertest";
import app from "../../../../src/app.js";
import { CategoryType, ParcelTemplateStatus, UserRole } from "../../../../src/generated/prisma/enums.js";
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

describe("parcel template listing and retrieval", () => {
  it("paginates templates and filters by name and status", async () => {
    const admin = await createTestUser({ role: UserRole.ADMIN });
    const token = `Bearer ${createTestAccessToken(admin)}`;
    const category = await createTestCategory({ name: CategoryType.FOOD });
    const schoolCategory = await createTestCategory({ name: CategoryType.SCHOOL });
    const item = await createTestItem(category.id);
    await Promise.all([
      createTestParcelTemplate(admin.id, {
        name: "Emergency Food Kit",
        status: ParcelTemplateStatus.ACTIVE,
        items: [{ itemId: item.id, quantity: 1 }],
      }),
      createTestParcelTemplate(admin.id, {
        name: "School Supplies Kit",
        categoryId: schoolCategory.id,
        status: ParcelTemplateStatus.DRAFT,
        items: [{ itemId: item.id, quantity: 2 }],
      }),
      createTestParcelTemplate(admin.id, {
        name: "Medical Food Kit",
        status: ParcelTemplateStatus.ACTIVE,
        items: [{ itemId: item.id, quantity: 3 }],
      }),
    ]);

    const paginated = await request(app)
      .get("/api/templates")
      .set("Authorization", token)
      .query({ page: 1, limit: 2 })
      .expect(200);
    expect(paginated.body.success).toBe(true);
    expect(paginated.body.data).toHaveLength(2);
    expect(paginated.body.meta).toEqual({
      page: 1,
      limit: 2,
      total: 3,
      totalPages: 2,
      hasNextPage: true,
      hasPrevPage: false,
    });

    const searched = await request(app)
      .get("/api/templates")
      .set("Authorization", token)
      .query({ search: "School" })
      .expect(200);
    expect(searched.body.data).toHaveLength(1);
    expect(searched.body.data[0].name).toBe("School Supplies Kit");

    const active = await request(app)
      .get("/api/templates")
      .set("Authorization", token)
      .query({ status: ParcelTemplateStatus.ACTIVE })
      .expect(200);
    expect(active.body.data).toHaveLength(2);
    expect(active.body.data.map((template: { status: string }) => template.status))
      .toEqual([ParcelTemplateStatus.ACTIVE, ParcelTemplateStatus.ACTIVE]);

    const byCategory = await request(app)
      .get("/api/templates")
      .set("Authorization", token)
      .query({ categoryId: schoolCategory.id.toString() })
      .expect(200);
    expect(byCategory.body.data).toHaveLength(1);
    expect(byCategory.body.data[0]).toMatchObject({
      name: "School Supplies Kit",
      category: { id: schoolCategory.id.toString(), name: CategoryType.SCHOOL },
    });
  });

  it("returns a template with its nested items by id", async () => {
    const admin = await createTestUser({ role: UserRole.ADMIN });
    const category = await createTestCategory({ name: CategoryType.FOOD });
    const rice = await createTestItem(category.id, { name: "Rice" });
    const beans = await createTestItem(category.id, { name: "Beans" });
    const template = await createTestParcelTemplate(admin.id, {
      name: "Food Box",
      items: [
        { itemId: rice.id, quantity: 2 },
        { itemId: beans.id, quantity: 1 },
      ],
    });

    const response = await request(app)
      .get(`/api/templates/${template.id}`)
      .set("Authorization", `Bearer ${createTestAccessToken(admin)}`)
      .expect(200);

    expect(response.body).toMatchObject({
      success: true,
      data: {
        id: template.id.toString(),
        name: "Food Box",
        parcelItems: expect.arrayContaining([
          expect.objectContaining({
            itemId: rice.id.toString(),
            quantity: "2",
            item: expect.objectContaining({ name: "Rice" }),
          }),
          expect.objectContaining({
            itemId: beans.id.toString(),
            quantity: "1",
            item: expect.objectContaining({ name: "Beans" }),
          }),
        ]),
      },
    });
    expect(response.body.data.parcelItems).toHaveLength(2);
  });

  it("returns 404 when a template id does not exist", async () => {
    const admin = await createTestUser({ role: UserRole.ADMIN });
    const response = await request(app)
      .get("/api/templates/9223372036854775807")
      .set("Authorization", `Bearer ${createTestAccessToken(admin)}`)
      .expect(404);

    expect(response.body).toEqual({
      success: false,
      message: "Parcel template not found",
    });
  });
});
