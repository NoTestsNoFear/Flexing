import "server-only";
import { Pool, type PoolClient, type QueryResult, type QueryResultRow } from "pg";
import { getDatabaseEnv } from "@/lib/server/env";

declare global {
  var __marketplaceDbPool__: Pool | undefined;
}

function createPool() {
  const { SUPABASE_DB_URL } = getDatabaseEnv();

  return new Pool({
    connectionString: SUPABASE_DB_URL,
    max: 10,
    ssl: {
      rejectUnauthorized: false,
    },
  });
}

export function getDbPool() {
  if (!global.__marketplaceDbPool__) {
    global.__marketplaceDbPool__ = createPool();
  }

  return global.__marketplaceDbPool__;
}

export async function queryDb<T extends QueryResultRow>(
  text: string,
  params: unknown[] = []
): Promise<QueryResult<T>> {
  return getDbPool().query<T>(text, params);
}

export async function withDbTransaction<T>(
  handler: (client: PoolClient) => Promise<T>
) {
  const client = await getDbPool().connect();

  try {
    await client.query("begin");
    const result = await handler(client);
    await client.query("commit");
    return result;
  } catch (error) {
    await client.query("rollback");
    throw error;
  } finally {
    client.release();
  }
}
