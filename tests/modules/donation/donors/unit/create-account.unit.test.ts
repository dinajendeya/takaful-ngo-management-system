import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  transaction: vi.fn(),
  findById: vi.fn(),
  findAccountByCurrency: vi.fn(),
  createAccount: vi.fn(),
  recordAudit: vi.fn(),
}));

vi.mock("../../../../../src/lib/prisma.js", () => ({
  prisma: { $transaction: mocks.transaction },
}));
vi.mock("../../../../../src/modules/donation/donors/donor.repository.js", () => ({
  findById: mocks.findById,
}));
vi.mock("../../../../../src/modules/donation/donor-accounts/donor-account.repository.js", () => ({
  findByCurrency: mocks.findAccountByCurrency,
  createAccount: mocks.createAccount,
}));
vi.mock("../../../../../src/common/utils/audit.js", () => ({
  recordAudit: mocks.recordAudit,
}));

import * as donorAccountService from "../../../../../src/modules/donation/donor-accounts/donor-account.service.js";
import { PrincipalType } from "../../../../../src/common/types/auth-user.js";

describe("donor account creation", () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  it("rejects a second account using the same currency", async () => {
    mocks.findById.mockResolvedValue({ id: 8n });
    mocks.transaction.mockImplementation(async (callback) => callback({}));
    mocks.findAccountByCurrency.mockResolvedValue({ id: 12n, currency: "USD" });

    await expect(donorAccountService.createMyAccount("8", "USD", {
      sub: "8",
      principalType: PrincipalType.DONOR,
      sessionVersion: 0,
    })).rejects.toThrow("An account for USD already exists");

    expect(mocks.createAccount).not.toHaveBeenCalled();
  });
});
