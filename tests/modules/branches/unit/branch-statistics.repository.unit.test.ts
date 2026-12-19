import { beforeEach, describe, expect, it, vi } from "vitest";

const { counts } = vi.hoisted(() => ({
  counts: {
    users: vi.fn(),
    families: vi.fn(),
    inventories: vi.fn(),
    distributions: vi.fn(),
  },
}));

vi.mock("../../../../src/lib/prisma.js", () => ({
  prisma: {
    user: { count: counts.users },
    family: { count: counts.families },
    inventory: { count: counts.inventories },
    distribution: { count: counts.distributions },
  },
}));

const { getStatistics } = await import("../../../../src/modules/branches/branch.repository.js");

describe("branch statistics repository", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    counts.users.mockResolvedValue(7);
    counts.families.mockResolvedValue(5);
    counts.inventories.mockResolvedValue(2);
    counts.distributions.mockResolvedValueOnce(3).mockResolvedValueOnce(4);
  });

  it("uses count queries with the branch and active/deleted/receipt filters", async () => {
    const statistics = await getStatistics(12n);

    expect(statistics).toEqual({
      totalUsers: 7,
      totalFamilies: 5,
      totalInventories: 2,
      totalMonetaryDistributions: 3,
      totalParcelDistributions: 4,
    });
    expect(counts.users).toHaveBeenCalledWith({ where: { branchId: 12n } });
    expect(counts.families).toHaveBeenCalledWith({
      where: { branchId: 12n, deletedAt: null },
    });
    expect(counts.inventories).toHaveBeenCalledWith({
      where: { branchId: 12n, isActive: true },
    });
    expect(counts.distributions).toHaveBeenNthCalledWith(1, {
      where: { branchId: 12n, receivedMonetaries: { some: {} } },
    });
    expect(counts.distributions).toHaveBeenNthCalledWith(2, {
      where: { branchId: 12n, receivedParcels: { some: {} } },
    });
  });
});
