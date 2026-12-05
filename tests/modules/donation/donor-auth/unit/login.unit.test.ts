import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  findByEmail: vi.fn(),
  updateAuth: vi.fn(),
  verifyPassword: vi.fn(),
  recordAudit: vi.fn(),
}));

vi.mock("../../../../../src/modules/donation/donor-auth/donor-auth.repository.js", () => ({
  findByEmail: mocks.findByEmail,
  updateAuth: mocks.updateAuth,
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
vi.mock("../../../../../src/common/utils/audit.js", () => ({
  recordAudit: mocks.recordAudit,
}));

import * as donorAuthService from "../../../../../src/modules/donation/donor-auth/donor-auth.service.js";
import { AuditAction, AuditEntityType } from "../../../../../src/generated/prisma/enums.js";

describe("donor login", () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  it("audits an invalid password with the attempted email", async () => {
    const email = "wrong-password@test.com";
    mocks.findByEmail.mockResolvedValue({
      id: 8n,
      passwordHash: "stored-hash",
    });
    mocks.verifyPassword.mockResolvedValue(false);

    await expect(donorAuthService.login({ email, password: "incorrect" }))
      .rejects.toThrow("Invalid email or password");

    expect(mocks.recordAudit).toHaveBeenCalledWith(expect.objectContaining({
      action: AuditAction.LOGIN_FAILED,
      entityType: AuditEntityType.DONOR,
      newValues: { message: `Failed login attempt for ${email}` },
    }));
  });
});
