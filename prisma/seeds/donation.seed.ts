import { randomUUID } from "node:crypto";
import type { PrismaClient } from "../../src/generated/prisma/client.js";
import { Prisma } from "../../src/generated/prisma/client.js";
import {
  AuditAction,
  AuditEntityType,
  DonationDetailStatus,
  DonationStatus,
  DonorAccountStatus,
  DonorType,
  PrincipalType,
  UserRole,
} from "../../src/generated/prisma/enums.js";
import type { AuthUser } from "../../src/common/types/auth-user.js";
import { recordAudit } from "../../src/common/utils/audit.js";
import { hashPassword } from "../../src/common/utils/password.js";
import * as donationService from "../../src/modules/donation/donations/donation.service.js";
import type { CreateDonationDto } from "../../src/modules/donation/donations/donation.types.js";

type Currency = "USD" | "ILS" | "JOD";
type DonorAccountSeed = {
  currency: Currency;
  status?: DonorAccountStatus;
  suspendedReason?: string;
};
type DonorSeed = {
  key: string;
  name: string;
  contactPerson: string;
  phone: string;
  type: DonorType;
  notes: string;
  accounts: DonorAccountSeed[];
};
type DonationSeed = {
  key: string;
  donorKey: string;
  description: string;
  projectName?: string;
  monetary?: { currency: Currency; amount: string };
  items?: { name: string; quantity: string }[];
  parcels?: { name: string; quantity: number }[];
  receiveFinancial?: boolean;
  receiveInventory?: boolean;
};

const donorsToSeed: DonorSeed[] = [
  {
    key: "individual-mariam",
    name: "Mariam Khalil",
    contactPerson: "Mariam Khalil",
    phone: "+970 59 811 4001",
    type: DonorType.INDIVIDUAL,
    notes: "Local individual supporter.",
    accounts: [{ currency: "USD" }, { currency: "ILS" }],
  },
  {
    key: "ngo-community-relief",
    name: "Gaza Community Relief Network",
    contactPerson: "Rana Abu Samra",
    phone: "+970 59 811 4002",
    type: DonorType.NGO,
    notes: "Local humanitarian organization supporting emergency cash assistance.",
    accounts: [{ currency: "ILS" }, { currency: "USD" }],
  },
  {
    key: "government-education",
    name: "Palestinian Education Support Office",
    contactPerson: "Nabil Darwish",
    phone: "+970 59 811 4003",
    type: DonorType.GOVERNMENT,
    notes: "Public-sector education support partner.",
    accounts: [
      { currency: "JOD" },
      { currency: "USD", status: DonorAccountStatus.CLOSED },
    ],
  },
  {
    key: "company-al-amal",
    name: "Al Amal Trading Company",
    contactPerson: "Hani Masri",
    phone: "+970 59 811 4004",
    type: DonorType.COMPANY,
    notes: "Private-sector contributor to family assistance programmes.",
    accounts: [{ currency: "ILS" }],
  },
  {
    key: "organization-medical",
    name: "Gaza Medical Solidarity Foundation",
    contactPerson: "Dr. Salma Younis",
    phone: "+970 59 811 4005",
    type: DonorType.ORGANIZATION,
    notes: "Community foundation supporting health and relief programmes.",
    accounts: [
      { currency: "USD" },
      {
        currency: "ILS",
        status: DonorAccountStatus.SUSPENDED,
        suspendedReason: "Temporarily suspended pending routine account verification.",
      },
    ],
  },
  {
    key: "individual-yousef",
    name: "Yousef Abu Nasser",
    contactPerson: "Yousef Abu Nasser",
    phone: "+970 59 811 4006",
    type: DonorType.INDIVIDUAL,
    notes: "Individual donor of essential household goods.",
    accounts: [{ currency: "USD" }],
  },
  {
    key: "ngo-coastal-relief",
    name: "Coastal Relief Collective",
    contactPerson: "Lina Baroud",
    phone: "+970 59 811 4007",
    type: DonorType.NGO,
    notes: "Partner organization providing food and household parcels.",
    accounts: [{ currency: "USD" }],
  },
  {
    key: "company-noor-food",
    name: "Al Noor Food Supplies Ltd",
    contactPerson: "Sami Qudsi",
    phone: "+970 59 811 4008",
    type: DonorType.COMPANY,
    notes: "Local food and relief-supply business.",
    accounts: [{ currency: "USD" }],
  },
  {
    key: "organization-education",
    name: "Local Education Committee",
    contactPerson: "Maha Shurrab",
    phone: "+970 59 811 4009",
    type: DonorType.ORGANIZATION,
    notes: "Community education committee supporting children and students.",
    accounts: [{ currency: "ILS" }],
  },
  {
    key: "government-emergency",
    name: "Municipal Emergency Committee",
    contactPerson: "Fares Hamdan",
    phone: "+970 59 811 4010",
    type: DonorType.GOVERNMENT,
    notes: "Municipal partner coordinating emergency response.",
    accounts: [{ currency: "ILS" }],
  },
];

const donationsToSeed: DonationSeed[] = [
  {
    key: "mariam-usd-november-1",
    donorKey: "individual-mariam",
    description: "Individual contribution for general humanitarian operations.",
    monetary: { currency: "USD", amount: "2500.00" },
    receiveFinancial: true,
  },
  {
    key: "mariam-usd-november-2",
    donorKey: "individual-mariam",
    description: "Follow-up contribution for emergency household support.",
    monetary: { currency: "USD", amount: "1000.00" },
    receiveFinancial: true,
  },
  {
    key: "mariam-usd-pending",
    donorKey: "individual-mariam",
    description: "Pledged individual contribution awaiting transfer confirmation.",
    monetary: { currency: "USD", amount: "500.00" },
  },
  {
    key: "community-network-emergency-cash",
    donorKey: "ngo-community-relief",
    projectName: "Emergency Cash Assistance",
    description: "Designated ILS contribution for assessed emergency cash assistance.",
    monetary: { currency: "ILS", amount: "12000.00" },
    receiveFinancial: true,
  },
  {
    key: "education-office-student-support",
    donorKey: "government-education",
    projectName: "Higher Education and Student Power Support 2026",
    description: "Designated JOD contribution for student support.",
    monetary: { currency: "JOD", amount: "6000.00" },
    receiveFinancial: true,
  },
  {
    key: "amal-mixed-orphan-support",
    donorKey: "company-al-amal",
    projectName: "Happy Fiter Orphan Support 2026",
    description: "Combined cash and clothing-parcel contribution for orphan households.",
    monetary: { currency: "ILS", amount: "3500.00" },
    parcels: [{ name: "Orphan Clothes", quantity: 40 }],
    receiveFinancial: true,
    receiveInventory: true,
  },
  {
    key: "medical-foundation-cash",
    donorKey: "organization-medical",
    description: "General USD contribution for humanitarian response.",
    monetary: { currency: "USD", amount: "750.00" },
    receiveFinancial: true,
  },
  {
    key: "yousef-blankets-and-flour",
    donorKey: "individual-yousef",
    description: "Received household goods for general warehouse stock.",
    items: [
      { name: "Thermal Winter Blanket", quantity: "500.000" },
      { name: "Wheat Flour", quantity: "1000.000" },
    ],
    receiveInventory: true,
  },
  {
    key: "coastal-ramadan-parcels",
    donorKey: "ngo-coastal-relief",
    description: "Received Ramadan food parcels for general warehouse stock.",
    parcels: [{ name: "Ramadan Food Basket 2026", quantity: 50 }],
    receiveInventory: true,
  },
  {
    key: "noor-shelter-project-parcels",
    donorKey: "company-noor-food",
    projectName: "Emergency Shelter Assistance",
    description: "Family shelter kits designated to the emergency shelter project.",
    parcels: [{ name: "Emergency Family Shelter Kit", quantity: 20 }],
    receiveInventory: true,
  },
  {
    key: "education-committee-orphan-parcels",
    donorKey: "organization-education",
    projectName: "Orphan School Support 2026",
    description: "School parcels designated to support orphaned students.",
    parcels: [{ name: "Orphan School Aid", quantity: 50 }],
    receiveInventory: true,
  },
  {
    key: "municipal-winter-parcel-pending",
    donorKey: "government-emergency",
    description: "Winter blanket parcels pledged and awaiting physical delivery.",
    parcels: [{ name: "Winter Warmth Kit (Blankets)", quantity: 25 }],
  },
  {
    key: "medical-foundation-clinic-parcels",
    donorKey: "organization-medical",
    projectName: "Medical Aid for Elderly",
    description: "Medical support kits designated for older people with chronic conditions.",
    parcels: [{ name: "Chronic Disease Medical Kit", quantity: 25 }],
    receiveInventory: true,
  },
  {
    key: "education-office-power-parcels",
    donorKey: "government-education",
    projectName: "Higher Education and Student Power Support 2026",
    description: "Student charging kits designated for higher education support.",
    parcels: [{ name: "Student Power Bank Support Kit", quantity: 10 }],
    receiveInventory: true,
  },
];

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const recordSeedAuditOnce = async (
  tx: Prisma.TransactionClient,
  data: Parameters<typeof recordAudit>[0],
  seedMarker: string,
) => {
  const priorAudits = await tx.auditLog.findMany({
    where: {
      entityType: data.entityType,
      entityId: data.entityId,
      action: data.action,
    },
    select: { newValues: true },
  });
  if (priorAudits.some((audit) =>
    isObject(audit.newValues) && audit.newValues.seedMarker === seedMarker
  )) {
    return;
  }

  await recordAudit({
    ...data,
    newValues: {
      ...(isObject(data.newValues) ? data.newValues : {}),
      seedMarker,
    },
  }, tx);
};

const accountAuditMarker = (id: bigint) => `donor-account:${id}`;
const donorAuditMarker = (id: bigint) => `donor:${id}`;

const requireUser = async (
  prisma: PrismaClient,
  email: string,
  role: UserRole,
) => {
  const user = await prisma.user.findUnique({ where: { email } });
  if (!user?.isActive || user.role !== role) {
    throw new Error(`Active ${role} "${email}" not found. Run seedUsers first.`);
  }
  return user;
};

const receiveActor = (id: bigint, role: UserRole): AuthUser => ({
  sub: id.toString(),
  principalType: PrincipalType.USER,
  role,
  branchId: null,
  mustChangePassword: false,
  sessionVersion: 0,
});

const ensureProjectParcelCapacity = async (
  prisma: PrismaClient,
  projectId: bigint,
  parcelTemplateId: bigint,
  quantity: number,
  projectName: string,
  parcelName: string,
) => {
  const aid = await prisma.projectParcelAid.findUnique({
    where: { projectId_parcelTemplateId: { projectId, parcelTemplateId } },
  });
  if (!aid) {
    throw new Error(`Project "${projectName}" does not include parcel "${parcelName}".`);
  }

  const allocation = await prisma.projectParcelAllocation.aggregate({
    where: { projectParcelId: aid.id },
    _sum: { availableQuantity: true, beneficiariesCount: true },
  });
  const alreadyCommitted = (allocation._sum.availableQuantity ?? 0)
    + (allocation._sum.beneficiariesCount ?? 0);
  if (alreadyCommitted + quantity > aid.targetQuantity) {
    throw new Error(
      `Donation of ${quantity} "${parcelName}" would exceed "${projectName}" target `
      + `(${alreadyCommitted}/${aid.targetQuantity} already committed).`,
    );
  }
};

const reconcileDonorAccountAggregates = async (
  prisma: PrismaClient,
  actorId: bigint,
  accountIds: bigint[],
) => {
  await prisma.$transaction(async (tx) => {
    for (const accountId of accountIds) {
      const account = await tx.donorAccount.findUnique({ where: { id: accountId } });
      if (!account) throw new Error(`Donor account ${accountId} not found during aggregate reconciliation.`);
      const receivedDonations = await tx.donationMonetary.findMany({
        where: {
          donorAccountId: accountId,
          status: DonationDetailStatus.RECEIVED,
        },
        include: { donation: { select: { receivedAt: true } } },
      });
      const totalDonated = receivedDonations.reduce(
        (total, detail) => total.plus(detail.amount),
        new Prisma.Decimal(0),
      );
      const receivedDates = receivedDonations
        .map((detail) => detail.donation.receivedAt)
        .filter((date): date is Date => date !== null)
        .sort((left, right) => left.getTime() - right.getTime());
      const firstDonationAt = receivedDates[0] ?? null;
      const lastDonationAt = receivedDates[receivedDates.length - 1] ?? null;
      const changed = !account.totalDonated.equals(totalDonated)
        || account.donationCount !== receivedDonations.length
        || account.firstDonationAt?.getTime() !== firstDonationAt?.getTime()
        || account.lastDonationAt?.getTime() !== lastDonationAt?.getTime();
      if (!changed) continue;

      const updatedAccount = await tx.donorAccount.update({
        where: { id: accountId },
        data: {
          totalDonated,
          donationCount: receivedDonations.length,
          firstDonationAt,
          lastDonationAt,
        },
      });
      await recordSeedAuditOnce(tx, {
        userId: actorId,
        principalType: PrincipalType.USER,
        action: AuditAction.UPDATE,
        entityType: AuditEntityType.DONOR_ACCOUNT,
        entityId: accountId,
        oldValues: account,
        newValues: updatedAccount,
      }, `donor-account-aggregate:${accountId}:${totalDonated.toFixed(2)}:${receivedDonations.length}`);
    }
  }, { timeout: 30_000 });
};

export async function seedDonations(prisma: PrismaClient) {
  console.log("  -> Seeding Donors and Donations...");

  const [admin, financeManager, inventoryManager] = await Promise.all([
    requireUser(prisma, "admin@takaful.org", UserRole.ADMIN),
    requireUser(prisma, "finance1@takaful.org", UserRole.FINANCE_MANAGER),
    requireUser(prisma, "inventory1@takaful.org", UserRole.INVENTORY_MANAGER),
  ]);
  const passwordHash = await hashPassword("Donor@2024!");

  const seededDonors = await prisma.$transaction(async (tx) => {
    const donorMap = new Map<string, Awaited<ReturnType<typeof tx.donor.create>>>();
    const donorAccounts = new Map<string, Awaited<ReturnType<typeof tx.donorAccount.upsert>>>();

    for (const donorSeed of donorsToSeed) {
      const marker = `[seed:donation:v1:donor:${donorSeed.key}]`;
      const notes = `${donorSeed.notes} ${marker}`;
      const existing = await tx.donor.findFirst({ where: { notes: { contains: marker } } });
      const changed = existing !== null && (
        existing.name !== donorSeed.name
        || existing.contactPerson !== donorSeed.contactPerson
        || existing.phone !== donorSeed.phone
        || existing.donorType !== donorSeed.type
        || existing.notes !== notes
      );
      const donor = existing
        ? await tx.donor.update({
          where: { id: existing.id },
          data: {
            name: donorSeed.name,
            contactPerson: donorSeed.contactPerson,
            phone: donorSeed.phone,
            donorType: donorSeed.type,
            notes,
          },
        })
        : await tx.donor.create({
          data: {
            name: donorSeed.name,
            contactPerson: donorSeed.contactPerson,
            phone: donorSeed.phone,
            email: `donor-${randomUUID()}@seed.takaful.org`,
            passwordHash,
            donorType: donorSeed.type,
            notes,
          },
        });
      donorMap.set(donorSeed.key, donor);

      await recordSeedAuditOnce(tx, {
        userId: admin.id,
        principalType: PrincipalType.USER,
        action: changed ? AuditAction.UPDATE : AuditAction.CREATE,
        entityType: AuditEntityType.DONOR,
        entityId: donor.id,
        ...(existing && { oldValues: existing }),
        newValues: donor,
      }, donorAuditMarker(donor.id));

      for (const accountSeed of donorSeed.accounts) {
        const status = accountSeed.status ?? DonorAccountStatus.ACTIVE;
        const suspendedReason = accountSeed.suspendedReason ?? null;
        const existingAccount = await tx.donorAccount.findUnique({
          where: {
            donorId_currency: {
              donorId: donor.id,
              currency: accountSeed.currency,
            },
          },
        });
        const donorAccount = await tx.donorAccount.upsert({
          where: {
            donorId_currency: {
              donorId: donor.id,
              currency: accountSeed.currency,
            },
          },
          update: { status, suspendedReason },
          create: {
            donorId: donor.id,
            currency: accountSeed.currency,
            status,
            suspendedReason,
          },
        });
        donorAccounts.set(`${donorSeed.key}:${accountSeed.currency}`, donorAccount);

        await recordSeedAuditOnce(tx, {
          userId: admin.id,
          principalType: PrincipalType.USER,
          action: existingAccount
            && (existingAccount.status !== donorAccount.status
              || existingAccount.suspendedReason !== donorAccount.suspendedReason)
            ? AuditAction.UPDATE
            : AuditAction.CREATE,
          entityType: AuditEntityType.DONOR_ACCOUNT,
          entityId: donorAccount.id,
          ...(existingAccount && { oldValues: existingAccount }),
          newValues: donorAccount,
        }, accountAuditMarker(donorAccount.id));
      }
    }

    return { donors: donorMap, donorAccounts };
  }, { timeout: 30_000 });

  const [projects, items, parcelTemplates, financialAccounts, inventory] = await Promise.all([
    prisma.project.findMany({
      where: { status: "ACTIVE" },
      include: { monetaryAids: { select: { currency: true } } },
    }),
    prisma.item.findMany({
      where: { name: { in: [...new Set(donationsToSeed.flatMap((donation) => donation.items?.map((item) => item.name) ?? []))] } },
      select: { id: true, name: true },
    }),
    prisma.parcelTemplate.findMany({
      where: { name: { in: [...new Set(donationsToSeed.flatMap((donation) => donation.parcels?.map((parcel) => parcel.name) ?? []))] } },
      select: { id: true, name: true, status: true },
    }),
    prisma.financialAccount.findMany({
      where: { name: { in: ["Bank of Palestine - USD", "Bank of Palestine - ILS", "Bank of Palestine - JOD"] } },
    }),
    prisma.inventory.findFirst({
      where: { name: "Deir al-Balah Relief Warehouse", isActive: true },
    }),
  ]);

  const projectMap = new Map(projects.map((project) => [project.name, project]));
  const itemMap = new Map(items.map((item) => [item.name, item]));
  const parcelMap = new Map(parcelTemplates.map((parcel) => [parcel.name, parcel]));
  const financialAccountMap = new Map(financialAccounts.map((account) => [account.currency, account]));
  if (!inventory) throw new Error('Active inventory "Deir al-Balah Relief Warehouse" not found. Run seedInventory first.');

  for (const donationSeed of donationsToSeed) {
    const donor = seededDonors.donors.get(donationSeed.donorKey);
    if (!donor) throw new Error(`Donor "${donationSeed.donorKey}" was not seeded.`);
    const project = donationSeed.projectName
      ? projectMap.get(donationSeed.projectName)
      : undefined;
    if (donationSeed.projectName && !project) {
      throw new Error(`Active project "${donationSeed.projectName}" was not found. Run seedProjects first.`);
    }

    let monetaryAccount: Awaited<ReturnType<typeof prisma.donorAccount.findUnique>> | undefined;
    if (donationSeed.monetary) {
      monetaryAccount = seededDonors.donorAccounts.get(
        `${donationSeed.donorKey}:${donationSeed.monetary.currency}`,
      );
      if (!monetaryAccount || monetaryAccount.status !== DonorAccountStatus.ACTIVE) {
        throw new Error(
          `Active ${donationSeed.monetary.currency} donor account for "${donationSeed.donorKey}" was not found.`,
        );
      }
      if (project && !project.monetaryAids.some((aid) => aid.currency === donationSeed.monetary?.currency)) {
        throw new Error(
          `Project "${project.name}" has no monetary aid in ${donationSeed.monetary.currency}.`,
        );
      }
    }

    const note = `${donationSeed.description} [seed:donation:v1:donation:${donationSeed.key}]`;
    const existingDonation = await prisma.donation.findFirst({
      where: { note },
      include: {
        monetary: true,
        pledgedItems: true,
        pledgedParcels: true,
      },
    });
    const createData: CreateDonationDto = {
      ...(project && { projectId: project.id.toString() }),
      note,
      ...(donationSeed.monetary && monetaryAccount && {
        monetary: {
          amount: Number(donationSeed.monetary.amount),
          donorAccountId: monetaryAccount.id.toString(),
        },
      }),
      ...(donationSeed.items && {
        items: donationSeed.items.map((item) => {
          const seededItem = itemMap.get(item.name);
          if (!seededItem) throw new Error(`Catalog item "${item.name}" was not found. Run seedCatalog first.`);
          return { itemId: seededItem.id.toString(), quantity: Number(item.quantity) };
        }),
      }),
      ...(donationSeed.parcels && {
        parcels: donationSeed.parcels.map((parcel) => {
          const seededParcel = parcelMap.get(parcel.name);
          if (!seededParcel || seededParcel.status !== "ACTIVE") {
            throw new Error(`Active parcel template "${parcel.name}" was not found. Run seedParcels first.`);
          }
          return { parcelTemplateId: seededParcel.id.toString(), quantity: parcel.quantity };
        }),
      }),
    };

    const donation = existingDonation ?? await donationService.create(
      createData,
      donor.id.toString(),
    );
    if (donation.donorId !== donor.id || donation.projectId !== (project?.id ?? null)) {
      throw new Error(`Existing donation "${donationSeed.key}" has inconsistent donor or project.`);
    }

    if (donationSeed.receiveFinancial && donation.monetary?.status === DonationDetailStatus.PENDING) {
      const destinationAccount = donationSeed.monetary
        ? financialAccountMap.get(donationSeed.monetary.currency)
        : undefined;
      if (!destinationAccount?.isActive) {
        throw new Error(`Active financial account for donation "${donationSeed.key}" was not found.`);
      }
      await donationService.receiveFinancial(
        donation.id.toString(),
        { destinationAccountId: destinationAccount.id.toString() },
        receiveActor(financeManager.id, UserRole.FINANCE_MANAGER),
      );
    }

    if (donationSeed.receiveInventory) {
      const currentDonation = await prisma.donation.findUnique({
        where: { id: donation.id },
        include: { pledgedItems: true, pledgedParcels: true },
      });
      if (!currentDonation) throw new Error(`Donation "${donationSeed.key}" could not be retrieved.`);
      const hasPendingInventory = currentDonation.pledgedItems.some(
        (item) => item.status === DonationDetailStatus.PENDING,
      ) || currentDonation.pledgedParcels.some(
        (parcel) => parcel.status === DonationDetailStatus.PENDING,
      );
      if (hasPendingInventory) {
        if (project) {
          for (const pledgedParcel of currentDonation.pledgedParcels) {
            if (pledgedParcel.status !== DonationDetailStatus.PENDING) continue;
            const parcelName = parcelTemplates.find(
              (parcel) => parcel.id === pledgedParcel.parcelTemplateId,
            )?.name;
            if (!parcelName) throw new Error(`Parcel template ${pledgedParcel.parcelTemplateId} was not fetched.`);
            await ensureProjectParcelCapacity(
              prisma,
              project.id,
              pledgedParcel.parcelTemplateId,
              pledgedParcel.quantity,
              project.name,
              parcelName,
            );
          }
        }
        await donationService.receiveInventory(
          donation.id.toString(),
          {
            destinationInventoryId: inventory.id.toString(),
            ...(project && { projectId: project.id.toString() }),
          },
          receiveActor(inventoryManager.id, UserRole.INVENTORY_MANAGER),
        );
      }
    }
  }

  const donorAccountIds = [
    ...new Set([...seededDonors.donorAccounts.values()].map((account) => account.id)),
  ];
  await reconcileDonorAccountAggregates(prisma, financeManager.id, donorAccountIds);

  const marker = "[seed:donation:v1:donation:";
  const seededDonationStatuses = await prisma.donation.findMany({
    where: { note: { contains: marker } },
    select: { status: true },
  });
  const pendingCount = seededDonationStatuses.filter(
    (donation) => donation.status === DonationStatus.PENDING,
  ).length;
  const completedCount = seededDonationStatuses.filter(
    (donation) => donation.status === DonationStatus.COMPLETED,
  ).length;
  if (pendingCount < 2 || completedCount <= pendingCount) {
    throw new Error(
      `Donation seed status requirements were not met (${completedCount} completed, ${pendingCount} pending).`,
    );
  }

  console.log(
    `  ✅ Donations seeded (${seededDonors.donors.size} donors, ${seededDonationStatuses.length} donations; `
    + `${completedCount} received, ${pendingCount} pending).`,
  );
}
