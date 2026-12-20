import bcrypt from 'bcryptjs';
import { pool, query } from '../src/shared/db.js';

const datePlus = (days) => {
  const d = new Date();
  d.setDate(d.getDate() + days);
  const p = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
};

// Идемпотентный seed: повторный запуск ничего не дублирует.
const users = [
  { email: 'admin@ithub.local', password: 'admin123', name: 'Администратор', role: 'admin' },
  { email: 'user@ithub.local', password: 'user123', name: 'Демо Пользователь', role: 'user' },
];
for (const u of users) {
  const hash = await bcrypt.hash(u.password, 10);
  await query(
    `INSERT INTO users (email, password_hash, name, role) VALUES ($1, $2, $3, $4)
     ON CONFLICT (email) DO NOTHING`,
    [u.email, hash, u.name, u.role]
  );
}

const rooms = [
  ['2-411', 12, 2, 'Лаборатория программирования'],
  ['2-412', 8, 2, 'Лаборатория сетей'],
  ['3-105', 20, 3, 'Лекционная аудитория'],
  ['3-210', 10, 3, 'Компьютерный класс'],
  ['Переговорная "Байкал"', 6, 2, 'Переговорная с экраном'],
  ['Переговорная "Обь"', 4, 2, 'Малая переговорная'],
  ['Коворкинг-зона', 16, 1, 'Открытая зона с рабочими местами'],
  ['Медиа-студия', 5, 1, 'Студия записи и подкастов'],
];
for (const [name, capacity, floor, description] of rooms) {
  await query(
    `INSERT INTO rooms (name, capacity, floor, description) VALUES ($1, $2, $3, $4)
     ON CONFLICT (name) DO NOTHING`,
    [name, capacity, floor, description]
  );
}

// Демо-брони только на пустую таблицу - сетка не пустая с первого запуска
const { rows: [{ count }] } = await query('SELECT count(*)::int AS count FROM bookings');
if (count === 0) {
  const { rows: [demoUser] } = await query(`SELECT id FROM users WHERE email = 'user@ithub.local'`);
  const { rows: roomRows } = await query(`SELECT id, name FROM rooms`);
  const roomByName = Object.fromEntries(roomRows.map((r) => [r.name, r.id]));
  const demo = [
    [roomByName['2-411'], datePlus(0), 10, 'Демо: проектная встреча'],
    [roomByName['2-412'], datePlus(0), 12, 'Демо: консультация'],
    [roomByName['Переговорная "Байкал"'], datePlus(1), 14, 'Демо: собеседование'],
  ];
  for (const [roomId, date, slot, purpose] of demo) {
    await query(
      `INSERT INTO bookings (user_id, room_id, booking_date, slot, purpose) VALUES ($1, $2, $3, $4, $5)`,
      [demoUser.id, roomId, date, slot, purpose]
    );
  }
}

console.log('Seed готов: admin@ithub.local/admin123, user@ithub.local/user123, 8 комнат');
await pool.end();