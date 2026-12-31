import type { PrismaClient } from "../../src/generated/prisma/client.js";
import { Prisma } from "../../src/generated/prisma/client.js";
import type { AuthUser } from "../../src/common/types/auth-user.js";
import { recordAudit } from "../../src/common/utils/audit.js";
import { createAllocation } from "../../src/modules/inventory/transactions/transaction.service.js";
import {
  AuditAction,
  AuditEntityType,
  CategoryType,
  InventoryTransactionType,
  PrincipalType,
  ProjectParcelStatus,
  ProjectStatus,
  UserRole,
} from "../../src/generated/prisma/enums.js";

type InventorySpec = {
  branchName: string;
  name: string;
  location: string;
  isActive: boolean;
  createdByEmail: string;
};

type Warehouse = {
  id: bigint;
  name: string;
  branchId: bigint;
  branchName: string;
};

type AllocationPlan = {
  projectParcelAidId: bigint;
  projectId: bigint;
  projectName: string;
  projectParcelName: string;
  parcelTemplateId: bigint;
  parcelTemplateName: string;
  inventoryId: bigint;
  inventoryName: string;
  quantity: number;
};

type ProjectAidWithAllocations = Prisma.ProjectParcelAidGetPayload<{
  include: {
    project: true;
    parcelTemplate: true;
    allocations: { select: { inventoryId: true; availableQuantity: true; beneficiariesCount: true } };
  };
}>;

type ParcelTemplateForStock = {
  id: bigint;
  name: string;
  parcelItems: { itemId: bigint; quantity: Prisma.Decimal }[];
};

type FamilyForSeedInventory = {
  branchId: bigint;
  members: { birthDate: Date }[];
};

type DynamicParcelTargets = Map<string, Map<bigint, number>>;

const inventorySpecs: InventorySpec[] = [
  {
    branchName: "North Gaza Hub",
    name: "North Gaza Relief Warehouse",
    location: "Jabalia Camp, Main Street",
    isActive: true,
    createdByEmail: "admin@takaful.org",
  },
  {
    branchName: "Gaza City Center",
    name: "Gaza City Central Warehouse",
    location: "Omar Al-Mukhtar Street, Rimal",
    isActive: true,
    createdByEmail: "admin@takaful.org",
  },
  {
    branchName: "Deir al-Balah Branch",
    name: "Deir al-Balah Relief Warehouse",
    location: "Al-Khader Street, Near Al-Aqsa Hospital",
    isActive: true,
    createdByEmail: "deir.mgr@takaful.org",
  },
  {
    branchName: "Khan Younis Branch",
    name: "Khan Younis Relief Warehouse",
    location: "Al-Bahr Street, Near Nasser Hospital",
    isActive: true,
    createdByEmail: "khan.mgr@takaful.org",
  },
  {
    branchName: "Rafah Main Branch",
    name: "Rafah Main Warehouse",
    location: "Tel al-Sultan, Near Kuwaiti Hospital",
    isActive: false,
    createdByEmail: "rafah.mgr@takaful.org",
  },
];

const reservePolicy = new Map<string, number>([
  ["Happy Fiter Orphan Support 2026|Orphan Clothes", 20],
  ["Emergency Shelter Assistance|Emergency Family Shelter Kit", 20],
  ["Higher Education and Student Power Support 2026|Student Power Bank Support Kit", 40],
  ["Medical Aid for Elderly|Chronic Disease Medical Kit", 35],
  ["Orphan School Support 2026|Orphan School Aid", 100],
  ["School Support 2026|School Kit - Secondary", 90],
  ["Emergency Shelter Assistance|Shelter Repair Materials Kit", 90],
]);

const GazaShares = [28, 30, 32, 29, 31, 27, 33];
const NorthShares = [22, 24, 20, 23, 21, 25, 19];
const DeirShares = [25, 21, 27, 24, 26, 22, 23];

const stockMarker = (inventoryId: bigint) => `seed:inventory-stock:v1:${inventoryId}`;
const allocationMarker = (projectParcelAidId: bigint, inventoryId: bigint) =>
  `seed:project-parcel-allocation:v1:${projectParcelAidId}:${inventoryId}`;

const splitByWarehouse = (
  quantity: number,
  aidIndex: number,
  warehouses: Warehouse[],
) => {
  if (quantity <= 0) return new Map<string, number>();

  const percentages = new Map<string, number>();
  for (const warehouse of warehouses) {
    if (warehouse.branchName === "Gaza City Center") {
      percentages.set(warehouse.branchName, GazaShares[aidIndex % GazaShares.length] ?? 30);
    } else if (warehouse.branchName === "North Gaza Hub") {
      percentages.set(warehouse.branchName, NorthShares[aidIndex % NorthShares.length] ?? 22);
    } else if (warehouse.branchName === "Deir al-Balah Branch") {
      percentages.set(warehouse.branchName, DeirShares[aidIndex % DeirShares.length] ?? 25);
    }
  }
  const assignedPercentage = [...percentages.values()].reduce((sum, percentage) => sum + percentage, 0);
  const khanWarehouse = warehouses.find((warehouse) => warehouse.branchName === "Khan Younis Branch");
  if (!khanWarehouse) throw new Error('Active warehouse for "Khan Younis Branch" was not created.');
  percentages.set(khanWarehouse.branchName, 100 - assignedPercentage);

  const splits = new Map<string, number>();
  const remainders: { branchName: string; remainder: number }[] = [];
  let assigned = 0;
  for (const warehouse of warehouses) {
    const percentage = percentages.get(warehouse.branchName);
    if (percentage === undefined || percentage <= 0) {
      throw new Error(`Invalid allocation share for warehouse "${warehouse.name}".`);
    }
    const exactQuantity = quantity * percentage / 100;
    const wholeQuantity = Math.floor(exactQuantity);
    splits.set(warehouse.branchName, wholeQuantity);
    remainders.push({ branchName: warehouse.branchName, remainder: exactQuantity - wholeQuantity });
    assigned += wholeQuantity;
  }

  remainders.sort((left, right) =>
    right.remainder - left.remainder || left.branchName.localeCompare(right.branchName),
  );
  for (let remaining = quantity - assigned, index = 0; remaining > 0; remaining--, index++) {
    const remainder = remainders[index % remainders.length];
    if (!remainder) throw new Error("Could not distribute project parcel quantity across warehouses.");
    const branchName = remainder.branchName;
    splits.set(branchName, (splits.get(branchName) ?? 0) + 1);
  }
  return splits;
};

const stockQuantityForItem = (item: { name: string; category: { name: CategoryType } }) => {
  const highVolumeStock: Record<string, number> = {
    "Wheat Flour": 8000,
    "White Rice": 7500,
    "Cooking Oil": 6000,
    "Family Tent": 5000,
    "Heavy-Duty Tarpaulin": 10000,
    "Thermal Winter Blanket": 6000,
    "Fleece Blanket": 5000,
    "Nylon Rope": 6000,
  };
  const itemQuantity = highVolumeStock[item.name];
  if (itemQuantity !== undefined) return new Prisma.Decimal(itemQuantity);

  const categoryQuantities: Record<CategoryType, number> = {
    [CategoryType.FOOD]: 3000,
    [CategoryType.CLOTHING]: 1000,
    [CategoryType.CLEANING]: 1500,
    [CategoryType.SHELTER]: 1200,
    [CategoryType.HOUSING_APPLIANCE]: 1000,
    [CategoryType.SCHOOL]: 1200,
    [CategoryType.MEDICAL]: 600,
    [CategoryType.ELECTRONICS]: 500,
    [CategoryType.BLANKETS]: 1200,
    [CategoryType.BABY_SUPPLIES]: 600,
    [CategoryType.WATER_SANITATION]: 600,
  };
  return new Prisma.Decimal(categoryQuantities[item.category.name]);
};

const ageOf = (birthDate: Date, now: Date) => {
  let age = now.getFullYear() - birthDate.getFullYear();
  const beforeBirthday = now.getMonth() < birthDate.getMonth()
    || (now.getMonth() === birthDate.getMonth() && now.getDate() < birthDate.getDate());
  if (beforeBirthday) age--;
  return age;
};

const buildDynamicParcelTargets = (families: FamilyForSeedInventory[]): DynamicParcelTargets => {
  const targets: DynamicParcelTargets = new Map([
    ["Water-Sanitation Supplies Parcel", new Map<bigint, number>()],
    ["Baby Supplies Parcel", new Map<bigint, number>()],
  ]);
  const now = new Date();

  for (const family of families) {
    const waterBranchTargets = targets.get("Water-Sanitation Supplies Parcel");
    if (!waterBranchTargets) throw new Error("Water project target map was not initialized.");
    waterBranchTargets.set(family.branchId, (waterBranchTargets.get(family.branchId) ?? 0) + 1);

    if (family.members.some((member) => ageOf(member.birthDate, now) < 2)) {
      const babyBranchTargets = targets.get("Baby Supplies Parcel");
      if (!babyBranchTargets) throw new Error("Baby project target map was not initialized.");
      babyBranchTargets.set(family.branchId, (babyBranchTargets.get(family.branchId) ?? 0) + 1);
    }
  }

  return targets;
};

const buildAllocationPlan = (
  projectAids: ProjectAidWithAllocations[],
  warehouses: Warehouse[],
  dynamicTargets: DynamicParcelTargets,
) => {
  const plans: AllocationPlan[] = [];
  const activeAids = projectAids.filter((aid) =>
    aid.project.status === ProjectStatus.ACTIVE
    && aid.status !== ProjectParcelStatus.CANCELLED
    && aid.status !== ProjectParcelStatus.COMPLETED,
  );
  const foundReservePolicies = new Set<string>();

  for (const [aidIndex, aid] of activeAids.entries()) {
    const key = `${aid.project.name}|${aid.parcelTemplate.name}`;
    const reservePercent = reservePolicy.get(key) ?? 0;
    if (reservePolicy.has(key)) foundReservePolicies.add(key);

    const branchTargets = dynamicTargets.get(aid.parcelTemplate.name);
    if (branchTargets) {
      const totalTarget = [...branchTargets.values()].reduce((total, quantity) => total + quantity, 0);
      const activeBranchIds = new Set(warehouses.map((warehouse) => warehouse.branchId));
      if (totalTarget !== aid.targetQuantity) {
        throw new Error(
          `Dynamic recipient count for "${aid.parcelTemplate.name}" does not match its project target.`,
        );
      }
      if ([...branchTargets].some(([branchId, quantity]) => quantity > 0 && !activeBranchIds.has(branchId))) {
        throw new Error(`A recipient branch for "${aid.parcelTemplate.name}" has no active warehouse.`);
      }

      for (const warehouse of warehouses) {
        const branchTarget = branchTargets.get(warehouse.branchId) ?? 0;
        const currentCommitted = aid.allocations
          .filter((allocation) => allocation.inventoryId === warehouse.id)
          .reduce((total, allocation) => total + allocation.availableQuantity + allocation.beneficiariesCount, 0);
        if (currentCommitted > branchTarget) {
          throw new Error(
            `Existing allocations exceed the branch target for "${aid.project.name}" / "${aid.parcelTemplate.name}".`,
          );
        }
        const quantity = branchTarget - currentCommitted;
        if (quantity === 0) continue;
        plans.push({
          projectParcelAidId: aid.id,
          projectId: aid.projectId,
          projectName: aid.project.name,
          projectParcelName: aid.parcelTemplate.name,
          parcelTemplateId: aid.parcelTemplateId,
          parcelTemplateName: aid.parcelTemplate.name,
          inventoryId: warehouse.id,
          inventoryName: warehouse.name,
          quantity,
        });
      }
      continue;
    }

    const currentCommittedTotal = aid.allocations.reduce(
      (total, allocation) => total + allocation.availableQuantity + allocation.beneficiariesCount,
      0,
    );
    if (currentCommittedTotal > aid.targetQuantity) {
      throw new Error(
        `Existing allocations and distributions exceed target for "${aid.project.name}" / "${aid.parcelTemplate.name}".`,
      );
    }

    const targetUnallocated = Math.floor(aid.targetQuantity * reservePercent / 100);
    const plannedAllocationTotal = aid.targetQuantity - targetUnallocated;
    const amountToAdd = Math.max(0, plannedAllocationTotal - currentCommittedTotal);
    const split = splitByWarehouse(amountToAdd, aidIndex, warehouses);

    for (const warehouse of warehouses) {
      const quantity = split.get(warehouse.branchName) ?? 0;
      if (quantity === 0) continue;
      plans.push({
        projectParcelAidId: aid.id,
        projectId: aid.projectId,
        projectName: aid.project.name,
        projectParcelName: aid.parcelTemplate.name,
        parcelTemplateId: aid.parcelTemplateId,
        parcelTemplateName: aid.parcelTemplate.name,
        inventoryId: warehouse.id,
        inventoryName: warehouse.name,
        quantity,
      });
    }
  }

  const missingPolicies = [...reservePolicy.keys()].filter((key) => !foundReservePolicies.has(key));
  if (missingPolicies.length > 0) {
    throw new Error(`Configured allocation reserve aid(s) were not found: ${missingPolicies.join(", ")}.`);
  }
  return plans;
};

const buildParcelStock = (
  projectAids: ProjectAidWithAllocations[],
  plans: AllocationPlan[],
  parcelTemplates: ParcelTemplateForStock[],
  warehouses: Warehouse[],
  dynamicTargets: DynamicParcelTargets,
) => {
  const plannedByTemplateWarehouse = new Map<string, number>();
  const targetByTemplate = new Map<bigint, number>();
  const templateIndex = new Map(parcelTemplates.map((template, index) => [template.id, index]));

  for (const aid of projectAids) {
    if (
      aid.project.status !== ProjectStatus.ACTIVE
      || aid.status === ProjectParcelStatus.CANCELLED
      || aid.status === ProjectParcelStatus.COMPLETED
    ) continue;
    targetByTemplate.set(
      aid.parcelTemplateId,
      (targetByTemplate.get(aid.parcelTemplateId) ?? 0) + aid.targetQuantity,
    );
    for (const allocation of aid.allocations) {
      const key = `${aid.parcelTemplateId}:${allocation.inventoryId}`;
      plannedByTemplateWarehouse.set(
        key,
        (plannedByTemplateWarehouse.get(key) ?? 0) + allocation.availableQuantity,
      );
    }
  }
  for (const plan of plans) {
    const key = `${plan.parcelTemplateId}:${plan.inventoryId}`;
    plannedByTemplateWarehouse.set(key, (plannedByTemplateWarehouse.get(key) ?? 0) + plan.quantity);
  }

  const stock: { inventoryId: bigint; parcelTemplateId: bigint; quantity: number }[] = [];
  for (const template of parcelTemplates) {
    const totalTarget = targetByTemplate.get(template.id) ?? 0;
    const branchTargets = dynamicTargets.get(template.name);
    const reserveBuffer = totalTarget > 0 ? Math.ceil(totalTarget * 0.2) : 0;
    const templateAidIndex = templateIndex.get(template.id) ?? 0;
    const bufferSplit = totalTarget > 0
      ? splitByWarehouse(reserveBuffer, templateAidIndex, warehouses)
      : new Map<string, number>();

    for (const warehouse of warehouses) {
      const allocated = plannedByTemplateWarehouse.get(`${template.id}:${warehouse.id}`) ?? 0;
      const buffer = branchTargets
        ? Math.ceil((branchTargets.get(warehouse.branchId) ?? 0) * 0.2)
        : bufferSplit.get(warehouse.branchName) ?? 0;
      const quantity = branchTargets
        ? allocated + buffer
        : totalTarget > 0
          ? allocated + buffer
          : 250;
      stock.push({
        inventoryId: warehouse.id,
        parcelTemplateId: template.id,
        quantity: branchTargets ? quantity : Math.max(quantity, 1),
      });
    }
  }
  return stock;
};

const actorFromUser = (user: {
  id: bigint;
  role: UserRole;
  branchId: bigint | null;
}): AuthUser => ({
  sub: user.id.toString(),
  principalType: PrincipalType.USER,
  role: user.role,
  branchId: user.branchId?.toString() ?? null,
  sessionVersion: 0,
});

export async function seedInventory(prisma: PrismaClient) {
  console.log("  -> Seeding Inventories, Stock, and Project Allocations...");

  const [branches, users, items, parcelTemplates, projectAids, families] = await Promise.all([
    prisma.branch.findMany({
      where: { name: { in: inventorySpecs.map((spec) => spec.branchName) } },
    }),
    prisma.user.findMany({
      where: {
        email: {
          in: [
            "admin@takaful.org",
            "inventory1@takaful.org",
            "rafah.mgr@takaful.org",
            "khan.mgr@takaful.org",
            "deir.mgr@takaful.org",
          ],
        },
      },
    }),
    prisma.item.findMany({
      where: { deletedAt: null },
      include: { category: { select: { name: true } } },
    }),
    prisma.parcelTemplate.findMany({
      where: { status: "ACTIVE" },
      select: {
        id: true,
        name: true,
        parcelItems: { select: { itemId: true, quantity: true } },
      },
      orderBy: { name: "asc" },
    }),
    prisma.projectParcelAid.findMany({
      include: {
        project: true,
        parcelTemplate: true,
        allocations: { select: { inventoryId: true, availableQuantity: true, beneficiariesCount: true } },
      },
      orderBy: { id: "asc" },
    }),
    prisma.family.findMany({
      where: { deletedAt: null },
      select: {
        branchId: true,
        members: { select: { birthDate: true } },
      },
    }),
  ]);

  const branchMap = new Map(branches.map((branch) => [branch.name, branch]));
  const userMap = new Map(users.map((user) => [user.email, user]));
  const admin = userMap.get("admin@takaful.org");
  const inventoryManager = userMap.get("inventory1@takaful.org");
  if (!admin?.isActive || admin.role !== UserRole.ADMIN) {
    throw new Error('Active administrator "admin@takaful.org" not found. Run seedUsers first.');
  }
  if (!inventoryManager?.isActive || inventoryManager.role !== UserRole.INVENTORY_MANAGER) {
    throw new Error('Active inventory manager "inventory1@takaful.org" not found. Run seedUsers first.');
  }

  for (const spec of inventorySpecs) {
    const branch = branchMap.get(spec.branchName);
    if (!branch) throw new Error(`Branch "${spec.branchName}" not found. Run seedBranches first.`);
    if (branch.isActive !== spec.isActive) {
      throw new Error(`Branch "${spec.branchName}" has unexpected active status. Run seedBranches first.`);
    }

    const creator = userMap.get(spec.createdByEmail);
    if (!creator?.isActive) {
      throw new Error(`Active inventory creator "${spec.createdByEmail}" not found. Run seedUsers first.`);
    }
    if (creator.role === UserRole.BRANCH_MANAGER && creator.branchId !== branch.id) {
      throw new Error(`Branch manager "${spec.createdByEmail}" is not assigned to "${spec.branchName}".`);
    }
  }
  if (items.length === 0) throw new Error("No catalog items found. Run seedCatalog first.");
  if (parcelTemplates.length === 0) throw new Error("No active parcel templates found. Run seedParcels first.");
  if (projectAids.length === 0) throw new Error("No project parcel aids found. Run seedProjects first.");

  const dynamicTargets = buildDynamicParcelTargets(families);
  const inventoryMap = new Map<string, Warehouse>();
  await prisma.$transaction(async (tx) => {
    for (const spec of inventorySpecs) {
      const branch = branchMap.get(spec.branchName);
      const creator = userMap.get(spec.createdByEmail);
      if (!branch || !creator) {
        throw new Error(`Required branch or inventory creator for "${spec.name}" was not found.`);
      }

      const existing = await tx.inventory.findUnique({
        where: { branchId_name: { branchId: branch.id, name: spec.name } },
      });
      if (existing && !spec.isActive) {
        const [itemCount, parcelCount, allocationCount] = await Promise.all([
          tx.inventoryItem.count({ where: { inventoryId: existing.id } }),
          tx.inventoryParcel.count({ where: { inventoryId: existing.id } }),
          tx.projectParcelAllocation.count({ where: { inventoryId: existing.id } }),
        ]);
        if (itemCount + parcelCount + allocationCount > 0) {
          throw new Error(`Inactive Rafah inventory "${spec.name}" must remain empty; existing stock or allocations were found.`);
        }
      }

      const inventory = existing
        ? await tx.inventory.update({
          where: { id: existing.id },
          data: {
            location: spec.location,
            isActive: spec.isActive,
          },
        })
        : await tx.inventory.create({
          data: {
            name: spec.name,
            branchId: branch.id,
            location: spec.location,
            isActive: spec.isActive,
            createdById: creator.id,
          },
        });

      const changed = !existing
        || existing.location !== inventory.location
        || existing.isActive !== inventory.isActive;
      const auditExists = await tx.auditLog.findFirst({
        where: { entityType: AuditEntityType.INVENTORY, entityId: inventory.id },
        select: { id: true },
      });
      if (changed || !auditExists) {
        await recordAudit({
          userId: existing ? admin.id : creator.id,
          principalType: PrincipalType.USER,
          action: existing ? AuditAction.UPDATE : AuditAction.CREATE,
          entityType: AuditEntityType.INVENTORY,
          entityId: inventory.id,
          branchId: inventory.branchId,
          ...(existing && { oldValues: existing }),
          newValues: inventory,
        }, tx);
      }
      inventoryMap.set(spec.branchName, {
        id: inventory.id,
        name: inventory.name,
        branchId: inventory.branchId,
        branchName: spec.branchName,
      });
    }
  });

  const warehouses = inventorySpecs
    .filter((spec) => spec.isActive)
    .map((spec) => inventoryMap.get(spec.branchName))
    .filter((warehouse): warehouse is Warehouse => warehouse !== undefined);
  const inactiveRafah = inventoryMap.get("Rafah Main Branch");
  if (warehouses.length !== 4 || !inactiveRafah) {
    throw new Error("Expected four active warehouses and one Rafah warehouse.");
  }

  const allocationPlans = buildAllocationPlan(projectAids, warehouses, dynamicTargets);
  const parcelStock = buildParcelStock(
    projectAids,
    allocationPlans,
    parcelTemplates,
    warehouses,
    dynamicTargets,
  );
  const templateById = new Map(parcelTemplates.map((template) => [template.id, template]));
  const itemDemandByWarehouse = new Map<string, number>();
  for (const parcel of parcelStock) {
    const template = templateById.get(parcel.parcelTemplateId);
    if (!template) throw new Error(`Parcel template ${parcel.parcelTemplateId} was not fetched for stock calculation.`);
    for (const parcelItem of template.parcelItems) {
      const key = `${parcel.inventoryId}:${parcelItem.itemId}`;
      const requiredQuantity = parcel.quantity * parcelItem.quantity.toNumber();
      itemDemandByWarehouse.set(key, (itemDemandByWarehouse.get(key) ?? 0) + requiredQuantity);
    }
  }
  const inventoryActor = actorFromUser(inventoryManager);

  for (const warehouse of warehouses) {
    const marker = stockMarker(warehouse.id);
    const existingStockTransaction = await prisma.inventoryTransaction.findFirst({
      where: {
        destinationInventoryId: warehouse.id,
        transactionType: InventoryTransactionType.ADJUSTMENT,
        notes: marker,
      },
      select: { id: true },
    });
    if (existingStockTransaction) continue;

    const [existingItemCount, existingParcelCount] = await Promise.all([
      prisma.inventoryItem.count({ where: { inventoryId: warehouse.id } }),
      prisma.inventoryParcel.count({ where: { inventoryId: warehouse.id } }),
    ]);
    if (existingItemCount + existingParcelCount > 0) {
      throw new Error(
        `Warehouse "${warehouse.name}" already has stock but no seed stock transaction; refusing to duplicate inventory.`,
      );
    }

    const itemMovements = items.map((item) => {
      const itemDemand = itemDemandByWarehouse.get(`${warehouse.id}:${item.id}`) ?? 0;
      const baselineStock = stockQuantityForItem(item);
      return {
        itemId: item.id,
        quantity: Prisma.Decimal.max(baselineStock, new Prisma.Decimal(itemDemand)),
      };
    });
    const parcelMovements = parcelStock
      .filter((parcel) => parcel.inventoryId === warehouse.id)
      .map((parcel) => parcel);

    await prisma.$transaction(async (tx) => {
      const transaction = await tx.inventoryTransaction.create({
        data: {
          transactionType: InventoryTransactionType.ADJUSTMENT,
          destinationInventoryId: warehouse.id,
          createdById: inventoryManager.id,
          notes: marker,
          items: {
            create: itemMovements.map((item) => ({
              itemId: item.itemId,
              quantity: item.quantity,
            })),
          },
          parcels: {
            create: parcelMovements.map((parcel) => ({
              parcelTemplateId: parcel.parcelTemplateId,
              quantity: parcel.quantity,
            })),
          },
        },
        include: {
          items: { include: { item: true } },
          parcels: { include: { parcelTemplate: true } },
        },
      });

      for (const item of itemMovements) {
        await tx.inventoryItem.upsert({
          where: { inventoryId_itemId: { inventoryId: warehouse.id, itemId: item.itemId } },
          update: { quantity: { increment: item.quantity } },
          create: {
            inventoryId: warehouse.id,
            itemId: item.itemId,
            quantity: item.quantity,
          },
        });
      }
      for (const parcel of parcelMovements) {
        await tx.inventoryParcel.upsert({
          where: {
            inventoryId_parcelTemplateId: {
              inventoryId: warehouse.id,
              parcelTemplateId: parcel.parcelTemplateId,
            },
          },
          update: { quantity: { increment: parcel.quantity } },
          create: {
            inventoryId: warehouse.id,
            parcelTemplateId: parcel.parcelTemplateId,
            quantity: parcel.quantity,
          },
        });
      }

      await recordAudit({
        userId: inventoryManager.id,
        principalType: PrincipalType.USER,
        action: AuditAction.PROCESS,
        entityType: AuditEntityType.INVENTORY_TRANSACTION,
        entityId: transaction.id,
        branchId: warehouse.branchId,
        oldValues: {
          destinationInventoryId: warehouse.id,
          inventoryItemCount: 0,
          inventoryParcelCount: 0,
        },
        newValues: {
          destinationInventoryId: warehouse.id,
          inventoryTransaction: transaction,
          inventoryItemCount: itemMovements.length,
          inventoryParcelCount: parcelMovements.length,
        },
      }, tx);
    });
  }

  const allocationAidIds = new Set(allocationPlans.map((plan) => plan.projectParcelAidId));
  const zeroAllocationAids = projectAids.filter((aid) =>
    aid.project.status === ProjectStatus.ACTIVE
    && aid.status !== ProjectParcelStatus.CANCELLED
    && aid.status !== ProjectParcelStatus.COMPLETED
    && !allocationAidIds.has(aid.id)
    && (reservePolicy.get(`${aid.project.name}|${aid.parcelTemplate.name}`) ?? 0) === 100,
  );
  for (const aid of zeroAllocationAids) {
    const committed = aid.allocations.reduce(
      (total, allocation) => total + allocation.availableQuantity + allocation.beneficiariesCount,
      0,
    );
    if (committed > aid.targetQuantity) {
      throw new Error(
        `Donation allocations exceed target for "${aid.project.name}" / "${aid.parcelTemplate.name}".`,
      );
    }

    const donated = await prisma.inventoryTransactionParcel.aggregate({
      where: {
        parcelTemplateId: aid.parcelTemplateId,
        transaction: {
          is: {
            transactionType: InventoryTransactionType.DONATION,
            projectId: aid.projectId,
            donationId: { not: null },
          },
        },
      },
      _sum: { quantity: true },
    });
    if (committed !== (donated._sum.quantity ?? 0)) {
      throw new Error(
        `"${aid.project.name}" / "${aid.parcelTemplate.name}" is reserved for received donations.`,
      );
    }
  }

  for (const plan of allocationPlans) {
    const marker = allocationMarker(plan.projectParcelAidId, plan.inventoryId);
    const existingTransaction = await prisma.inventoryTransaction.findFirst({
      where: {
        transactionType: InventoryTransactionType.PROJECT_ALLOCATION,
        projectId: plan.projectId,
        sourceInventoryId: plan.inventoryId,
        notes: marker,
      },
      select: { id: true },
    });
    if (existingTransaction) continue;

    await createAllocation({
      sourceInventoryId: plan.inventoryId.toString(),
      projectId: plan.projectId.toString(),
      items: [],
      parcels: [{
        parcelTemplateId: plan.parcelTemplateId.toString(),
        quantity: plan.quantity,
      }],
      notes: marker,
    }, inventoryActor);
  }

  const allocationTotals = await prisma.projectParcelAllocation.groupBy({
    by: ["projectParcelId"],
    _sum: { availableQuantity: true, beneficiariesCount: true },
  });
  const allocationTotalByAid = new Map(
    allocationTotals.map((allocation) => [
      allocation.projectParcelId,
      (allocation._sum.availableQuantity ?? 0) + (allocation._sum.beneficiariesCount ?? 0),
    ]),
  );
  for (const aid of projectAids) {
    const total = allocationTotalByAid.get(aid.id) ?? 0;
    if (total > aid.targetQuantity) {
      throw new Error(`Seeded allocations and distributions exceed the target for "${aid.project.name}" / "${aid.parcelTemplate.name}".`);
    }
  }

  console.log(
    `  ✅ Inventories seeded (${inventorySpecs.length} warehouses, ${warehouses.length} active, ${allocationPlans.length} allocation transactions).`,
  );
}
