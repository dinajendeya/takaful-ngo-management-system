import { describe, expect, it } from "vitest";
import { ExpenseCategoryEnum } from "../../../../../src/generated/prisma/enums.js";
import { createExpenseSchema } from "../../../../../src/modules/financial/expenses/expense.schema.js";

describe("create financial expense schema", () => {
  it("requires a description for OTHER expenses", () => {
    const result = createExpenseSchema.safeParse({
      category: ExpenseCategoryEnum.OTHER,
      amount: 20,
      financialAccountId: "1",
    });

    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.issues).toEqual(
        expect.arrayContaining([
          expect.objectContaining({
            path: ["description"],
            message: "Description is required for OTHER expenses",
          }),
        ]),
      );
    }
  });

  it("rejects blank descriptions for OTHER expenses", () => {
    expect(createExpenseSchema.safeParse({
      category: ExpenseCategoryEnum.OTHER,
      amount: 20,
      financialAccountId: "1",
      description: "   ",
    }).success).toBe(false);
  });
});
