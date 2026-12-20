/**
 * Minimal forward-only migration runner.
 * Applies every db/migrations/*.sql file not yet recorded in
 * schema_migrations, each inside its own transaction.
 */
import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import type { Client } from "pg";
import { run } from "./shared";

const MIGRATIONS_DIR = path.resolve(process.cwd(), "db", "migrations");
// Arbitrary constant used to serialise concurrent migration runs.
const MIGRATION_LOCK_ID = 727_001;

export async function migrate(client: Client): Promise<void> {
  await client.query(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      version    TEXT PRIMARY KEY,
      applied_at TIMESTAMPTZ NOT NULL DEFAULT now()
    )
  `);

  await client.query("SELECT pg_advisory_lock($1)", [MIGRATION_LOCK_ID]);
  try {
    const { rows } = await client.query<{ version: string }>(
      "SELECT version FROM schema_migrations",
    );
    const applied = new Set(rows.map((row) => row.version));

    const files = (await readdir(MIGRATIONS_DIR))
      .filter((file) => file.endsWith(".sql"))
      .sort();

    let count = 0;
    for (const file of files) {
      if (applied.has(file)) continue;
      const sql = await readFile(path.join(MIGRATIONS_DIR, file), "utf8");
      try {
        await client.query("BEGIN");
        await client.query(sql);
        await client.query("INSERT INTO schema_migrations (version) VALUES ($1)", [file]);
        await client.query("COMMIT");
        console.log(`✔ applied ${file}`);
        count += 1;
      } catch (error) {
        await client.query("ROLLBACK");
        throw new Error(
          `Migration ${file} failed: ${error instanceof Error ? error.message : String(error)}`,
        );
      }
    }
    console.log(count === 0 ? "Database is up to date." : `${count} migration(s) applied.`);
  } finally {
    await client.query("SELECT pg_advisory_unlock($1)", [MIGRATION_LOCK_ID]);
  }
}

if (require.main === module) {
  void run(migrate);
}
