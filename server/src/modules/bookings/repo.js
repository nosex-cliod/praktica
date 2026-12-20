import { query } from '../../shared/db.js';

// SQL готов. Алиасы сразу дают camelCase - сервису не нужно переименовывать.
const FIELDS = `id, user_id AS "userId", room_id AS "roomId",
  booking_date AS "date", slot, status, purpose, created_at AS "createdAt"`;

// Активные брони комнаты на дату: [{ slot, userId }]
export async function findActiveByRoomDate(roomId, date) {
  const { rows } = await query(
    `SELECT slot, user_id AS "userId" FROM bookings
     WHERE room_id = $1 AND booking_date = $2 AND status = 'active'`,
    [roomId, date]
  );
  return rows;
}

export async function existsActive(roomId, date, slot) {
  const { rowCount } = await query(
    `SELECT 1 FROM bookings
     WHERE room_id = $1 AND booking_date = $2 AND slot = $3 AND status = 'active'`,
    [roomId, date, slot]
  );
  return rowCount > 0;
}

// INSERT без проверок: при занятом слоте БД бросит ошибку 23505
// (уникальный индекс uq_active_slot). Сервис ОБЯЗАН поймать её -> 409.
export async function insert({ userId, roomId, date, slot, purpose }) {
  const { rows } = await query(
    `INSERT INTO bookings (user_id, room_id, booking_date, slot, purpose)
     VALUES ($1, $2, $3, $4, $5) RETURNING ${FIELDS}`,
    [userId, roomId, date, slot, purpose]
  );
  return rows[0];
}

export async function findByUser(userId, status) {
  const params = [userId];
  let where = 'b.user_id = $1';
  if (status) { params.push(status); where += ` AND b.status = $${params.length}`; }
  const { rows } = await query(
    `SELECT b.id, b.user_id AS "userId", b.room_id AS "roomId",
            b.booking_date AS "date", b.slot, b.status, b.purpose,
            b.created_at AS "createdAt", r.name AS "roomName"
     FROM bookings b JOIN rooms r ON r.id = b.room_id
     WHERE ${where} ORDER BY b.booking_date, b.slot`,
    params
  );
  return rows;
}

export async function findById(id) {
  const { rows } = await query(`SELECT ${FIELDS} FROM bookings WHERE id = $1`, [id]);
  return rows[0] || null;
}

export async function setStatus(id, status) {
  const { rows } = await query(
    `UPDATE bookings SET status = $2 WHERE id = $1 RETURNING ${FIELDS}`,
    [id, status]
  );
  return rows[0];
}

// Админ-список с именами; фильтры date/roomId опциональны
export async function findAllWithNames({ date, roomId } = {}) {
  const params = [];
  const conditions = [];
  if (date) { params.push(date); conditions.push(`b.booking_date = $${params.length}`); }
  if (roomId) { params.push(roomId); conditions.push(`b.room_id = $${params.length}`); }
  const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
  const { rows } = await query(
    `SELECT b.id, b.user_id AS "userId", b.room_id AS "roomId",
            b.booking_date AS "date", b.slot, b.status, b.purpose,
            b.created_at AS "createdAt", u.name AS "userName", r.name AS "roomName"
     FROM bookings b
     JOIN users u ON u.id = b.user_id
     JOIN rooms r ON r.id = b.room_id
     ${where} ORDER BY b.booking_date, b.slot`,
    params
  );
  return rows;
}