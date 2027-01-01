// pnpm db:migrate — apply the migrations this release brings to the database in DATABASE_URL, in place (krizaka-internal#8745).
// No drop, no seed; allowed in production, where the deploy runs it before the new version takes traffic (.do/app.yaml).
// Without DATABASE_URL it does nothing and succeeds: the database is off.
import { migrateRelease, MigrationError } from "../lib/db/migrations";
import { readEnv } from "../lib/env";

try {
  console.log(await migrateRelease(readEnv()));
} catch (error: unknown) {
  // The database's own text may quote a row: only what this repository wrote is printed.
  console.error(
    error instanceof MigrationError
      ? `db:migrate: ${error.message}`
      : "db:migrate: failed before the first file, check DATABASE_URL and DATABASE_CA_CERT",
  );
  process.exitCode = 1;
}
