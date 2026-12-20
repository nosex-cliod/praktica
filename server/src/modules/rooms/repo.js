import { query } from '../../shared/db.js';

const FIELDS = `id, name, capacity, floor, description,
  photo_path AS "photoUrl", is_active AS "isActive", created_at AS "createdAt"`;

// ═══════════════════════════════════════════════════════════════════
// Реализовано (день 5): ПОИСК И ФИЛЬТРЫ
// Сделай findAll({ q, capacity, floor }) - все параметры опциональны:
//   q        -> name ILIKE '%'||$n||'%' OR description ILIKE ... (регистронезависимо)
//   capacity -> capacity >= $n
//   floor    -> floor = $n
// Условия собирай в массив conditions, значения - в массив params,
// нумерацию $n строй по индексу: `capacity >= $${params.length}`.
// is_active = true - ВСЕГДА. Только параметризованные запросы:
// конкатенация значений в SQL = инъекция (проверит тест stage4).
// ═══════════════════════════════════════════════════════════════════
export async function findAll({ q, capacity, floor } = {}) {
  const conditions = ['is_active = true'];
  const params = [];
  if (q) {
    params.push(`%${q}%`);
    conditions.push(`(name ILIKE $${params.length} OR description ILIKE $${params.length})`);
  }
  if (capacity !== undefined && capacity !== null) {
    params.push(capacity);
    conditions.push(`capacity >= $${params.length}`);
  }
  if (floor !== undefined && floor !== null) {
    params.push(floor);
    conditions.push(`floor = $${params.length}`);
  }
  const { rows } = await query(
    `SELECT ${FIELDS} FROM rooms WHERE ${conditions.join(' AND ')} ORDER BY id`,
    params
  );
  return rows;
}

export async function findById(id) {
  const { rows } = await query(`SELECT ${FIELDS} FROM rooms WHERE id = $1`, [id]);
  return rows[0] || null;
}

export async function create({ name, capacity, floor, description }) {
  const { rows } = await query(
    `INSERT INTO rooms (name, capacity, floor, description) VALUES ($1, $2, $3, $4) RETURNING ${FIELDS}`,
    [name, capacity, floor, description]
  );
  return rows[0];
}

// keys приходят ТОЛЬКО из белого списка service (name/capacity/floor/description)
export async function update(id, fields) {
  const keys = Object.keys(fields);
  const sets = keys.map((k, i) => `${k} = $${i + 2}`);
  const { rows } = await query(
    `UPDATE rooms SET ${sets.join(', ')} WHERE id = $1 RETURNING ${FIELDS}`,
    [id, ...keys.map((k) => fields[k])]
  );
  return rows[0];
}

export async function setActive(id, isActive) {
  const { rows } = await query(
    `UPDATE rooms SET is_active = $2 WHERE id = $1 RETURNING ${FIELDS}`,
    [id, isActive]
  );
  return rows[0];
}

export async function updatePhoto(id, photoUrl) {
  const { rows } = await query(
    `UPDATE rooms SET photo_path = $2 WHERE id = $1 RETURNING ${FIELDS}`,
    [id, photoUrl]
  );
  return rows[0];
}