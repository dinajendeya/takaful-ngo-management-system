import { AuditAction, AuditEntityType, DonationDetailStatus, DonationStatus, DonorAccountStatus, FinancialTransactionType, InventoryTransactionType, ProjectParcelStatus, ProjectStatus, UserRole } from "../../../generated/prisma/enums.js";
import type { Prisma } from "../../../generated/prisma/client.js";
import type { AuthUser } from "../../../common/types/auth-user.js";
import { PrincipalType } from "../../../common/types/auth-user.js";
import { parseId } from "../../../common/utils/parseId.js";
import { prisma } from "../../../lib/prisma.js";
import { recordAudit } from "../../../common/utils/audit.js";
import * as donationRepository from "./donation.repository.js";
import * as accountRepository from "../../financial/accounts/account.repository.js";
import * as financialTransactionRepository from "../../financial/transactions/transaction.repository.js";
import * as inventoryRepository from "../../inventory/inventories/inventory.repository.js";
import * as inventoryTransactionRepository from "../../inventory/transactions/transaction.repository.js";
import * as donorRepository from "../donors/donor.repository.js";
import * as projectFundRepository from "../../project/funds/fund.repository.js";
import * as projectRepository from "../../project/projects/project.repository.js";
import type { CreateDonationDto, DonationFilters, ListDonationsQuery, ReceiveFinancialDto, ReceiveInventoryDto } from "./donation.types.js";
import { buildPaginationMeta, getPagination } from "../../../common/utils/pagination.js";

const requireRole = (requestUser: AuthUser, ...roles: UserRole[]) => {
  if (!requestUser.role || !roles.includes(requestUser.role)) {
    throw new Error("You are not authorized to perform this action");
  }
};

const financialAccountSnapshot = async (id: bigint, tx: Prisma.TransactionClient) => {
  const account = await accountRepository.findById(id, tx);
  if (!account) throw new Error("Financial account not found");
  const [balance, totalReceived, totalSpent] = await Promise.all([
    accountRepository.calculateBalance(id, tx),
    accountRepository.calculateTotalReceived(id, tx),
    accountRepository.calculateTotalSpent(id, tx),
  ]);
  return { ...account, balance, totalReceived, totalSpent };
};

const projectFundSnapshot = async (id: bigint, tx: Prisma.TransactionClient) => {
  const fund = await projectFundRepository.findById(id, tx);
  if (!fund) throw new Error("Project fund not found");
  const [allocatedBalance, totalReceived, totalSpent] = await Promise.all([
    projectFundRepository.calculateBalance(id, tx),
    projectFundRepository.calculateTotalReceived(id, tx),
    projectFundRepository.calculateTotalSpent(id, tx),
  ]);
  return { ...fund, allocatedBalance, totalReceived, totalSpent };
};

export const recalculateDonationStatus = async (tx: Prisma.TransactionClient, donationId: bigint) => {
  const [donation, monetary, items, parcels] = await Promise.all([
    tx.donation.findUnique({
      where: { id: donationId },
      select: { id: true, receivedAt: true },
    }),
    tx.donationMonetary.findUnique({
      where: { donationId },
      select: { status: true },
    }),
    tx.donationItem.findMany({
      where: { donationId },
      select: { status: true },
    }),
    tx.donationParcel.findMany({
      where: { donationId },
      select: { status: true },
    }),
  ]);
  if (!donation) throw new Error("Donation not found");

  const statuses = [
    ...(monetary ? [monetary.status] : []),
    ...items.map((item) => item.status),
    ...parcels.map((parcel) => parcel.status),
  ];
  const anyReceived = statuses.some((status) => status === DonationDetailStatus.RECEIVED);
  const anyPending = statuses.some((status) => status === DonationDetailStatus.PENDING);
  const allCancelled = statuses.length > 0
    && statuses.every((status) => status === DonationDetailStatus.CANCELLED);
  const allPending = statuses.length > 0 && statuses.every((status) => status === DonationDetailStatus.PENDING);
  const nextStatus = allCancelled
    ? DonationStatus.CANCELLED
    : allPending || statuses.length === 0
      ? DonationStatus.PENDING
      : anyPending
        ? DonationStatus.PARTIAL
        : DonationStatus.COMPLETED;

  return tx.donation.update({
    where: { id: donationId },
    data: {
      status: nextStatus,
      receivedAt: anyReceived ? donation.receivedAt ?? new Date() : null,
    },
  });
};

export const create = async (data: CreateDonationDto, donorId: string) => {
  const parsedDonorId = parseId(donorId);
  const createData = {
    donorId: parsedDonorId,
    ...(data.projectId !== undefined && { projectId: parseId(data.projectId) }),
    ...(data.note !== undefined && { note: data.note }),
    ...(data.monetary && {
      monetary: {
        amount: data.monetary.amount,
        donorAccountId: parseId(data.monetary.donorAccountId),
      },
    }),
    ...(data.items && {
      items: data.items.map((item) => ({
        itemId: parseId(item.itemId),
        quantity: item.quantity,
      })),
    }),
    ...(data.parcels && {
      parcels: data.parcels.map((parcel) => ({
        parcelTemplateId: parseId(parcel.parcelTemplateId),
        quantity: parcel.quantity,
      })),
    }),
  };

  if (createData.monetary) {
    const account = await prisma.donorAccount.findUnique({
      where: { id: createData.monetary.donorAccountId },
      select: { donorId: true, status: true },
    });
    if (!account || account.donorId !== parsedDonorId) {
      throw new Error("You can only donate from your own accounts");
    }
    if (account.status !== DonorAccountStatus.ACTIVE) {
      throw new Error("Only active donor accounts can be used for monetary donations");
    }
  }

  return prisma.$transaction(async (tx) => {
    const donation = await donationRepository.create(createData, tx);
    await recordAudit({
      userId: parsedDonorId,
      principalType: PrincipalType.DONOR,
      action: AuditAction.CREATE,
      entityType: AuditEntityType.DONATION,
      entityId: donation.id,
      newValues: donation,
    }, tx);
    return donation;
  });
};

const paginateDonations = async <T>(
  filters: DonationFilters,
  query: ListDonationsQuery,
  findMany: (filters: DonationFilters, skip: number, take: number) => Promise<T>,
) => {
  const { skip, take, page, limit } = getPagination(query.page, query.limit);
  const [data, total] = await Promise.all([
    findMany(filters, skip, take),
    donationRepository.count(filters),
  ]);
  return { data, meta: buildPaginationMeta(total, page, limit) };
};

export const listOneDonorDonations = async (donorId: string, query: ListDonationsQuery) =>
  paginateDonations({
    donorId: parseId(donorId),
    ...(query.status !== undefined && { status: query.status }),
    ...(query.search !== undefined && { search: query.search }),
  }, query, donationRepository.findMany);

export const listAllDonations = async (query: ListDonationsQuery) =>
  paginateDonations({
    ...(query.status !== undefined && { status: query.status }),
    ...(query.search !== undefined && { search: query.search }),
  }, query, donationRepository.findMany);

export const listInventoryDonations = async (query: ListDonationsQuery) =>
  paginateDonations({
    inventoryOnly: true,
    ...(query.status !== undefined && { status: query.status }),
    ...(query.search !== undefined && { search: query.search }),
  }, query, donationRepository.findManyForInventory);

export const listFinancialDonations = async (query: ListDonationsQuery) =>
  paginateDonations({
    financialOnly: true,
    ...(query.status !== undefined && { status: query.status }),
    ...(query.search !== undefined && { search: query.search }),
  }, query, donationRepository.findManyForFinancial);

export const getById = async (id: string, requestUser: AuthUser) => {
  const donation = await donationRepository.findById(parseId(id));
  if (!donation) return null;
  if (
    requestUser.principalType === PrincipalType.DONOR
    && donation.donorId.toString() === requestUser.sub
  ) {
    return donation;
  }
  if (
    requestUser.principalType !== PrincipalType.USER
    || requestUser.role !== UserRole.ADMIN
  ) {
    return null;
  }
  return donation;
};

export const receiveFinancial = async (
  donationId: string,
  data: ReceiveFinancialDto,
  requestUser: AuthUser,
) => {
  requireRole(requestUser, UserRole.ADMIN, UserRole.FINANCE_MANAGER);
  const id = parseId(donationId);
  const destinationAccountId = parseId(data.destinationAccountId);
  return prisma.$transaction(async (tx) => {
    const oldDonation = await donationRepository.findById(id, tx);
    const donation = await tx.donation.findUnique({
      where: { id },
      include: { monetary: { include: { donorAccount: true } } },
    });
    if (!donation) throw new Error("Donation not found");
    if (donation.status === DonationStatus.CANCELLED) {
      throw new Error("The donation has been cancelled");
    }
    if (!donation.monetary) throw new Error("This donation has no monetary pledge");
    if (donation.monetary.status === DonationDetailStatus.CANCELLED) {
      throw new Error("The donation has been cancelled");
    }
    if (donation.monetary.status !== DonationDetailStatus.PENDING) {
      throw new Error("The monetary pledge has already been processed");
    }
    if (donation.monetary.donorAccount.status !== DonorAccountStatus.ACTIVE) {
      throw new Error("The donor account is not active");
    }
    const oldDonorAccount = donation.monetary.donorAccount;

    await accountRepository.lockForPosting(destinationAccountId, tx);
    const destinationAccount = await accountRepository.findById(destinationAccountId, tx);
    if (!destinationAccount || !destinationAccount.isActive) {
      throw new Error("Active destination financial account not found");
    }
    if (destinationAccount.currency !== donation.monetary.donorAccount.currency) {
      throw new Error("The destination account currency must match the donor account currency");
    }
    const oldDestinationAccount = await financialAccountSnapshot(destinationAccountId, tx);

    const detailUpdate = await tx.donationMonetary.updateMany({
      where: { donationId: id, status: DonationDetailStatus.PENDING },
      data: { status: DonationDetailStatus.RECEIVED },
    });
    if (detailUpdate.count !== 1) throw new Error("The monetary pledge has already been processed");

    const existingProjectFund = donation.projectId === null
      ? null
      : await projectFundRepository.findByProjectFinancialAccount(
          donation.projectId,
          destinationAccountId,
          tx,
        );
    const oldProjectFund = existingProjectFund
      ? await projectFundSnapshot(existingProjectFund.id, tx)
      : null;
    const projectFund = donation.projectId === null
      ? null
      : await projectFundRepository.upsertForDonation(
          donation.projectId,
          destinationAccountId,
          tx,
        );

    const createdFinancialTransaction = await financialTransactionRepository.create({
        transactionType: projectFund
          ? FinancialTransactionType.PROJECT_DESIGNATED_DONATION
          : FinancialTransactionType.DONATION,
        amount: donation.monetary.amount,
        currency: donation.monetary.donorAccount.currency,
        destinationAccountId,
        ...(projectFund && { projectFundId: projectFund.id }),
        donationId: id,
        createdById: parseId(requestUser.sub),
    }, tx);
    if (projectFund) await projectFundRepository.touch(projectFund.id, tx);
    const updatedDestinationAccount = await financialAccountSnapshot(destinationAccountId, tx);
    const updatedProjectFund = projectFund ? await projectFundSnapshot(projectFund.id, tx) : null;

    const now = new Date();
    const updatedDonorAccount = await donorRepository.recordDonation(
      donation.monetary.donorAccountId,
      donation.monetary.amount,
      now,
      donation.monetary.donorAccount.firstDonationAt === null,
      tx,
    );

    await recalculateDonationStatus(tx, id);
    const updatedDonation = await donationRepository.findById(id, tx);
    if (!oldDonation || !updatedDonation) throw new Error("Donation not found");
    await recordAudit({
      userId: parseId(requestUser.sub),
      principalType: requestUser.principalType,
      action: AuditAction.RECEIVE,
      entityType: AuditEntityType.DONATION,
      entityId: id,
      oldValues: {
        donation: oldDonation,
        donorAccount: oldDonorAccount,
        destinationAccount: oldDestinationAccount,
        projectFund: oldProjectFund,
        financialTransaction: null,
      },
      newValues: {
        donation: updatedDonation,
        donorAccount: updatedDonorAccount,
        destinationAccount: updatedDestinationAccount,
        projectFund: updatedProjectFund,
        financialTransaction: createdFinancialTransaction,
      },
    }, tx);
    return updatedDonation;
  });
};

export const receiveInventory = async (
  donationId: string,
  data: ReceiveInventoryDto,
  requestUser: AuthUser,
) => {
  requireRole(requestUser, UserRole.ADMIN, UserRole.INVENTORY_MANAGER);
  const id = parseId(donationId);
  const destinationInventoryId = parseId(data.destinationInventoryId);
  return prisma.$transaction(async (tx) => {
    const oldDonation = await donationRepository.findById(id, tx);
    const donation = await tx.donation.findUnique({
      where: { id },
      include: { pledgedItems: true, pledgedParcels: true },
    });
    if (!donation) throw new Error("Donation not found");
    if (donation.status === DonationStatus.CANCELLED) {
      throw new Error("The donation has been cancelled");
    }
    const inventoryPledges = [...donation.pledgedItems, ...donation.pledgedParcels];
    if (
      inventoryPledges.length > 0
      && inventoryPledges.every((pledge) => pledge.status === DonationDetailStatus.CANCELLED)
    ) {
      throw new Error("The donation has been cancelled");
    }
    if (donation.pledgedItems.length === 0 && donation.pledgedParcels.length === 0) {
      throw new Error("This donation has no inventory pledges");
    }
    if (
      donation.pledgedItems.some((item) => item.status !== DonationDetailStatus.PENDING)
      || donation.pledgedParcels.some((parcel) => parcel.status !== DonationDetailStatus.PENDING)
    ) {
      throw new Error("All inventory pledges must be pending before they can be received");
    }

    const inventory = await tx.inventory.findUnique({
      where: { id: destinationInventoryId },
      select: { id: true, isActive: true },
    });
    if (!inventory || !inventory.isActive) throw new Error("Active destination inventory not found");
    const oldInventory = await inventoryRepository.findById(destinationInventoryId, tx);
    if (!oldInventory) throw new Error("Destination inventory not found");

    if (data.projectId && donation.projectId && parseId(data.projectId) !== donation.projectId) {
      throw new Error("The selected project does not match the donation project");
    }
    const projectId = data.projectId
      ? parseId(data.projectId)
      : donation.projectId ?? undefined;
    const orderedPledgedParcels = [...donation.pledgedParcels].sort((a, b) =>
      a.parcelTemplateId < b.parcelTemplateId ? -1 : a.parcelTemplateId > b.parcelTemplateId ? 1 : 0,
    );
    const oldProjectParcels = [];
    if (projectId !== undefined) {
      const project = await tx.project.findUnique({
        where: { id: projectId },
        select: { id: true, status: true },
      });
      if (!project) throw new Error("Project not found");
      if (project.status === ProjectStatus.CANCELLED || project.status === ProjectStatus.COMPLETED) {
        throw new Error("Inventory cannot be allocated to a completed or cancelled project");
      }

      for (const parcel of orderedPledgedParcels) {
        await projectRepository.lockParcel(projectId, parcel.parcelTemplateId, tx);
        const projectParcel = await projectRepository.findParcel(projectId, parcel.parcelTemplateId, tx);
        if (!projectParcel) throw new Error("A pledged parcel is not configured for the selected project");
        if (
          projectParcel.status === ProjectParcelStatus.CANCELLED
          || projectParcel.status === ProjectParcelStatus.COMPLETED
        ) {
          throw new Error("A pledged parcel cannot receive inventory for the selected project");
        }
        oldProjectParcels.push(projectParcel);
      }
    }
    for (const parcel of orderedPledgedParcels) {
      await tx.$queryRaw`
        SELECT "inventory_id"
        FROM "inventory_parcels"
        WHERE "inventory_id" = ${destinationInventoryId}
          AND "parcel_template_id" = ${parcel.parcelTemplateId}
        FOR UPDATE
      `;
    }

    const itemUpdate = donation.pledgedItems.length
      ? await tx.donationItem.updateMany({
          where: { donationId: id, status: DonationDetailStatus.PENDING },
          data: { status: DonationDetailStatus.RECEIVED },
        })
      : { count: 0 };
    const parcelUpdate = donation.pledgedParcels.length
      ? await tx.donationParcel.updateMany({
          where: { donationId: id, status: DonationDetailStatus.PENDING },
          data: { status: DonationDetailStatus.RECEIVED },
        })
      : { count: 0 };
    if (
      itemUpdate.count !== donation.pledgedItems.length
      || parcelUpdate.count !== donation.pledgedParcels.length
    ) {
      throw new Error("Inventory pledges have already been processed");
    }

    const createdInventoryTransaction = await tx.inventoryTransaction.create({
      data: {
        transactionType: InventoryTransactionType.DONATION,
        donationId: id,
        destinationInventoryId,
        ...(projectId !== undefined && { projectId }),
        createdById: parseId(requestUser.sub),
        items: {
          create: donation.pledgedItems.map((item) => ({
            itemId: item.itemId,
            quantity: item.quantity,
          })),
        },
        parcels: {
          create: donation.pledgedParcels.map((parcel) => ({
            parcelTemplateId: parcel.parcelTemplateId,
            quantity: parcel.quantity,
          })),
        },
      },
    });

    for (const item of donation.pledgedItems) {
      await tx.inventoryItem.upsert({
        where: {
          inventoryId_itemId: {
            inventoryId: destinationInventoryId,
            itemId: item.itemId,
          },
        },
        create: {
          inventoryId: destinationInventoryId,
          itemId: item.itemId,
          quantity: item.quantity,
        },
        update: { quantity: { increment: item.quantity } },
      });
    }

    for (const parcel of donation.pledgedParcels) {
      await tx.inventoryParcel.upsert({
        where: {
          inventoryId_parcelTemplateId: {
            inventoryId: destinationInventoryId,
            parcelTemplateId: parcel.parcelTemplateId,
          },
        },
        create: {
          inventoryId: destinationInventoryId,
          parcelTemplateId: parcel.parcelTemplateId,
          quantity: parcel.quantity,
        },
        update: { quantity: { increment: parcel.quantity } },
      });
      if (projectId !== undefined) {
        const projectParcel = oldProjectParcels.find(
          (existing) => existing.parcelTemplateId === parcel.parcelTemplateId,
        );
        if (!projectParcel) throw new Error("Project parcel was not validated for inventory receipt");
        await tx.projectParcelAllocation.upsert({
          where: {
            projectParcelId_inventoryId: {
              projectParcelId: projectParcel.id,
              inventoryId: destinationInventoryId,
            },
          },
          update: { availableQuantity: { increment: parcel.quantity } },
          create: {
            projectParcelId: projectParcel.id,
            inventoryId: destinationInventoryId,
            availableQuantity: parcel.quantity,
          },
        });
        await tx.projectParcel.update({
          where: { id: projectParcel.id },
          data: { status: ProjectParcelStatus.ACTIVE },
        });
      }
    }

    if (projectId !== undefined) {
      await tx.project.update({
        where: { id: projectId },
        data: { status: ProjectStatus.ACTIVE },
      });
    }

    await recalculateDonationStatus(tx, id);
    const updatedDonation = await donationRepository.findByIdForInventory(id, tx);
    if (!oldDonation || !updatedDonation) throw new Error("Donation not found");
    const updatedInventory = await inventoryRepository.findById(destinationInventoryId, tx);
    if (!updatedInventory) throw new Error("Destination inventory not found after receipt");
    const updatedProjectParcels = await Promise.all(
      oldProjectParcels.map(async (projectParcel) => {
        const updatedProjectParcel = await projectRepository.findParcel(
          projectParcel.projectId,
          projectParcel.parcelTemplateId,
          tx,
        );
        if (!updatedProjectParcel) throw new Error("Project parcel not found after receipt");
        return updatedProjectParcel;
      }),
    );
    const inventoryTransaction = await inventoryTransactionRepository.findById(
      createdInventoryTransaction.id,
      tx,
    );
    if (!inventoryTransaction) throw new Error("Inventory transaction not found after receipt");
    await recordAudit({
      userId: parseId(requestUser.sub),
      principalType: requestUser.principalType,
      action: AuditAction.RECEIVE,
      entityType: AuditEntityType.DONATION,
      entityId: id,
      oldValues: {
        donation: oldDonation,
        inventory: oldInventory,
        projectParcels: oldProjectParcels,
        inventoryTransaction: null,
      },
      newValues: {
        donation: updatedDonation,
        inventory: updatedInventory,
        projectParcels: updatedProjectParcels,
        inventoryTransaction,
      },
    }, tx);
    return updatedDonation;
  });
};

export const cancel = async (donationId: string, requestUser: AuthUser) => {
  if (requestUser.principalType !== PrincipalType.DONOR) {
    throw new Error("Only the donor can cancel this donation");
  }
  const id = parseId(donationId);
  const donorId = parseId(requestUser.sub);
  return prisma.$transaction(async (tx) => {
    const oldDonation = await donationRepository.findById(id, tx);
    if (!oldDonation) throw new Error("Donation not found");
    const donation = oldDonation;
    if (donation.donorId !== donorId) throw new Error("You can only cancel your own donations");
    if (donation.status !== DonationStatus.PENDING) {
      throw new Error("Only pending donations can be cancelled");
    }

    const [monetaryCancellation, itemCancellation, parcelCancellation] = await Promise.all([
      tx.donationMonetary.updateMany({
        where: { donationId: id, status: DonationDetailStatus.PENDING },
        data: { status: DonationDetailStatus.CANCELLED },
      }),
      tx.donationItem.updateMany({
        where: { donationId: id, status: DonationDetailStatus.PENDING },
        data: { status: DonationDetailStatus.CANCELLED },
      }),
      tx.donationParcel.updateMany({
        where: { donationId: id, status: DonationDetailStatus.PENDING },
        data: { status: DonationDetailStatus.CANCELLED },
      }),
    ]);
    if (
      monetaryCancellation.count !== Number(donation.monetary?.status === DonationDetailStatus.PENDING)
      || itemCancellation.count !== donation.pledgedItems.filter(
        (item) => item.status === DonationDetailStatus.PENDING,
      ).length
      || parcelCancellation.count !== donation.pledgedParcels.filter(
        (parcel) => parcel.status === DonationDetailStatus.PENDING,
      ).length
    ) {
      throw new Error("Only pending donations can be cancelled");
    }
    await recalculateDonationStatus(tx, id);
    const updatedDonation = await donationRepository.findById(id, tx);
    if (!updatedDonation) throw new Error("Donation not found");
    await recordAudit({
      userId: donorId,
      principalType: requestUser.principalType,
      action: AuditAction.CANCEL,
      entityType: AuditEntityType.DONATION,
      entityId: id,
      oldValues: oldDonation,
      newValues: updatedDonation,
    }, tx);
    return updatedDonation;
  });
};
