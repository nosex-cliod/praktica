import { AppError } from '../../shared/errors.js';
import { fail, asInt, asText } from '../../shared/validate.js';
import * as repo from './repo.js';
import * as roomsRepo from '../rooms/repo.js';
import {
  SLOTS, slotLabel, parseDate, formatDate, todayStr,
  addDays, inBookingWindow, isSlotInPast, MAX_DAYS_AHEAD,
} from '../../utils/hints.js';

// ─── helpers ──────────────────────────────────────────────────────────

// Формат YYYY-MM-DD + реальная дата (например, 2026-02-30 не пройдёт).
function parseAndCheckDate(date) {
  if (typeof date !== 'string' || !parseDate(date) || formatDate(parseDate(date)) !== date) {
    fail('Некорректная дата (нужен формат YYYY-MM-DD)');
  }
  return date;
}

// Формат + окно бронирования [сегодня, сегодня+14].
function validateBookingDate(date) {
  parseAndCheckDate(date);
  if (!inBookingWindow(date)) {
    fail(`Дата должна быть не раньше сегодня и не дальше +${MAX_DAYS_AHEAD} дней`);
  }
  return date;
}

async function getActiveRoom(roomId) {
  const room = await roomsRepo.findById(roomId);
  if (!room || !room.isActive) throw new AppError(404, 'NOT_FOUND', 'Комната не найдена');
  return room;
}

// ─── getSlots ─────────────────────────────────────────────────────────
// GET /api/rooms/:id/slots?date= -> ровно 12 слотов 8..19.
export async function getSlots(roomId, date, user) {
  validateBookingDate(date);
  await getActiveRoom(roomId);
  const active = await repo.findActiveByRoomDate(roomId, date);
  const bySlot = new Map(active.map((b) => [b.slot, b]));
  return SLOTS.map((h) => {
    const booking = bySlot.get(h);
    return {
      slot: h,
      label: slotLabel(h),
      status: booking ? 'busy' : 'free',
      isMine: Boolean(booking && booking.userId === user.id),
    };
  });
}

// ─── create ───────────────────────────────────────────────────────────
// POST /api/bookings {roomId, date, slot, purpose} -> 201.
export async function create(user, body) {
  const roomId = asInt(body.roomId, 'roomId', { min: 1 });
  const date = validateBookingDate(body.date);
  const slot = asInt(body.slot, 'slot', { min: 8, max: 19 });
  const purpose = body.purpose === undefined
    ? ''
    : asText(body.purpose, 'purpose', { min: 0, max: 200 });

  if (date === todayStr() && isSlotInPast(date, slot)) {
    fail('Слот уже начался или прошёл');
  }

  await getActiveRoom(roomId);

  if (await repo.existsActive(roomId, date, slot)) {
    throw new AppError(409, 'SLOT_TAKEN', 'Слот уже занят');
  }

  // Гонка: два запроса могут пройти проверку выше одновременно —
  // финальная гарантия — уникальный индекс в БД (ошибка 23505).
  try {
    return await repo.insert({ userId: user.id, roomId, date, slot, purpose });
  } catch (err) {
    if (err.code === '23505') throw new AppError(409, 'SLOT_TAKEN', 'Слот уже занят');
    throw err;
  }
}

// ─── listMy ───────────────────────────────────────────────────────────
export async function listMy(user, status) {
  if (status !== undefined && status !== '' && status !== 'active' && status !== 'cancelled') {
    fail("Статус должен быть 'active' или 'cancelled'");
  }
  return repo.findByUser(user.id, status || undefined);
}

// ─── cancel ───────────────────────────────────────────────────────────
// POST /api/bookings/:id/cancel — владелец или админ, иначе 403.
// Отмена = статус 'cancelled', не DELETE (история броней сохраняется).
export async function cancel(user, id) {
  if (!Number.isInteger(id)) fail('Некорректный id брони');
  const booking = await repo.findById(id);
  if (!booking) throw new AppError(404, 'NOT_FOUND', 'Бронь не найдена');
  if (booking.status === 'cancelled') fail('Бронь уже отменена');
  if (booking.userId !== user.id && user.role !== 'admin') {
    throw new AppError(403, 'FORBIDDEN', 'Отменять бронь может владелец или администратор');
  }
  return repo.setStatus(id, 'cancelled');
}

// ─── listAll (админ) ──────────────────────────────────────────────────
export async function listAll(filters = {}) {
  const date = filters.date ? parseAndCheckDate(filters.date) : undefined;
  const roomId = filters.roomId !== undefined && filters.roomId !== ''
    ? asInt(filters.roomId, 'roomId', { min: 1 })
    : undefined;
  return repo.findAllWithNames({ date, roomId });
}
