export const validateTestDatabaseUrl = (databaseUrl: string | undefined): string => {
  if (!databaseUrl) {
    throw new Error("DATABASE_URL_TEST must point to a dedicated test database.");
  }

  let databaseName: string;
  try {
    const url = new URL(databaseUrl);
    if (url.protocol !== "postgresql:" && url.protocol !== "postgres:") {
      throw new Error();
    }
    databaseName = decodeURIComponent(url.pathname.split("/").pop() ?? "");
  } catch {
    throw new Error("DATABASE_URL_TEST must be a valid PostgreSQL connection URL.");
  }

  if (!databaseName.endsWith("_test")) {
    throw new Error('DATABASE_URL_TEST database name must end with "_test".');
  }

  return databaseUrl;
};
