import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { Pool } from "pg";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export const repoRoot = path.resolve(__dirname, "../..");
export const migrationsDir = path.join(repoRoot, "supabase", "migrations");

function getDatabaseUrl() {
  const databaseUrl = process.env.SUPABASE_DB_URL;

  if (!databaseUrl) {
    throw new Error("SUPABASE_DB_URL is not configured.");
  }

  return databaseUrl;
}

export function createPool() {
  return new Pool({
    connectionString: getDatabaseUrl(),
    ssl: {
      rejectUnauthorized: false,
    },
  });
}

export async function loadMigrationFiles() {
  const filenames = (await fs.readdir(migrationsDir))
    .filter((filename) => filename.endsWith(".sql"))
    .sort();

  return Promise.all(
    filenames.map(async (filename) => ({
      filename,
      sql: await fs.readFile(path.join(migrationsDir, filename), "utf8"),
    }))
  );
}
