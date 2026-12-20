import { AppError } from '../../shared/errors.js';
import { fail, asText, asInt } from '../../shared/validate.js';
import * as repo from './repo.js';

// ═══════════════════════════════════════════════════════════════════
// Реализовано (день 5): передай фильтры в repo.findAll({ q, capacity, floor }).
// q - необязательная строка (trim, <=100 символов);
// capacity и floor - если пришли, провалидируй asInt(..., { min: 0 }).
// Невалидные числа -> 400 (проверит stage4: capacity=abc).
// ═══════════════════════════════════════════════════════════════════
export async function list(filters = {}) {
  const out = {};
  if (filters.q !== undefined && filters.q !== '') {
    out.q = asText(String(filters.q), 'q', { min: 0, max: 100 });
  }
  if (filters.capacity !== undefined && filters.capacity !== '') {
    out.capacity = asInt(filters.capacity, 'capacity', { min: 0 });
  }
  if (filters.floor !== undefined && filters.floor !== '') {
    out.floor = asInt(filters.floor, 'floor', { min: 0 });
  }
  return repo.findAll(out);
}

export async function getById(id) {
  if (!Number.isInteger(id)) fail('Некорректный id комнаты');
  const room = await repo.findById(id);
  if (!room || !room.isActive) throw new AppError(404, 'NOT_FOUND', 'Комната не найдена');
  return room;
}

// Эталон валидации: простые проверки + fail/AppError. Так же делай в bookings.
export async function create(body) {
  const name = asText(body.name, 'name', { min: 2, max: 100 });
  const capacity = asInt(body.capacity, 'capacity', { min: 1, max: 500 });
  const floor = asInt(body.floor, 'floor', { min: 0, max: 20 });
  const description = body.description === undefined ? '' : asText(body.description, 'description', { min: 0, max: 1000 });
  return repo.create({ name, capacity, floor, description });
}

export async function update(id, body) {
  await getById(id);
  const fields = {};
  if (body.name !== undefined) fields.name = asText(body.name, 'name', { min: 2, max: 100 });
  if (body.capacity !== undefined) fields.capacity = asInt(body.capacity, 'capacity', { min: 1, max: 500 });
  if (body.floor !== undefined) fields.floor = asInt(body.floor, 'floor', { min: 0, max: 20 });
  if (body.description !== undefined) fields.description = asText(body.description, 'description', { min: 0, max: 1000 });
  if (Object.keys(fields).length === 0) fail('Нечего обновлять');
  return repo.update(id, fields);
}

// Мягкое удаление: история броней должна остаться целой
export async function remove(id) {
  await getById(id);
  return repo.setActive(id, false);
}

// ═══════════════════════════════════════════════════════════════════
// Реализовано (день 2): ЗАГРУЗКА ФОТО (модификация модуля - ПК 5.3)
// Роут и repo.updatePhoto уже готовы. multer настраиваешь в
// shared/middleware/upload.js (см. реализацию там). Шаги здесь:
//   1. await getById(id) - комната существует и активна (иначе 404).
//   2. if (!file) fail('Файл не передан (поле photo)') -> 400.
//   3. const photoUrl = `/uploads/${file.filename}`;
//   4. await repo.updatePhoto(id, photoUrl);
//   5. return { photoUrl };
// ═══════════════════════════════════════════════════════════════════
export async function addPhoto(id, file) {
  await getById(id);
  if (!file) fail('Файл не передан (поле photo)');
  const photoUrl = `/uploads/${file.filename}`;
  await repo.updatePhoto(id, photoUrl);
  return { photoUrl };
}