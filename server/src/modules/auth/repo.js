import { query } from '../../shared/db.js';

const PUBLIC_FIELDS = 'id, email, name, role, created_at AS "createdAt"';

// Полный ряд (с хешем) - только для внутренних нужд service
export async function findByEmail(email) {
  const { rows } = await query('SELECT * FROM users WHERE email = $1', [email]);
  return rows[0] || null;
}

export async function findById(id) {
  const { rows } = await query(`SELECT ${PUBLIC_FIELDS} FROM users WHERE id = $1`, [id]);
  return rows[0] || null;
}

export async function create({ email, passwordHash, name }) {
  const { rows } = await query(
    `INSERT INTO users (email, password_hash, name) VALUES ($1, $2, $3) RETURNING ${PUBLIC_FIELDS}`,
    [email, passwordHash, name]
  );
  return rows[0];
}