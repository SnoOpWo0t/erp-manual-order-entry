/**
 * Development helper: drops everything in the public schema, then
 * re-runs all migrations and the seed. Refuses to run in production.
 */
import { migrate } from "./migrate";
import { seed } from "./seed";
import { run } from "./shared";

if (process.env.NODE_ENV === "production") {
  console.error("✖ Refusing to reset the database when NODE_ENV=production.");
  process.exit(1);
}

void run(async (client) => {
  await client.query("DROP SCHEMA public CASCADE");
  await client.query("CREATE SCHEMA public");
  console.log("✔ dropped and recreated schema public");
  await migrate(client);
  await seed(client);
});
