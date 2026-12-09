DO $$
BEGIN
    IF EXISTS (
        SELECT 1
        FROM "projects"
        GROUP BY "name"
        HAVING COUNT(*) > 1
    ) THEN
        RAISE EXCEPTION 'Cannot enforce unique project names: resolve existing duplicates first';
    END IF;
END $$;

CREATE UNIQUE INDEX "projects_name_key" ON "projects"("name");
