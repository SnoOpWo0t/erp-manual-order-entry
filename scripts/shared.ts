import { existsSync } from "node:fs";
import path from "node:path";
import { Client } from "pg";

/**
 * Load .env.local and .env (in that order of precedence) the same way
 * Next.js does, so CLI scripts and the app share one DATABASE_URL.
 * Variables already present in the environment always win.
 */
export function loadEnv(): void {
  for (const file of [".env.local", ".env"]) {
    const fullPath = path.resolve(process.cwd(), file);
    if (existsSync(fullPath)) process.loadEnvFile(fullPath);
  }
}

export async function connect(): Promise<Client> {
  loadEnv();
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    throw new Error(
      "DATABASE_URL is not set. Copy .env.example to .env and update it.",
    );
  }
  const client = new Client({ connectionString });
  await client.connect();
  return client;
}

export async function run(task: (client: Client) => Promise<void>): Promise<void> {
  let client: Client | undefined;
  try {
    client = await connect();
    await task(client);
  } catch (error) {
    console.error(error instanceof Error ? `✖ ${error.message}` : error);
    process.exitCode = 1;
  } finally {
    await client?.end();
  }
}
