import { randomUUID } from "node:crypto";
import type { Prisma } from "../../src/generated/prisma/client.js";
import {
  FamilyRequestStatus,
  FamilyStatus,
  GazaGovernorate,
  Gender,
  HousingType,
  Relationship,
} from "../../src/generated/prisma/enums.js";
import { prisma } from "../../src/lib/prisma.js";

let sequence = 0;

const nextSequence = () => {
  sequence = (sequence + 1) % 1000;
  return sequence.toString().padStart(3, "0");
};

const randomDigitsFromUuid = (digits: number) =>
  (Number.parseInt(randomUUID().replace(/-/g, "").slice(0, 8), 16) % 10 ** digits)
    .toString()
    .padStart(digits, "0");

const generateUniquePhone = () => `05${randomDigitsFromUuid(5)}${nextSequence()}`;

const generateUniqueNationalId = () =>
  `${((Number.parseInt(randomUUID().replace(/-/g, "").slice(0, 8), 16) % 900_000) + 100_000)}${nextSequence()}`;

export type CreateTestFamilyOverrides = Partial<
  Omit<
    Prisma.FamilyUncheckedCreateInput,
    "branchId" | "createdById" | "originalAddressId" | "currentAddressId"
  >
> & {
  originalAddress?: Partial<Prisma.AddressUncheckedCreateInput>;
  currentAddress?: Partial<Prisma.AddressUncheckedCreateInput>;
  head?: Partial<Omit<Prisma.FamilyMemberUncheckedCreateInput, "familyId" | "createdById">>;
  assessment?: Partial<Omit<Prisma.FamilyAssessmentUncheckedCreateInput, "familyId">>;
};

export type CreateTestFamilyMemberOverrides = Partial<
  Omit<Prisma.FamilyMemberUncheckedCreateInput, "familyId" | "createdById">
>;

export type CreateTestFamilyRequestOverrides = Partial<
  Omit<Prisma.FamilyRequestUncheckedCreateInput, "familyId">
>;

export const createTestFamily = (
  createdById: bigint,
  branchId: bigint,
  overrides: CreateTestFamilyOverrides = {},
) => {
  const {
    originalAddress: originalAddressOverrides,
    currentAddress: currentAddressOverrides,
    head: headOverrides,
    assessment: assessmentOverrides,
    ...familyOverrides
  } = overrides;

  return prisma.$transaction(async (tx) => {
    const originalAddress = await tx.address.create({
      data: {
        governorate: originalAddressOverrides?.governorate ?? GazaGovernorate.GAZA,
        city: originalAddressOverrides?.city ?? "Gaza City",
        neighborhood: originalAddressOverrides?.neighborhood ?? "Al-Rimal",
        ...(originalAddressOverrides?.street !== undefined && {
          street: originalAddressOverrides.street,
        }),
        ...(originalAddressOverrides?.nearbyLandmark !== undefined && {
          nearbyLandmark: originalAddressOverrides.nearbyLandmark,
        }),
        ...(originalAddressOverrides?.additionalDetails !== undefined && {
          additionalDetails: originalAddressOverrides.additionalDetails,
        }),
      },
    });

    const currentAddress = await tx.address.create({
      data: {
        governorate: currentAddressOverrides?.governorate ?? GazaGovernorate.GAZA,
        city: currentAddressOverrides?.city ?? "Gaza City",
        neighborhood: currentAddressOverrides?.neighborhood ?? "Al-Rimal",
        ...(currentAddressOverrides?.street !== undefined && {
          street: currentAddressOverrides.street,
        }),
        ...(currentAddressOverrides?.nearbyLandmark !== undefined && {
          nearbyLandmark: currentAddressOverrides.nearbyLandmark,
        }),
        ...(currentAddressOverrides?.additionalDetails !== undefined && {
          additionalDetails: currentAddressOverrides.additionalDetails,
        }),
      },
    });

    const family = await tx.family.create({
      data: {
        publicId:
          familyOverrides.publicId ?? `FAM-${randomUUID().replace(/-/g, "").slice(0, 12)}`,
        branchId,
        createdById,
        originalAddressId: originalAddress.id,
        currentAddressId: currentAddress.id,
        passwordHash: familyOverrides.passwordHash ?? "test-password-hash",
        primaryPhone: familyOverrides.primaryPhone ?? generateUniquePhone(),
        status: familyOverrides.status ?? FamilyStatus.PENDING,
        ...(familyOverrides.emergencyPhone !== undefined && {
          emergencyPhone: familyOverrides.emergencyPhone,
        }),
        ...(familyOverrides.mustChangePassword !== undefined && {
          mustChangePassword: familyOverrides.mustChangePassword,
        }),
        ...(familyOverrides.refreshToken !== undefined && {
          refreshToken: familyOverrides.refreshToken,
        }),
        ...(familyOverrides.verifiedById !== undefined && {
          verifiedById: familyOverrides.verifiedById,
        }),
        ...(familyOverrides.verifiedAt !== undefined && {
          verifiedAt: familyOverrides.verifiedAt,
        }),
        ...(familyOverrides.deletedAt !== undefined && {
          deletedAt: familyOverrides.deletedAt,
        }),
      },
    });

    await tx.familyMember.create({
      data: {
        familyId: family.id,
        createdById,
        nationalId: headOverrides?.nationalId ?? generateUniqueNationalId(),
        fullName: headOverrides?.fullName ?? `Head ${randomUUID().slice(0, 8)}`,
        gender: headOverrides?.gender ?? Gender.MALE,
        birthDate: headOverrides?.birthDate ?? new Date("1985-01-01T00:00:00.000Z"),
        relationship: headOverrides?.relationship ?? Relationship.HEAD,
        ...(headOverrides?.phone !== undefined && { phone: headOverrides.phone }),
        ...(headOverrides?.educationLevel !== undefined && {
          educationLevel: headOverrides.educationLevel,
        }),
        ...(headOverrides?.educationMajor !== undefined && {
          educationMajor: headOverrides.educationMajor,
        }),
        ...(headOverrides?.educationFees !== undefined && {
          educationFees: headOverrides.educationFees,
        }),
        ...(headOverrides?.employmentStatus !== undefined && {
          employmentStatus: headOverrides.employmentStatus,
        }),
        ...(headOverrides?.monthlyIncome !== undefined && {
          monthlyIncome: headOverrides.monthlyIncome,
        }),
        ...(headOverrides?.hasDisability !== undefined && {
          hasDisability: headOverrides.hasDisability,
        }),
        ...(headOverrides?.disabilityType !== undefined && {
          disabilityType: headOverrides.disabilityType,
        }),
        ...(headOverrides?.hasChronicDisease !== undefined && {
          hasChronicDisease: headOverrides.hasChronicDisease,
        }),
        ...(headOverrides?.diseaseName !== undefined && {
          diseaseName: headOverrides.diseaseName,
        }),
        ...(headOverrides?.maritalStatus !== undefined && {
          maritalStatus: headOverrides.maritalStatus,
        }),
        ...(headOverrides?.isOrphan !== undefined && { isOrphan: headOverrides.isOrphan }),
        ...(headOverrides?.isBasedInGaza !== undefined && {
          isBasedInGaza: headOverrides.isBasedInGaza,
        }),
      },
    });

    await tx.familyAssessment.create({
      data: {
        familyId: family.id,
        assessedById: assessmentOverrides?.assessedById ?? createdById,
        monthlyFamilyIncome: assessmentOverrides?.monthlyFamilyIncome ?? 0,
        rentCost: assessmentOverrides?.rentCost ?? null,
        housingType: assessmentOverrides?.housingType ?? HousingType.RENT,
        isDisplaced: assessmentOverrides?.isDisplaced ?? false,
        isRegisteredInCamp: assessmentOverrides?.isRegisteredInCamp ?? false,
        hasElectricity: assessmentOverrides?.hasElectricity ?? true,
        hasInternet: assessmentOverrides?.hasInternet ?? true,
        ...(assessmentOverrides?.notes !== undefined && { notes: assessmentOverrides.notes }),
      },
    });

    return tx.family.findUniqueOrThrow({
      where: { id: family.id },
      include: {
        branch: true,
        originalAddress: true,
        currentAddress: true,
        members: true,
        assessment: true,
      },
    });
  });
};

export const createTestFamilyMember = (
  familyId: bigint,
  createdById: bigint,
  overrides: CreateTestFamilyMemberOverrides = {},
) =>
  prisma.familyMember.create({
    data: {
      familyId,
      createdById,
      nationalId: overrides.nationalId ?? generateUniqueNationalId(),
      fullName: overrides.fullName ?? `Member ${randomUUID().slice(0, 8)}`,
      gender: overrides.gender ?? Gender.MALE,
      birthDate: overrides.birthDate ?? new Date("2000-01-01T00:00:00.000Z"),
      relationship: overrides.relationship ?? Relationship.SON,
      ...(overrides.phone !== undefined && { phone: overrides.phone }),
      ...(overrides.educationLevel !== undefined && {
        educationLevel: overrides.educationLevel,
      }),
      ...(overrides.educationMajor !== undefined && {
        educationMajor: overrides.educationMajor,
      }),
      ...(overrides.educationFees !== undefined && {
        educationFees: overrides.educationFees,
      }),
      ...(overrides.employmentStatus !== undefined && {
        employmentStatus: overrides.employmentStatus,
      }),
      ...(overrides.monthlyIncome !== undefined && {
        monthlyIncome: overrides.monthlyIncome,
      }),
      ...(overrides.hasDisability !== undefined && {
        hasDisability: overrides.hasDisability,
      }),
      ...(overrides.disabilityType !== undefined && {
        disabilityType: overrides.disabilityType,
      }),
      ...(overrides.hasChronicDisease !== undefined && {
        hasChronicDisease: overrides.hasChronicDisease,
      }),
      ...(overrides.diseaseName !== undefined && { diseaseName: overrides.diseaseName }),
      ...(overrides.maritalStatus !== undefined && {
        maritalStatus: overrides.maritalStatus,
      }),
      ...(overrides.isOrphan !== undefined && { isOrphan: overrides.isOrphan }),
      ...(overrides.isBasedInGaza !== undefined && {
        isBasedInGaza: overrides.isBasedInGaza,
      }),
    },
  });

export const createTestFamilyRequest = (
  familyId: bigint,
  overrides: CreateTestFamilyRequestOverrides = {},
) =>
  prisma.familyRequest.create({
    data: {
      familyId,
      title: overrides.title ?? `Update Request ${randomUUID().slice(0, 8)}`,
      beforeData: overrides.beforeData ?? {},
      afterData: overrides.afterData ?? {
        changes: {
          membersToCreate: [],
          membersToUpdate: [],
          membersToDelete: [],
        },
      },
      status: overrides.status ?? FamilyRequestStatus.PENDING,
      ...(overrides.justification !== undefined && {
        justification: overrides.justification,
      }),
      ...(overrides.reviewedById !== undefined && {
        reviewedById: overrides.reviewedById,
      }),
      ...(overrides.reviewedAt !== undefined && { reviewedAt: overrides.reviewedAt }),
      ...(overrides.rejectionReason !== undefined && {
        rejectionReason: overrides.rejectionReason,
      }),
      ...(overrides.cancellationReason !== undefined && {
        cancellationReason: overrides.cancellationReason,
      }),
    },
  });
