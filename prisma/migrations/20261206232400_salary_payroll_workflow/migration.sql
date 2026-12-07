ALTER TYPE "AuditAction" ADD VALUE 'PAY_SALARY';
ALTER TYPE "AuditEntityType" ADD VALUE 'SALARY';

ALTER TABLE "salary_payments"
ALTER COLUMN "financial_account_id" DROP NOT NULL;
