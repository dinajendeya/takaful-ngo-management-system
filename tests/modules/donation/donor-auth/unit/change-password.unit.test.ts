import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  findById: vi.fn(),
  verifyPassword: vi.fn(),
}));

vi.mock("../../../../../src/modules/donation/donor-auth/donor-auth.repository.js", () => ({
  findById: mocks.findById,
}));
vi.mock("../../../../../src/common/utils/password.js", () => ({
  hashPassword: vi.fn(),
  verifyPassword: mocks.verifyPassword,
}));
vi.mock("../../../../../src/common/utils/jwt.js", () => ({
  hashRefreshToken: vi.fn(),
  signAccessToken: vi.fn(),
  signRefreshToken: vi.fn(),
  verifyRefreshToken: vi.fn(),
}));

import * as donorAuthService from "../../../../../src/modules/donation/donor-auth/donor-auth.service.js";
import { donorChangePasswordSchema } from "../../../../../src/modules/donation/donor-auth/donor-auth.schema.js";

describe("donor password changes", () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  it("requires the current password to be correct", async () => {
    mocks.findById.mockResolvedValue({ id: 8n, passwordHash: "stored-hash" });
    mocks.verifyPassword.mockResolvedValue(false);

    await expect(donorAuthService.changePassword("8", "incorrect", "NewStrongPass2"))
      .rejects.toThrow("Current password is incorrect");
  });

  it("rejects a new password that does not meet the password policy", () => {
    const result = donorChangePasswordSchema.safeParse({
      currentPassword: "old-password",
      newPassword: "weak",
    });

    expect(result.success).toBe(false);
  });
});
