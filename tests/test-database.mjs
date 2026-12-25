import { PrismaClient } from "@prisma/client";
import { randomBytes } from "node:crypto";
import { readFileSync, readdirSync } from "node:fs";
import assert from "node:assert/strict";

export async function withTestDatabase(run) {
  const schema = "ledger_test_" + randomBytes(12).toString("hex");
  const url = new URL(process.env.DATABASE_URL);
  url.searchParams.set("schema", schema);
  url.searchParams.set("connection_limit", "4");
  url.searchParams.set("connect_timeout", "30");
  const db = new PrismaClient({ datasourceUrl: url.href });
  const transaction = fn => db.$transaction(fn, { timeout: 60000, maxWait: 15000 });
  let created = false;
  try {
    await db.$executeRawUnsafe('CREATE SCHEMA "' + schema + '"');
    created = true;
    await transaction(async tx => {
      await tx.$executeRawUnsafe('SET LOCAL search_path TO "' + schema + '"');
      const [row] = await tx.$queryRawUnsafe("SELECT current_schema() AS name");
      assert.equal(row.name, schema);
      for (const folder of readdirSync("prisma/migrations").filter(f => /^\d/.test(f)).sort()) {
        const sql = readFileSync("prisma/migrations/" + folder + "/migration.sql","utf8");
        for (const statement of sql.split(/;\s*(?=--|CREATE |ALTER |$)/)) {
          if (statement.trim()) await tx.$executeRawUnsafe(statement);
        }
      }
      await tx.$executeRawUnsafe("ALTER FUNCTION guard_contribution() SET search_path FROM CURRENT");
    });
    await run(db, transaction);
  } finally {
    if (created) await db.$executeRawUnsafe('DROP SCHEMA "' + schema + '" CASCADE');
    await db.$disconnect();
  }
}
