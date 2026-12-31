import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import request from "supertest";
import app from "../../../../src/app.js";
import { AuditAction, AuditEntityType, CategoryType, UserRole } from "../../../../src/generated/prisma/enums.js";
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

describe("parcel template updates", () => {
  it("updates a template's name and replaces its nested items, recording both snapshots", async () => {
    const admin = await createTestUser({ role: UserRole.ADMIN });
    const category = await createTestCategory({ name: CategoryType.FOOD });
    const oldItem = await createTestItem(category.id, { name: "Old Item" });
    const newItem = await createTestItem(category.id, { name: "New Item" });
    const template = await createTestParcelTemplate(admin.id, {
      name: "Original Kit",
      items: [{ itemId: oldItem.id, quantity: 1 }],
    });

    const response = await request(app)
      .patch(`/api/templates/${template.id}`)
      .set("Authorization", `Bearer ${createTestAccessToken(admin)}`)
      .send({
        name: "Updated Kit",
        items: [{ itemId: newItem.id.toString(), quantity: 3 }],
      })
      .expect(200);

    expect(response.body).toMatchObject({
      success: true,
      data: {
        id: template.id.toString(),
        name: "Updated Kit",
        parcelItems: [
          expect.objectContaining({
            itemId: newItem.id.toString(),
            quantity: "3",
            item: expect.objectContaining({ name: "New Item" }),
          }),
        ],
      },
    });

    const audit = await prisma.auditLog.findFirst({
      where: {
        action: AuditAction.UPDATE,
        entityType: AuditEntityType.PARCEL,
        entityId: template.id,
      },
    });
    expect(audit).not.toBeNull();
    expect(audit?.oldValues).toMatchObject({
      name: "Original Kit",
      parcelItems: [expect.objectContaining({ itemId: oldItem.id.toString(), quantity: "1" })],
    });
    expect(audit?.newValues).toMatchObject({
      name: "Updated Kit",
      parcelItems: [expect.objectContaining({ itemId: newItem.id.toString(), quantity: "3" })],
    });

    const oldItemIds = (audit?.oldValues as { parcelItems: Array<{ itemId: string }> }).parcelItems
      .map((parcelItem) => parcelItem.itemId);
    const newItemIds = (audit?.newValues as { parcelItems: Array<{ itemId: string }> }).parcelItems
      .map((parcelItem) => parcelItem.itemId);
    expect(oldItemIds).toContain(oldItem.id.toString());
    expect(oldItemIds).not.toContain(newItem.id.toString());
    expect(newItemIds).toContain(newItem.id.toString());
    expect(newItemIds).not.toContain(oldItem.id.toString());
  });

  it("allows changing a template category and returns the category summary", async () => {
    const admin = await createTestUser({ role: UserRole.ADMIN });
    const originalCategory = await createTestCategory({ name: CategoryType.FOOD });
    const targetCategory = await createTestCategory({ name: CategoryType.SCHOOL });
    const template = await createTestParcelTemplate(admin.id, {
      categoryId: originalCategory.id,
      name: "Reclassified Kit",
    });

    const response = await request(app)
      .patch(`/api/templates/${template.id}`)
      .set("Authorization", `Bearer ${createTestAccessToken(admin)}`)
      .send({ categoryId: targetCategory.id.toString() })
      .expect(200);

    expect(response.body.data).toMatchObject({
      category: { id: targetCategory.id.toString(), name: CategoryType.SCHOOL },
    });
  });

  it("rejects assigning a missing category without changing the template", async () => {
    const admin = await createTestUser({ role: UserRole.ADMIN });
    const category = await createTestCategory({ name: CategoryType.FOOD });
    const template = await createTestParcelTemplate(admin.id, {
      categoryId: category.id,
      name: "Existing Category Kit",
    });

    const response = await request(app)
      .patch(`/api/templates/${template.id}`)
      .set("Authorization", `Bearer ${createTestAccessToken(admin)}`)
      .send({ categoryId: "9223372036854775807" })
      .expect(404);

    expect(response.body).toEqual({ success: false, message: "Category not found" });
    const unchanged = await prisma.parcelTemplate.findUnique({ where: { id: template.id } });
    expect(unchanged?.categoryId).toBe(category.id);
  });

  it("rejects a duplicate name but allows the existing template to keep its name", async () => {
    const admin = await createTestUser({ role: UserRole.ADMIN });
    const first = await createTestParcelTemplate(admin.id, { name: "First Kit" });
    const second = await createTestParcelTemplate(admin.id, { name: "Second Kit" });
    const token = `Bearer ${createTestAccessToken(admin)}`;

    const duplicate = await request(app)
      .patch(`/api/templates/${first.id}`)
      .set("Authorization", token)
      .send({ name: second.name })
      .expect(409);
    expect(duplicate.body).toEqual({
      success: false,
      message: "A parcel template with this name already exists",
    });

    const unchangedName = await request(app)
      .patch(`/api/templates/${first.id}`)
      .set("Authorization", token)
      .send({ name: first.name })
      .expect(200);
    expect(unchangedName.body).toMatchObject({
      success: true,
      data: { id: first.id.toString(), name: first.name },
    });
  });

  it("rejects updates that reference a missing item without changing the template", async () => {
    const admin = await createTestUser({ role: UserRole.ADMIN });
    const category = await createTestCategory({ name: CategoryType.FOOD });
    const item = await createTestItem(category.id);
    const template = await createTestParcelTemplate(admin.id, {
      name: "Existing Kit",
      items: [{ itemId: item.id, quantity: 2 }],
    });

    const response = await request(app)
      .patch(`/api/templates/${template.id}`)
      .set("Authorization", `Bearer ${createTestAccessToken(admin)}`)
      .send({
        items: [{ itemId: "9223372036854775807", quantity: 4 }],
      })
      .expect(404);

    expect(response.body).toEqual({
      success: false,
      message: "Item with ID 9223372036854775807 not found",
    });
    const unchanged = await prisma.parcelTemplate.findUnique({
      where: { id: template.id },
      include: { parcelItems: true },
    });
    expect(unchanged?.name).toBe("Existing Kit");
    expect(unchanged?.parcelItems).toMatchObject([{ itemId: item.id }]);
    expect(unchanged?.parcelItems[0]?.quantity.toString()).toBe("2");
    expect(await prisma.auditLog.count({
      where: {
        action: AuditAction.UPDATE,
        entityType: AuditEntityType.PARCEL,
        entityId: template.id,
      },
    })).toBe(0);
  });
});
