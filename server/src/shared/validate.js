import { AppError } from './errors.js';

// Мини-хелперы валидации - эталон использования смотри в modules/rooms/service.js.
// В bookings ты пользуешься ими же (день 4).

export const fail = (message) => {
  throw new AppError(400, 'VALIDATION', message);
};

export function asText(value, name, { min = 1, max = 1000 } = {}) {
  if (typeof value !== 'string') fail(`Поле "${name}" должно быть строкой`);
  const v = value.trim();
  if (v.length < min || v.length > max) fail(`Поле "${name}": длина от ${min} до ${max} символов`);
  return v;
}

export function asInt(value, name, { min = 0, max = 100000 } = {}) {
  const n = typeof value === 'number' ? value : Number(String(value).trim());
  if (!Number.isInteger(n)) fail(`Поле "${name}" должно быть целым числом`);
  if (n < min || n > max) fail(`Поле "${name}": допустимо от ${min} до ${max}`);
  return n;
}