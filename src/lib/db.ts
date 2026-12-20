import { Pool, type PoolClient, type QueryResultRow } from "pg";

/**
 * Single shared connection pool. In development the module is re-evaluated on
 * every hot reload, so the pool is cached on globalThis to avoid exhausting
 * PostgreSQL connections.
 */
const globalForDb = globalThis as typeof globalThis & { __pgPool?: Pool };

function createPool(): Pool {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    throw new Error("DATABASE_URL is not set. Copy .env.example to .env.");
  }
  const pool = new Pool({ connectionString, max: 10 });
  pool.on("error", (error) => {
    // Idle client errors (e.g. server restart) must not crash the process.
    console.error("[db] idle client error", error);
  });
  return pool;
}

export function getPool(): Pool {
  if (!globalForDb.__pgPool) {
    globalForDb.__pgPool = createPool();
  }
  return globalForDb.__pgPool;
}

/** Run a single parameterised query. Never interpolate user input into `text`. */
export async function query<T extends QueryResultRow>(
  text: string,
  params: readonly unknown[] = [],
): Promise<T[]> {
  const result = await getPool().query<T>(text, params as unknown[]);
  return result.rows;
}

/**
 * Execute `work` inside a single database transaction on a dedicated client.
 * Commits on success, rolls back on any thrown error and always releases the
 * client back to the pool.
 */
export async function withTransaction<T>(
  work: (client: PoolClient) => Promise<T>,
): Promise<T> {
  const client = await getPool().connect();
  try {
    await client.query("BEGIN");
    const result = await work(client);
    await client.query("COMMIT");
    return result;
  } catch (error) {
    await client.query("ROLLBACK").catch(() => undefined);
    throw error;
  } finally {
    client.release();
  }
}
