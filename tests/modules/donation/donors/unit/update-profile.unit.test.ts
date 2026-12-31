import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  transaction: vi.fn(),
  findById: vi.fn(),
  update: vi.fn(),
  recordAudit: vi.fn(),
}));

vi.mock("../../../../../src/lib/prisma.js", () => ({
  prisma: { $transaction: mocks.transaction },
}));
vi.mock("../../../../../src/modules/donation/donors/donor.repository.js", () => ({
  findById: mocks.findById,
  update: mocks.update,
}));
vi.mock("../../../../../src/common/utils/audit.js", () => ({
  recordAudit: mocks.recordAudit,
}));

import * as donorService from "../../../../../src/modules/donation/donors/donor.service.js";
import { AuditAction, AuditEntityType } from "../../../../../src/generated/prisma/enums.js";
import { PrincipalType } from "../../../../../src/common/types/auth-user.js";

describe("donor profile updates", () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  it("audits the old and updated donor snapshots", async () => {
    const oldDonor = { id: 8n, name: "Old name", email: "donor@test.com" };
    const updatedDonor = { ...oldDonor, name: "New name" };
    mocks.transaction.mockImplementation(async (callback) => callback({}));
    mocks.findById.mockResolvedValue(oldDonor);
    mocks.update.mockResolvedValue(updatedDonor);

    await expect(donorService.updateMyProfile("8", { name: "New name" }, {
      sub: "8",
      principalType: PrincipalType.DONOR,
      sessionVersion: 0,
    })).resolves.toEqual(updatedDonor);

    expect(mocks.recordAudit).toHaveBeenCalledWith(expect.objectContaining({
      action: AuditAction.UPDATE,
      entityType: AuditEntityType.DONOR,
      entityId: 8n,
      oldValues: oldDonor,
      newValues: updatedDonor,
    }), {});
  });
});
