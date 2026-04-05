import { createPool, loadMigrationFiles } from "./shared";

export async function runMigrations() {
  const pool = createPool();
  const client = await pool.connect();

  try {
    await client.query(`
      create table if not exists public.schema_migrations (
        filename text primary key,
        applied_at timestamptz not null default timezone('utc', now())
      )
    `);

    const migrations = await loadMigrationFiles();

    for (const migration of migrations) {
      const existing = await client.query<{ filename: string }>(
        "select filename from public.schema_migrations where filename = $1",
        [migration.filename]
      );

      if (existing.rowCount) {
        continue;
      }

      await client.query("begin");
      await client.query(migration.sql);
      await client.query(
        "insert into public.schema_migrations (filename) values ($1)",
        [migration.filename]
      );
      await client.query("commit");
      console.log(`Applied ${migration.filename}`);
    }
  } catch (error) {
    await client.query("rollback");
    throw error;
  } finally {
    client.release();
    await pool.end();
  }
}

if (import.meta.url === `file://${process.argv[1]}`) {
  runMigrations().catch((error) => {
    console.error(error);
    process.exitCode = 1;
  });
}
