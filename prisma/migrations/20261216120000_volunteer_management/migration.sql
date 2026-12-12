ALTER TYPE "PrincipalType" ADD VALUE IF NOT EXISTS 'VOLUNTEER';
ALTER TYPE "AuditAction" ADD VALUE IF NOT EXISTS 'ASSIGN';
ALTER TYPE "AuditEntityType" ADD VALUE IF NOT EXISTS 'VOLUNTEER';
ALTER TYPE "AuditEntityType" ADD VALUE IF NOT EXISTS 'VOLUNTEER_ASSIGNMENT';

ALTER TABLE "audit_logs"
  DROP COLUMN IF EXISTS "ip_address",
  DROP COLUMN IF EXISTS "user_agent";

CREATE TYPE "VolunteerStatus" AS ENUM ('PENDING', 'APPROVED', 'REJECTED', 'CANCELLED');

CREATE TABLE "volunteers" (
  "id" BIGSERIAL NOT NULL,
  "full_name" VARCHAR(150) NOT NULL,
  "email" VARCHAR(255) NOT NULL,
  "phone" VARCHAR(30) NOT NULL,
  "skills" TEXT,
  "status" "VolunteerStatus" NOT NULL DEFAULT 'PENDING',
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "reviewed_by" BIGINT,
  "reviewed_at" TIMESTAMP(3),
  "rejection_reason" TEXT,

  CONSTRAINT "volunteers_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "volunteer_assignments" (
  "id" BIGSERIAL NOT NULL,
  "volunteer_id" BIGINT NOT NULL,
  "project_id" BIGINT NOT NULL,
  "assigned_by_id" BIGINT NOT NULL,
  "assigned_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "notes" TEXT,

  CONSTRAINT "volunteer_assignments_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "volunteers_email_key" ON "volunteers"("email");
CREATE INDEX "volunteers_status_created_at_idx" ON "volunteers"("status", "created_at");
CREATE INDEX "volunteers_reviewed_by_idx" ON "volunteers"("reviewed_by");
CREATE UNIQUE INDEX "volunteer_assignments_volunteer_id_project_id_key"
  ON "volunteer_assignments"("volunteer_id", "project_id");
CREATE INDEX "volunteer_assignments_project_id_idx" ON "volunteer_assignments"("project_id");
CREATE INDEX "volunteer_assignments_assigned_by_id_idx"
  ON "volunteer_assignments"("assigned_by_id");

ALTER TABLE "volunteers"
  ADD CONSTRAINT "volunteers_reviewed_by_fkey"
  FOREIGN KEY ("reviewed_by") REFERENCES "users"("id")
  ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "volunteer_assignments"
  ADD CONSTRAINT "volunteer_assignments_volunteer_id_fkey"
  FOREIGN KEY ("volunteer_id") REFERENCES "volunteers"("id")
  ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "volunteer_assignments"
  ADD CONSTRAINT "volunteer_assignments_project_id_fkey"
  FOREIGN KEY ("project_id") REFERENCES "projects"("id")
  ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "volunteer_assignments"
  ADD CONSTRAINT "volunteer_assignments_assigned_by_id_fkey"
  FOREIGN KEY ("assigned_by_id") REFERENCES "users"("id")
  ON DELETE RESTRICT ON UPDATE CASCADE;
