import { beforeEach, describe, expect, it, vi } from "vitest";
import { PrincipalType, UserRole } from "../../../../src/generated/prisma/enums.js";
import type { AuthUser } from "../../../../src/common/types/auth-user.js";

const { repository, cache } = vi.hoisted(() => ({
  repository: {
    findById: vi.fn(),
    getStatistics: vi.fn(),
  },
  cache: {
    get: vi.fn(),
    set: vi.fn(),
  },
}));

vi.mock("../../../../src/modules/branches/branch.repository.js", () => repository);
vi.mock("../../../../src/common/cache/cache.service.js", () => ({
  cacheService: cache,
}));
vi.mock("../../../../src/lib/prisma.js", () => ({
  prisma: { $transaction: vi.fn() },
}));

const { getBranchStatistics } = await import("../../../../src/modules/branches/branch.service.js");

describe("branch statistics service", () => {
  const statistics = {
    totalUsers: 3,
    totalFamilies: 2,
    totalInventories: 1,
    totalMonetaryDistributions: 4,
    totalParcelDistributions: 5,
  };
  const admin: AuthUser = {
    sub: "1",
    principalType: PrincipalType.USER,
    sessionVersion: 0,
    role: UserRole.ADMIN,
    branchId: null,
  };

  beforeEach(() => {
    vi.resetAllMocks();
    repository.findById.mockResolvedValue({ id: 12n });
    repository.getStatistics.mockResolvedValue(statistics);
    cache.get.mockResolvedValue(null);
  });

  it("returns cached statistics without querying Prisma counts", async () => {
    cache.get.mockResolvedValue(statistics);

    await expect(getBranchStatistics("12", admin)).resolves.toEqual(statistics);

    expect(repository.findById).toHaveBeenCalledWith(12n);
    expect(repository.getStatistics).not.toHaveBeenCalled();
    expect(cache.set).not.toHaveBeenCalled();
  });

  it("loads and caches statistics on a cache miss", async () => {
    await expect(getBranchStatistics("12", admin)).resolves.toEqual(statistics);

    expect(repository.getStatistics).toHaveBeenCalledWith(12n);
    expect(cache.set).toHaveBeenCalledWith("branches:12:statistics", statistics, 60);
  });
});
