CREATE TYPE "ExpenseCategoryEnum" AS ENUM (
    'RENT',
    'UTILITIES',
    'FUEL',
    'MAINTENANCE',
    'SALARIES',
    'TRANSPORT',
    'OFFICE_SUPPLIES',
    'TRAINING',
    'OTHER'
);

ALTER TYPE "AuditAction" ADD VALUE 'EXPENSE';
ALTER TYPE "AuditEntityType" ADD VALUE 'EXPENSE';
