import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { config } from '../../shared/config.js';
import { AppError } from '../../shared/errors.js';
import { fail, asText } from '../../shared/validate.js';
import * as repo from './repo.js';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function signToken(user) {
  return jwt.sign({ id: user.id, role: user.role, email: user.email }, config.jwtSecret, {
    expiresIn: config.jwtExpires,
  });
}

export async function register(body) {
  const email = asText(body.email, 'email', { max: 254 }).toLowerCase();
  if (!EMAIL_RE.test(email)) fail('Некорректный email');
  const password = asText(body.password, 'password', { min: 6, max: 72 });
  const name = asText(body.name, 'name', { min: 2, max: 100 });

  if (await repo.findByEmail(email)) {
    throw new AppError(409, 'EMAIL_TAKEN', 'Пользователь с таким email уже существует');
  }
  // bcrypt: необратимый хеш с солью, 10 раундов. Пароль в БД открытым не хранится.
  const passwordHash = await bcrypt.hash(password, 10);
  const user = await repo.create({ email, passwordHash, name });
  return { token: signToken(user), user };
}

export async function login(body) {
  const email = String(body.email || '').trim().toLowerCase();
  const password = String(body.password || '');
  const row = await repo.findByEmail(email);
  // Не уточняем, что именно неверно - это правило безопасности
  if (!row || !(await bcrypt.compare(password, row.password_hash))) {
    throw new AppError(401, 'UNAUTHORIZED', 'Неверный email или пароль');
  }
  const user = await repo.findById(row.id);
  return { token: signToken(user), user };
}

export async function me(userId) {
  return repo.findById(userId);
}