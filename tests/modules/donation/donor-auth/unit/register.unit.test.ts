import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  transaction: vi.fn(),
  findByEmail: vi.fn(),
  create: vi.fn(),
  updateAuth: vi.fn(),
  createAccount: vi.fn(),
  hashPassword: vi.fn(),
  signAccessToken: vi.fn(),
  signRefreshToken: vi.fn(),
  recordAudit: vi.fn(),
  issueVerificationToken: vi.fn(),
}));

vi.mock("../../../../../src/lib/prisma.js", () => ({
  prisma: { $transaction: mocks.transaction },
}));
vi.mock("../../../../../src/modules/donation/donor-auth/donor-auth.repository.js", () => ({
  findByEmail: mocks.findByEmail,
  create: mocks.create,
  updateAuth: mocks.updateAuth,
}));
vi.mock("../../../../../src/modules/donation/donor-accounts/donor-account.repository.js", () => ({
  createAccount: mocks.createAccount,
}));
vi.mock("../../../../../src/common/utils/password.js", () => ({
  hashPassword: mocks.hashPassword,
  verifyPassword: vi.fn(),
}));
vi.mock("../../../../../src/common/utils/jwt.js", () => ({
  hashRefreshToken: vi.fn(),
  signAccessToken: mocks.signAccessToken,
  signRefreshToken: mocks.signRefreshToken,
  verifyRefreshToken: vi.fn(),
}));
vi.mock("../../../../../src/common/utils/audit.js", () => ({
  recordAudit: mocks.recordAudit,
}));
vi.mock("../../../../../src/common/verification/verification-token.service.js", () => ({
  issueVerificationToken: mocks.issueVerificationToken,
}));
vi.mock("../../../../../src/common/email/email.service.js", () => ({
  emailService: {
    sendEmailVerificationEmail: vi.fn(),
  },
}));

import * as donorAuthService from "../../../../../src/modules/donation/donor-auth/donor-auth.service.js";
import { donorRegisterSchema } from "../../../../../src/modules/donation/donor-auth/donor-auth.schema.js";

const validRegistration = {
  name: "Test Organization",
  contactPerson: "Test Contact",
  phone: "0501234567",
  email: "registration@test.com",
  password: "StrongPass1",
  donorType: "ORGANIZATION" as const,
  currency: "USD" as const,
};

describe("donor registration", () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  it("rejects a weak password at the registration boundary", () => {
    const result = donorRegisterSchema.safeParse({
      ...validRegistration,
      password: "weak",
    });

    expect(result.success).toBe(false);
  });

  it("persists only the password hash and creates the selected currency account", async () => {
    const tx = {};
    const donor = { id: 42n };
    mocks.hashPassword.mockResolvedValue("hashed-password");
    mocks.transaction.mockImplementation(async (callback) => callback(tx));
    mocks.findByEmail.mockResolvedValue(null);
    mocks.create.mockResolvedValue(donor);
    mocks.signAccessToken.mockReturnValue("access-token");
    mocks.signRefreshToken.mockReturnValue("refresh-token");
    mocks.issueVerificationToken.mockResolvedValue("verification-token");

    await expect(donorAuthService.register(validRegistration)).resolves.toEqual({
      accessToken: "access-token",
      refreshToken: "refresh-token",
    });

    expect(mocks.create).toHaveBeenCalledWith({
      name: validRegistration.name,
      contactPerson: validRegistration.contactPerson,
      phone: validRegistration.phone,
      email: validRegistration.email,
      donorType: validRegistration.donorType,
      passwordHash: "hashed-password",
    }, tx);
    expect(mocks.createAccount).toHaveBeenCalledWith(donor.id, "USD", tx);
  });

  it("rejects an email that is already registered", async () => {
    mocks.hashPassword.mockResolvedValue("hashed-password");
    mocks.transaction.mockImplementation(async (callback) => callback({}));
    mocks.findByEmail.mockResolvedValue({ id: 8n });

    await expect(donorAuthService.register(validRegistration))
      .rejects.toThrow("Email already registered");

    expect(mocks.create).not.toHaveBeenCalled();
    expect(mocks.createAccount).not.toHaveBeenCalled();
  });
});
