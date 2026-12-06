import { describe, expect, it } from "vitest";
import { createProjectExpenseSchema } from "../../../../../src/modules/project/expenses/expense.schema.js";
import { ProjectExpenseCategory } from "../../../../../src/generated/prisma/enums.js";

describe("project expense schema", () => {
  it("accepts a positive expense with a valid category", () => {
    expect(createProjectExpenseSchema.safeParse({
      projectFundId: "1",
      category: ProjectExpenseCategory.DIRECT_AID,
      amount: 25,
    }).success).toBe(true);
  });

  it("rejects non-positive expense amounts", () => {
    expect(createProjectExpenseSchema.safeParse({
      projectFundId: "1",
      category: ProjectExpenseCategory.DIRECT_AID,
      amount: 0,
    }).success).toBe(false);
  });
});
