import 'dotenv/config';
import { readdir, readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { database } from '../src/config/database.js';

const scriptDirectory = path.dirname(fileURLToPath(import.meta.url));
const migrationsDirectory = path.resolve(scriptDirectory, '../migrations');

async function runMigrations(): Promise<void> {
  await database.initialize();

  try {
    const client = await database.getPool().connect();

    try {
      await client.query('SELECT pg_advisory_lock(hashtext($1))', ['drone-lite-migrations']);

      try {
        await client.query(`
          CREATE TABLE IF NOT EXISTS schema_migrations (
            filename TEXT PRIMARY KEY,
            applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
          )
        `);

        const migrationFiles = (await readdir(migrationsDirectory))
          .filter((file) => file.endsWith('.sql'))
          .sort();

        for (const filename of migrationFiles) {
          const applied = await client.query<{ filename: string }>(
            'SELECT filename FROM schema_migrations WHERE filename = $1',
            [filename]
          );

          if (applied.rowCount) {
            continue;
          }

          const migrationSql = await readFile(path.join(migrationsDirectory, filename), 'utf8');

          await client.query('BEGIN');
          try {
            await client.query(migrationSql);
            await client.query('INSERT INTO schema_migrations (filename) VALUES ($1)', [filename]);
            await client.query('COMMIT');
            console.log(`Applied migration: ${filename}`);
          } catch (error) {
            await client.query('ROLLBACK');
            throw error;
          }
        }
      } finally {
        await client.query('SELECT pg_advisory_unlock(hashtext($1))', ['drone-lite-migrations']);
      }
    } finally {
      client.release();
    }
  } finally {
    await database.disconnect();
  }
}

runMigrations().catch((error: unknown) => {
  console.error('Migration failed:', error);
  process.exitCode = 1;
});
