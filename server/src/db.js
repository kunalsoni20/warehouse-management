// Database access layer.
// - If DATABASE_URL is set, connect to a real PostgreSQL server (production).
// - Otherwise use PGlite: PostgreSQL running inside Node, stored in ./data,
//   so the project runs on any machine without installing a database.
// Both understand the same SQL, so the rest of the code does not care which is used.
import { readFileSync, mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import pg from 'pg';

const here = path.dirname(fileURLToPath(import.meta.url));
let pool = null;
let lite = null;

export async function initDb() {
  if (process.env.DATABASE_URL) {
    pool = new pg.Pool({ connectionString: process.env.DATABASE_URL });
    console.log('Database: PostgreSQL server');
  } else {
    const { PGlite } = await import('@electric-sql/pglite');
    const dir = process.env.PGLITE_DIR ?? path.join(here, '..', 'data', 'pgdata');
    if (dir !== 'memory://') mkdirSync(dir, { recursive: true });
    lite = new PGlite(dir);
    console.log('Database: embedded PostgreSQL (PGlite)');
  }
  const schema = readFileSync(path.join(here, 'schema.sql'), 'utf8');
  if (lite) await lite.exec(schema);
  else await pool.query(schema);
}

// Run one SQL statement. Always use $1, $2... placeholders, never string concatenation,
// so user input can never change the SQL (prevents SQL injection).
export function query(text, params = []) {
  return (lite ?? pool).query(text, params);
}

// Run several statements as one unit: either all succeed or none are saved.
export async function transaction(fn) {
  if (lite) return lite.transaction((tx) => fn(tx));
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const result = await fn(client);
    await client.query('COMMIT');
    return result;
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

export async function closeDb() {
  if (lite) await lite.close();
  if (pool) await pool.end();
}
