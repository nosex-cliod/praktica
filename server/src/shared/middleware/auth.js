import jwt from 'jsonwebtoken';
import { config } from '../config.js';
import { AppError } from '../errors.js';

// ГОТОВО. Middleware - функция (req, res, next) в цепочке обработки запроса.
// requireAuth: проверяет JWT из заголовка и кладёт пользователя в req.user.
export function requireAuth(req, res, next) {
  const header = req.headers.authorization || '';
  const [scheme, token] = header.split(' ');
  if (scheme !== 'Bearer' || !token) {
    throw new AppError(401, 'UNAUTHORIZED', 'Требуется токен: Authorization: Bearer <token>');
  }
  try {
    const payload = jwt.verify(token, config.jwtSecret);
    req.user = { id: payload.id, role: payload.role, email: payload.email };
  } catch {
    throw new AppError(401, 'UNAUTHORIZED', 'Токен недействителен или истёк');
  }
  next();
}

// ═══════════════════════════════════════════════════════════════════
// Реализовано (день 3): requireRole закрывает админ-ручки по роли.
// Раньше здесь была заглушка, пропускавшая любого авторизованного,
// включая user на админских маршрутах (тесты stage2 на 403).
// Аудит: grep -rn "requireRole" server/src - все админ-ручки закрыты guard'ом.
// ═══════════════════════════════════════════════════════════════════
// requireRole(role): пускает только авторизованных с нужной ролью.
// Не совпала роль -> 403 FORBIDDEN (401 без токена отсекает requireAuth раньше).
export const requireRole = (role) => (req, res, next) => {
  if (!req.user || req.user.role !== role) {
    return next(new AppError(403, 'FORBIDDEN', 'Недостаточно прав'));
  }
  return next();
};