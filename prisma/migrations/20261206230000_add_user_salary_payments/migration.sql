ALTER TYPE "FinancialTransactionType" ADD VALUE 'SALARY';

CREATE TYPE "SalaryStatus" AS ENUM ('PENDING', 'PAID', 'CANCELLED');

CREATE TABLE "user_salaries" (
    "id" BIGSERIAL NOT NULL,
    "user_id" BIGINT NOT NULL,
    "base_amount" DECIMAL(15,2) NOT NULL,
    "currency" VARCHAR(3) NOT NULL,
    "effective_from" DATE NOT NULL,
    "effective_to" DATE,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_by" BIGINT NOT NULL,

    CONSTRAINT "user_salaries_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "salary_payments" (
    "id" BIGSERIAL NOT NULL,
    "user_salary_id" BIGINT NOT NULL,
    "month" INTEGER NOT NULL,
    "year" INTEGER NOT NULL,
    "base_amount" DECIMAL(15,2) NOT NULL,
    "deductions" DECIMAL(15,2) NOT NULL DEFAULT 0,
    "bonuses" DECIMAL(15,2) NOT NULL DEFAULT 0,
    "net_amount" DECIMAL(15,2) NOT NULL,
    "status" "SalaryStatus" NOT NULL DEFAULT 'PENDING',
    "paid_at" TIMESTAMP(3),
    "financial_account_id" BIGINT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_by" BIGINT NOT NULL,

    CONSTRAINT "salary_payments_pkey" PRIMARY KEY ("id")
);

ALTER TABLE "financial_transactions"
ADD COLUMN "salary_payment_id" BIGINT;

CREATE UNIQUE INDEX "salary_payments_user_salary_id_month_year_key"
ON "salary_payments"("user_salary_id", "month", "year");

CREATE UNIQUE INDEX "financial_transactions_salary_payment_id_key"
ON "financial_transactions"("salary_payment_id");

ALTER TABLE "user_salaries"
ADD CONSTRAINT "user_salaries_user_id_fkey"
FOREIGN KEY ("user_id") REFERENCES "users"("id")
ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "user_salaries"
ADD CONSTRAINT "user_salaries_created_by_fkey"
FOREIGN KEY ("created_by") REFERENCES "users"("id")
ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "salary_payments"
ADD CONSTRAINT "salary_payments_user_salary_id_fkey"
FOREIGN KEY ("user_salary_id") REFERENCES "user_salaries"("id")
ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "salary_payments"
ADD CONSTRAINT "salary_payments_financial_account_id_fkey"
FOREIGN KEY ("financial_account_id") REFERENCES "financial_accounts"("id")
ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "salary_payments"
ADD CONSTRAINT "salary_payments_created_by_fkey"
FOREIGN KEY ("created_by") REFERENCES "users"("id")
ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "financial_transactions"
ADD CONSTRAINT "financial_transactions_salary_payment_id_fkey"
FOREIGN KEY ("salary_payment_id") REFERENCES "salary_payments"("id")
ON DELETE SET NULL ON UPDATE CASCADE;
