ALTER TABLE "users"
  ADD COLUMN "session_version" INTEGER NOT NULL DEFAULT 0,
  DROP COLUMN IF EXISTS "password_changed_at";

ALTER TABLE "donors"
  ADD COLUMN "session_version" INTEGER NOT NULL DEFAULT 0,
  DROP COLUMN IF EXISTS "password_changed_at";
