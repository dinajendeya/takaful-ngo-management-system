import { AuditAction, AuditEntityType, DonationDetailStatus, DonationStatus, DonorAccountStatus, FinancialTransactionType, InventoryTransactionType, ProjectParcelStatus, ProjectStatus } from "../../../generated/prisma/enums.js";
import type { Prisma } from "../../../generated/prisma/client.js";
import type { AuthUser } from "../../../common/types/auth-user.js";
import { PrincipalType } from "../../../common/types/auth-user.js";
import { parseId } from "../../../common/utils/parseId.js";
import { AppError } from "../../../common/utils/AppError.js";
import { prisma } from "../../../lib/prisma.js";
import { recordAudit } from "../../../common/utils/audit.js";
import * as donationRepository from "./donation.repository.js";
import * as accountRepository from "../../financial/accounts/account.repository.js";
import * as financialTransactionRepository from "../../financial/transactions/transaction.repository.js";
import * as inventoryRepository from "../../inventory/inventories/inventory.repository.js";
import * as inventoryTransactionRepository from "../../inventory/transactions/transaction.repository.js";
import * as donorAccountRepository from "../donor-accounts/donor-account.repository.js";
import * as projectFundRepository from "../../project/project-funds/fund.repository.js";
import * as parcelAidRepository from "../../project/parcel-aids/parcel-aid.repository.js";
import type { CreateDonationDto, DonationFilters, ListDonationsQuery, ReceiveFinancialDto, ReceiveInventoryDto } from "./donation.types.js";
import { buildPaginationMeta, getPagination } from "../../../common/utils/pagination.js";

const financialAccountSnapshot = async (id: bigint, tx: Prisma.TransactionClient) => {
  const account = await accountRepository.findById(id, tx);
  if (!account) throw new AppError("Financial account not found", 404);
  const [balance, totalReceived, totalSpent] = await Promise.all([
    accountRepository.calculateBalance(id, tx),
    accountRepository.calculateTotalReceived(id, tx),
    accountRepository.calculateTotalSpent(id, tx),
  ]);
  return { ...account, balance, totalReceived, totalSpent };
};

const projectFundSnapshot = async (id: bigint, tx: Prisma.TransactionClient) => {
  const fund = await projectFundRepository.findById(id, tx);
  if (!fund) throw new AppError("Project fund not found", 404);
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
  if (!donation) throw new AppError("Donation not found", 404);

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
    if (!account) throw new AppError("Donor account not found", 404);
    if (account.donorId !== parsedDonorId) throw new AppError("Forbidden", 403);
    if (account.status !== DonorAccountStatus.ACTIVE) {
      throw new AppError("Only active donor accounts can be used for monetary donations", 400);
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
      ...(donation.projectId !== null && { projectId: donation.projectId }),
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
  if (!donation) throw new AppError("Donation not found", 404);
  if (requestUser.principalType === PrincipalType.DONOR) {
    if (donation.donorId.toString() !== requestUser.sub) {
      throw new AppError("Forbidden", 403);
    }
  }
  return donation;
};

export const receiveFinancial = async (
  donationId: string,
  data: ReceiveFinancialDto,
  requestUser: AuthUser,
) => {
  const id = parseId(donationId);
  const destinationAccountId = parseId(data.destinationAccountId);
  return prisma.$transaction(async (tx) => {
    const oldDonation = await donationRepository.findById(id, tx);
    const donation = await tx.donation.findUnique({
      where: { id },
      include: { monetary: { include: { donorAccount: true } } },
    });
    if (!donation) throw new AppError("Donation not found", 404);
    if (donation.status === DonationStatus.CANCELLED) {
      throw new AppError("The donation has been cancelled", 400);
    }
    if (!donation.monetary) throw new AppError("This donation has no monetary pledge", 400);
    if (donation.monetary.status === DonationDetailStatus.CANCELLED) {
      throw new AppError("The donation has been cancelled", 400);
    }
    if (donation.monetary.status !== DonationDetailStatus.PENDING) {
      throw new AppError("The monetary pledge has already been processed", 400);
    }
    if (donation.monetary.donorAccount.status !== DonorAccountStatus.ACTIVE) {
      throw new AppError("The donor account is not active", 400);
    }
    const oldDonorAccount = donation.monetary.donorAccount;

    await accountRepository.lockForPosting(destinationAccountId, tx);
    const destinationAccount = await accountRepository.findById(destinationAccountId, tx);
    if (!destinationAccount) throw new AppError("Financial account not found", 404);
    if (!destinationAccount.isActive) throw new AppError("Destination financial account is inactive", 400);
    if (destinationAccount.currency !== donation.monetary.donorAccount.currency) {
      throw new AppError("The destination account currency must match the donor account currency", 400);
    }
    const oldDestinationAccount = await financialAccountSnapshot(destinationAccountId, tx);

    const detailUpdate = await tx.donationMonetary.updateMany({
      where: { donationId: id, status: DonationDetailStatus.PENDING },
      data: { status: DonationDetailStatus.RECEIVED },
    });
    if (detailUpdate.count !== 1) throw new AppError("The monetary pledge has already been processed", 400);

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
    const updatedDonorAccount = await donorAccountRepository.recordDonation(
      donation.monetary.donorAccountId,
      donation.monetary.amount,
      now,
      donation.monetary.donorAccount.firstDonationAt === null,
      tx,
    );

    await recalculateDonationStatus(tx, id);
    const updatedDonation = await donationRepository.findById(id, tx);
    if (!oldDonation || !updatedDonation) throw new AppError("Donation state could not be retrieved after receipt", 500);
    await recordAudit({
      userId: parseId(requestUser.sub),
      principalType: requestUser.principalType,
      action: AuditAction.RECEIVE,
      entityType: AuditEntityType.MONETARY_DONATION,
      entityId: id,
      ...(donation.projectId !== null && { projectId: donation.projectId }),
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
  const id = parseId(donationId);
  const destinationInventoryId = parseId(data.destinationInventoryId);
  return prisma.$transaction(async (tx) => {
    const oldDonation = await donationRepository.findById(id, tx);
    const donation = await tx.donation.findUnique({
      where: { id },
      include: { pledgedItems: true, pledgedParcels: true },
    });
    if (!donation) throw new AppError("Donation not found", 404);
    if (donation.status === DonationStatus.CANCELLED) {
      throw new AppError("The donation has been cancelled", 400);
    }
    const inventoryPledges = [...donation.pledgedItems, ...donation.pledgedParcels];
    if (
      inventoryPledges.length > 0
      && inventoryPledges.every((pledge) => pledge.status === DonationDetailStatus.CANCELLED)
    ) {
      throw new AppError("The donation has been cancelled", 400);
    }
    if (donation.pledgedItems.length === 0 && donation.pledgedParcels.length === 0) {
      throw new AppError("This donation has no inventory pledges", 400);
    }
    if (
      donation.pledgedItems.some((item) => item.status !== DonationDetailStatus.PENDING)
      || donation.pledgedParcels.some((parcel) => parcel.status !== DonationDetailStatus.PENDING)
    ) {
      throw new AppError("All inventory pledges must be pending before they can be received", 400);
    }

    const inventory = await tx.inventory.findUnique({
      where: { id: destinationInventoryId },
      select: { id: true, isActive: true },
    });
    if (!inventory) throw new AppError("Destination inventory not found", 404);
    if (!inventory.isActive) throw new AppError("Destination inventory is inactive", 400);
    const oldInventory = await inventoryRepository.findById(destinationInventoryId, tx);
    if (!oldInventory) throw new AppError("Destination inventory not found", 404);

    if (data.projectId && donation.projectId && parseId(data.projectId) !== donation.projectId) {
      throw new AppError("The selected project does not match the donation project", 400);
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
      if (!project) throw new AppError("Project not found", 404);
      if (project.status === ProjectStatus.CANCELLED || project.status === ProjectStatus.COMPLETED) {
        throw new AppError("Inventory cannot be allocated to a completed or cancelled project", 400);
      }

      for (const parcel of orderedPledgedParcels) {
        await parcelAidRepository.lockParcel(projectId, parcel.parcelTemplateId, tx);
        const projectParcel = await parcelAidRepository.findParcel(projectId, parcel.parcelTemplateId, tx);
        if (!projectParcel) throw new AppError("A pledged parcel is not configured for the selected project", 400);
        if (
          projectParcel.status === ProjectParcelStatus.CANCELLED
          || projectParcel.status === ProjectParcelStatus.COMPLETED
        ) {
          throw new AppError("A pledged parcel cannot receive inventory for the selected project", 400);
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
      throw new AppError("Inventory pledges have already been processed", 400);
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
        if (!projectParcel) throw new AppError("Project parcel was not validated for inventory receipt", 500);
        await parcelAidRepository.receiveDonationAllocation(
          projectParcel.id,
          destinationInventoryId,
          parcel.quantity,
          tx,
        );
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
    if (!oldDonation || !updatedDonation) throw new AppError("Donation state could not be retrieved after receipt", 500);
    const updatedInventory = await inventoryRepository.findById(destinationInventoryId, tx);
    if (!updatedInventory) throw new AppError("Destination inventory could not be retrieved after receipt", 500);
    const updatedProjectParcels = await Promise.all(
      oldProjectParcels.map(async (projectParcel) => {
        const updatedProjectParcel = await parcelAidRepository.findParcel(
          projectParcel.projectId,
          projectParcel.parcelTemplateId,
          tx,
        );
        if (!updatedProjectParcel) throw new AppError("Project parcel could not be retrieved after receipt", 500);
        return updatedProjectParcel;
      }),
    );
    const inventoryTransaction = await inventoryTransactionRepository.findById(
      createdInventoryTransaction.id,
      tx,
    );
    if (!inventoryTransaction) throw new AppError("Inventory transaction could not be retrieved after receipt", 500);
    const inventoryDonationEntityTypes = [
      ...(donation.pledgedItems.length > 0 ? [AuditEntityType.ITEM_DONATION] : []),
      ...(donation.pledgedParcels.length > 0 ? [AuditEntityType.PARCEL_DONATION] : []),
    ];
    for (const entityType of inventoryDonationEntityTypes) {
      await recordAudit({
        userId: parseId(requestUser.sub),
        principalType: requestUser.principalType,
        action: AuditAction.RECEIVE,
        entityType,
        entityId: id,
        branchId: updatedInventory.branchId,
        ...(projectId !== undefined && { projectId }),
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
    }
    return updatedDonation;
  });
};

export const cancel = async (donationId: string, requestUser: AuthUser) => {
  const id = parseId(donationId);
  const donorId = parseId(requestUser.sub);
  return prisma.$transaction(async (tx) => {
    const oldDonation = await donationRepository.findById(id, tx);
    if (!oldDonation) throw new AppError("Donation not found", 404);
    const donation = oldDonation;
    if (donation.donorId !== donorId) throw new AppError("Forbidden", 403);
    if (donation.status !== DonationStatus.PENDING) {
      throw new AppError("Only pending donations can be cancelled", 400);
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
      throw new AppError("Only pending donations can be cancelled", 400);
    }
    await recalculateDonationStatus(tx, id);
    const updatedDonation = await donationRepository.findById(id, tx);
    if (!updatedDonation) throw new AppError("Donation state could not be retrieved after cancellation", 500);
    await recordAudit({
      userId: donorId,
      principalType: requestUser.principalType,
      action: AuditAction.CANCEL,
      entityType: AuditEntityType.DONATION,
      entityId: id,
      ...(updatedDonation.projectId !== null && { projectId: updatedDonation.projectId }),
      oldValues: oldDonation,
      newValues: updatedDonation,
    }, tx);
    return updatedDonation;
  });
};
