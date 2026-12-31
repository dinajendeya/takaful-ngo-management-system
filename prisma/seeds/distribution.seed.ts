import { Prisma, type PrismaClient } from "../../src/generated/prisma/client.js";
import type { AuthUser } from "../../src/common/types/auth-user.js";
import {
  EducationLevel,
  PrincipalType,
  ProjectMonetaryAidStatus,
  ProjectParcelStatus,
  ProjectStatus,
  UserRole,
} from "../../src/generated/prisma/enums.js";
import * as monetaryDistributionService from "../../src/modules/distribution/monetary-distributions/monetary-distribution.service.js";
import * as parcelDistributionService from "../../src/modules/distribution/parcel-distributions/parcel-distribution.service.js";

const familyInclude = {
  branch: { select: { id: true, name: true } },
  members: true,
  assessment: true,
  receivedParcels: {
    include: { allocation: { select: { projectParcelId: true } } },
  },
  receivedMonetaries: { select: { projectMonetaryAidId: true } },
} satisfies Prisma.FamilyInclude;

const projectInclude = {
  projectParcels: {
    include: {
      parcelTemplate: true,
      allocations: {
        include: {
          inventory: { include: { inventoryParcels: true } },
        },
      },
    },
  },
  monetaryAids: true,
} satisfies Prisma.ProjectInclude;

type SeedFamily = Prisma.FamilyGetPayload<{ include: typeof familyInclude }>;
type SeedProject = Prisma.ProjectGetPayload<{ include: typeof projectInclude }>;
type SeedParcelAid = SeedProject["projectParcels"][number];
type SeedMonetaryAid = SeedProject["monetaryAids"][number];

type ParcelPlan = {
  project: SeedProject;
  aid: SeedParcelAid;
  families: SeedFamily[];
};

const seedDate = new Date();
const largeFamilyMemberThreshold = 6;
const seededParcelMarker = (projectId: bigint, familyId: bigint) =>
  `Seed parcel distribution [seed:distribution:v1:parcel:${projectId}:${familyId}]`;
const seededMonetaryMarker = (aidId: bigint, familyId: bigint) =>
  `Seed monetary distribution [seed:distribution:v1:monetary:${aidId}:${familyId}]`;

const ageOf = (birthDate: Date) => {
  let age = seedDate.getFullYear() - birthDate.getFullYear();
  const beforeBirthday = seedDate.getMonth() < birthDate.getMonth()
    || (seedDate.getMonth() === birthDate.getMonth() && seedDate.getDate() < birthDate.getDate());
  if (beforeBirthday) age--;
  return age;
};

const isOrphanHousehold = (family: SeedFamily) =>
  family.members.some((member) => member.isOrphan);

const hasSchoolAgeChild = (family: SeedFamily, upperAgeExclusive: number) =>
  family.members.some((member) => {
    const age = ageOf(member.birthDate);
    return age >= 5 && age < upperAgeExclusive;
  });

const isHigherEducationHousehold = (family: SeedFamily) =>
  family.members.some((member) =>
    member.educationLevel === EducationLevel.BACHELOR
    || (member.educationMajor !== null && ageOf(member.birthDate) >= 18),
  );

const incomePerMember = (family: SeedFamily) => {
  if (!family.assessment) {
    throw new Error(`Family "${family.publicId}" has no financial assessment.`);
  }
  if (family.members.length === 0) {
    throw new Error(`Family "${family.publicId}" has no members for income-per-member ranking.`);
  }
  return new Prisma.Decimal(family.assessment.monthlyFamilyIncome).dividedBy(family.members.length);
};

const compareByIncomePerMember = (left: SeedFamily, right: SeedFamily) =>
  incomePerMember(left).comparedTo(incomePerMember(right))
  || left.publicId.localeCompare(right.publicId);

const parcelIsForAllFamilies = (project: SeedProject, aid: SeedParcelAid) => {
  const name = `${project.name} ${aid.parcelTemplate.name}`.toLowerCase();
  return !name.includes("orphan")
    && (
      project.name.toLowerCase().includes("ramadan")
      || aid.parcelTemplate.name.toLowerCase().includes("food")
      || aid.parcelTemplate.name.toLowerCase().includes("baby supplies")
      || aid.parcelTemplate.name.toLowerCase().includes("water-sanitation")
    );
};

const isEligibleForParcel = (family: SeedFamily, project: SeedProject, aid: SeedParcelAid) => {
  const name = `${project.name} ${aid.parcelTemplate.name}`.toLowerCase();
  if (name.includes("orphan") && !isOrphanHousehold(family)) return false;
  if (name.includes("baby supplies")
    && !family.members.some((member) => ageOf(member.birthDate) < 2)) {
    return false;
  }

  if (name.includes("school")) {
    const upperAgeExclusive = name.includes("elementary") ? 11 : 15;
    if (!hasSchoolAgeChild(family, upperAgeExclusive)) return false;
  }

  if (name.includes("winter clothing")) {
    const childAges = family.members.map((member) => ageOf(member.birthDate));
    if (name.includes("ages 5-7") && !childAges.some((age) => age >= 5 && age <= 7)) return false;
    if (name.includes("under 10") && !childAges.some((age) => age >= 5 && age < 10)) return false;
    if (name.includes("under 12") && !childAges.some((age) => age >= 5 && age < 12)) return false;
  }

  if (project.name.toLowerCase().includes("medical")
    && !family.members.some((member) => ageOf(member.birthDate) >= 60 || member.hasChronicDisease)) {
    return false;
  }

  return true;
};

const isEligibleForMonetaryAid = (family: SeedFamily, project: SeedProject) => {
  const name = project.name.toLowerCase();
  if (name.includes("orphan")) return isOrphanHousehold(family);
  if (name.includes("higher education")) return isHigherEducationHousehold(family);
  return true;
};

const familyBranchStock = (aid: SeedParcelAid, branchId: bigint) =>
  aid.allocations
    .filter((allocation) => allocation.inventory.isActive && allocation.inventory.branchId === branchId)
    .reduce((total, allocation) => {
      const stock = allocation.inventory.inventoryParcels.find(
        (parcel) => parcel.parcelTemplateId === aid.parcelTemplateId,
      )?.quantity ?? 0;
      return total + Math.min(allocation.availableQuantity, stock);
    }, 0);

const getDistributorActor = (
  distributorsByBranch: Map<string, bigint[]>,
  distributorIndexByBranch: Map<string, number>,
  branchId: bigint,
): AuthUser => {
  const key = branchId.toString();
  const branchDistributors = distributorsByBranch.get(key);
  if (!branchDistributors || branchDistributors.length === 0) {
    throw new Error(`No active distributor is assigned to branch ${key}.`);
  }
  const index = distributorIndexByBranch.get(key) ?? 0;
  const userId = branchDistributors[index % branchDistributors.length];
  if (userId === undefined) throw new Error(`No distributor was selected for branch ${key}.`);
  distributorIndexByBranch.set(key, index + 1);
  return {
    sub: userId.toString(),
    principalType: PrincipalType.USER,
    role: UserRole.DISTRIBUTOR,
    branchId: key,
    sessionVersion: 0,
  };
};

const buildParcelPlans = (families: SeedFamily[], projects: SeedProject[]): ParcelPlan[] => {
  const receivedByFamily = new Map(
    families.map((family) => [
      family.id.toString(),
      new Set(family.receivedParcels.map((receipt) => receipt.allocation.projectParcelId.toString())),
    ]),
  );
  const plans: ParcelPlan[] = [];

  for (const project of projects) {
    if (project.status !== ProjectStatus.ACTIVE) continue;

    for (const aid of project.projectParcels) {
      if (aid.status !== ProjectParcelStatus.ACTIVE) continue;
      const allFamilies = parcelIsForAllFamilies(project, aid);
      const remainingTarget = Math.max(
        0,
        aid.targetQuantity - aid.allocations.reduce((total, allocation) => total + allocation.beneficiariesCount, 0),
      );
      const branchCapacity = new Map<string, number>();
      for (const family of families) {
        const key = family.branchId.toString();
        if (!branchCapacity.has(key)) {
          branchCapacity.set(key, familyBranchStock(aid, family.branchId));
        }
      }

      const eligible = families
        .filter((family) => isEligibleForParcel(family, project, aid))
        .sort(compareByIncomePerMember);
      const existingRecipientCount = aid.allocations.reduce(
        (total, allocation) => total + allocation.beneficiariesCount,
        0,
      );
      const alreadyReceived = eligible.filter((family) =>
        receivedByFamily.get(family.id.toString())?.has(aid.id.toString()),
      );
      const candidates = eligible.filter((family) =>
        !receivedByFamily.get(family.id.toString())?.has(aid.id.toString()),
      );
      const seedSlots = allFamilies ? candidates.length : Math.max(0, 3 - existingRecipientCount);
      const intendedCount = Math.min(candidates.length, seedSlots, remainingTarget);
      const limit = intendedCount;
      const selected: SeedFamily[] = [];

      for (const family of candidates) {
        if (selected.length >= limit) break;
        const branchKey = family.branchId.toString();
        const available = branchCapacity.get(branchKey) ?? 0;
        if (available <= 0) continue;
        selected.push(family);
        branchCapacity.set(branchKey, available - 1);
      }

      if (allFamilies && selected.length !== candidates.length) {
        throw new Error(
          `Cannot distribute "${aid.parcelTemplate.name}" to every eligible family; branch-matched stock or target quantity is insufficient.`,
        );
      }
      if (selected.length > 0) plans.push({ project, aid, families: selected });
      if (!allFamilies && selected.length < intendedCount) {
        console.log(
          `  ⚠️ ${aid.parcelTemplate.name}: seeded ${selected.length} of ${intendedCount} planned eligible households due to branch stock/target limits.`,
        );
      }
      if (allFamilies && alreadyReceived.length > 0) {
        console.log(`  ℹ️ ${aid.parcelTemplate.name}: ${alreadyReceived.length} eligible family receipt(s) already exist.`);
      }
    }
  }

  return plans;
};

const distributeParcels = async (
  plans: ParcelPlan[],
  distributorsByBranch: Map<string, bigint[]>,
) => {
  const grouped = new Map<string, {
    project: SeedProject;
    family: SeedFamily;
    aids: SeedParcelAid[];
  }>();

  for (const plan of plans) {
    for (const family of plan.families) {
      const key = `${plan.project.id}:${family.id}`;
      const group = grouped.get(key) ?? { project: plan.project, family, aids: [] };
      group.aids.push(plan.aid);
      grouped.set(key, group);
    }
  }

  const distributorIndexByBranch = new Map<string, number>();
  let created = 0;
  for (const { project, family, aids } of grouped.values()) {
    await parcelDistributionService.create({
      projectId: project.id.toString(),
      familyId: family.id.toString(),
      parcelTemplateIds: aids.map((aid) => aid.parcelTemplateId.toString()),
      notes: seededParcelMarker(project.id, family.id),
    }, getDistributorActor(distributorsByBranch, distributorIndexByBranch, family.branchId));
    created += aids.length;
  }
  return created;
};

const emergencyCashRecipientAid = (
  family: SeedFamily,
  smallFamilyAid: SeedMonetaryAid,
  largeFamilyAid: SeedMonetaryAid,
) => family.members.length >= largeFamilyMemberThreshold ? largeFamilyAid : smallFamilyAid;

const buildMonetaryPlans = (families: SeedFamily[], projects: SeedProject[]) => {
  const emergencyProject = projects.find((project) => project.name === "Emergency Cash Assistance");
  const emergencyAids = emergencyProject?.monetaryAids ?? [];
  const smallFamilyAid = emergencyAids.find((aid) => aid.description?.toLowerCase().includes("small"));
  const largeFamilyAid = emergencyAids.find((aid) => aid.description?.toLowerCase().includes("large"));
  if (emergencyProject && (!smallFamilyAid || !largeFamilyAid)) {
    throw new Error('Emergency Cash Assistance must have both "small" and "large" family aids.');
  }

  const emergencyCohort = emergencyProject
    ? [...families].sort(compareByIncomePerMember).slice(0, 7)
    : [];
  if (emergencyProject && emergencyCohort.length < 7) {
    throw new Error("At least seven families are required to seed Emergency Cash Assistance.");
  }

  const plans: { project: SeedProject; aid: SeedMonetaryAid; family: SeedFamily }[] = [];
  const receivedByFamily = new Map(
    families.map((family) => [
      family.id.toString(),
      new Set(family.receivedMonetaries.map((receipt) => receipt.projectMonetaryAidId.toString())),
    ]),
  );

  for (const project of projects) {
    if (project.status !== ProjectStatus.ACTIVE) continue;

    for (const aid of project.monetaryAids) {
      if (aid.status !== ProjectMonetaryAidStatus.ACTIVE) continue;
      const receivedCount = families.reduce(
        (total, family) => total + Number(receivedByFamily.get(family.id.toString())?.has(aid.id.toString()) ?? false),
        0,
      );
      let eligible: SeedFamily[];

      if (project.id === emergencyProject?.id) {
        if (!smallFamilyAid || !largeFamilyAid) continue;
        eligible = emergencyCohort.filter((family) =>
          emergencyCashRecipientAid(family, smallFamilyAid, largeFamilyAid).id === aid.id,
        );
      } else {
        eligible = families
          .filter((family) => isEligibleForMonetaryAid(family, project))
          .sort(compareByIncomePerMember);
      }

      const candidates = eligible.filter((family) =>
        !receivedByFamily.get(family.id.toString())?.has(aid.id.toString()),
      );
      const recipients = candidates.slice(0, Math.max(0, aid.targetQuantity - receivedCount));
      for (const family of recipients) plans.push({ project, aid, family });
    }
  }

  return plans;
};

const distributeMonetaryAid = async (
  prisma: PrismaClient,
  plans: ReturnType<typeof buildMonetaryPlans>,
  distributorsByBranch: Map<string, bigint[]>,
) => {
  const projectFunds = await prisma.projectFund.findMany({
    where: { projectId: { in: [...new Set(plans.map((plan) => plan.project.id))] } },
    include: { financialAccount: true },
  });
  const accountByProjectAndCurrency = new Map(
    projectFunds
      .filter((fund) => fund.financialAccount.isActive)
      .map((fund) => [`${fund.projectId}:${fund.financialAccount.currency}`, fund.financialAccount]),
  );
  const distributorIndexByBranch = new Map<string, number>();
  let created = 0;

  for (const { project, aid, family } of plans) {
    const account = aid.currency
      ? accountByProjectAndCurrency.get(`${project.id}:${aid.currency}`)
      : undefined;
    if (!account) {
      throw new Error(`No active financial account matches the currency for "${project.name}".`);
    }
    await monetaryDistributionService.create({
      familyId: family.id.toString(),
      projectMonetaryAidId: aid.id.toString(),
      financialAccountId: account.id.toString(),
      notes: seededMonetaryMarker(aid.id, family.id),
    }, getDistributorActor(distributorsByBranch, distributorIndexByBranch, family.branchId));
    created++;
  }
  return created;
};

export async function seedDistributions(prisma: PrismaClient) {
  console.log("  -> Seeding Project Distributions...");

  const [families, projects, distributors] = await Promise.all([
    prisma.family.findMany({
      where: { deletedAt: null },
      include: familyInclude,
      orderBy: { publicId: "asc" },
    }),
    prisma.project.findMany({
      where: { status: ProjectStatus.ACTIVE },
      include: projectInclude,
      orderBy: { name: "asc" },
    }),
    prisma.user.findMany({
      where: { role: UserRole.DISTRIBUTOR, isActive: true, branchId: { not: null } },
      orderBy: { email: "asc" },
    }),
  ]);
  if (families.length === 0) throw new Error("No families found. Run seedFamilies first.");

  const distributorsByBranch = new Map<string, bigint[]>();
  for (const distributor of distributors) {
    if (distributor.branchId === null) continue;
    const key = distributor.branchId.toString();
    const branchDistributors = distributorsByBranch.get(key) ?? [];
    branchDistributors.push(distributor.id);
    distributorsByBranch.set(key, branchDistributors);
  }
  for (const branchId of new Set(families.map((family) => family.branchId.toString()))) {
    if (!distributorsByBranch.has(branchId)) {
      throw new Error(`No active distributor is assigned to family branch ${branchId}.`);
    }
  }

  const parcelPlans = buildParcelPlans(families, projects);
  const parcelCount = await distributeParcels(parcelPlans, distributorsByBranch);
  const monetaryPlans = buildMonetaryPlans(families, projects);
  const monetaryCount = await distributeMonetaryAid(prisma, monetaryPlans, distributorsByBranch);

  const emergencyCashProject = await prisma.project.findUnique({
    where: { name: "Emergency Cash Assistance" },
    select: { id: true },
  });
  if (emergencyCashProject) {
    const emergencyAidIds = await prisma.projectMonetaryAid.findMany({
      where: { projectId: emergencyCashProject.id },
      select: { id: true },
    });
    const emergencyRecipients = await prisma.familyReceivedMonetary.count({
      where: { projectMonetaryAidId: { in: emergencyAidIds.map((aid) => aid.id) } },
    });
    if (emergencyRecipients < 7) {
      throw new Error(`Emergency Cash Assistance has ${emergencyRecipients} recipients; at least seven are required.`);
    }
  }

  console.log(`  ✅ Distributions seeded (${parcelCount} parcel aids, ${monetaryCount} monetary aids).`);
}
