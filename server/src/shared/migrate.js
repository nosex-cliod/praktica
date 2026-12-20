import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { pool, query } from './db.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const dir = path.join(__dirname, '../../migrations');

// Применяет migrations/*.sql по порядку, каждый - в транзакции.
// Применённые запоминаются в _migrations: повторный запуск безопасен.
await query(`CREATE TABLE IF NOT EXISTS _migrations (
  name TEXT PRIMARY KEY,
  applied_at TIMESTAMPTZ NOT NULL DEFAULT now()
)`);

const { rows } = await query('SELECT name FROM _migrations');
const applied = new Set(rows.map((r) => r.name));

for (const file of fs.readdirSync(dir).filter((f) => f.endsWith('.sql')).sort()) {
  if (applied.has(file)) { console.log('| пропуск (уже применена):', file); continue; }
  const sql = fs.readFileSync(path.join(dir, file), 'utf8');
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    await client.query(sql);
    await client.query('INSERT INTO _migrations(name) VALUES ($1)', [file]);
    await client.query('COMMIT');
    console.log('+ применена:', file);
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}
await pool.end();