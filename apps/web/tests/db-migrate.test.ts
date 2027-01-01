import { execFile } from "node:child_process";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";

import { beforeAll, describe, expect, it } from "vitest";

const run = promisify(execFile);
const web = fileURLToPath(new URL("..", import.meta.url));

/** The file the image runs (`pnpm db:bundle`): its exit code is what stops a deploy (krizaka-internal#8745). */
describe("the release's db:migrate", () => {
  beforeAll(() => run("pnpm", ["run", "db:bundle"], { cwd: web }));
  const migrate = (env: Record<string, string>) =>
    run(process.execPath, ["dist/db/db-migrate.mjs"], {
      cwd: web,
      env: { PATH: process.env.PATH ?? "", NODE_ENV: "production", ...env },
    });

  it("succeeds with one line when there is no database", async () => {
    expect((await migrate({})).stdout).toBe("db:migrate: DATABASE_URL is not set, there is no database to migrate\n");
  });

  it("exits with an error, and shows no address, when the database does not answer", async () => {
    await expect(migrate({ DATABASE_URL: "postgresql://someone:hidden@127.0.0.1:1/kridoc" })).rejects.toMatchObject({
      code: 1,
      stderr: "db:migrate: the database does not answer, nothing was changed (ECONNREFUSED)\n",
    });
  });
});
