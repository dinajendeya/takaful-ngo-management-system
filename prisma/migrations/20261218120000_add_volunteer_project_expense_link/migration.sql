ALTER TABLE "project_expenses"
  ADD COLUMN "volunteer_id" BIGINT;

ALTER TABLE "project_expenses"
  ADD CONSTRAINT "project_expenses_volunteer_id_fkey"
  FOREIGN KEY ("volunteer_id") REFERENCES "volunteers"("id")
  ON DELETE SET NULL ON UPDATE CASCADE;
