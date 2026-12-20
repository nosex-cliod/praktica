// Общие утилиты тестов. Тесты ходят fetch'ем в живой API (Node 20: fetch/FormData/Blob встроенные).
const API = process.env.API_URL || 'http://localhost:3000';

// Уникальный маркер запуска - тесты можно гонять много раз без конфликтов
export const runId = Math.random().toString(36).slice(2, 8);

export const ADMIN = { email: 'admin@ithub.local', password: 'admin123' };

export async function api(method, path, { token, body, form } = {}) {
  const headers = {};
  if (token) headers.Authorization = `Bearer ${token}`;
  let payload;
  if (form) payload = form; // fetch сам поставит multipart-заголовок
  else if (body !== undefined) { headers['Content-Type'] = 'application/json'; payload = JSON.stringify(body); }
  const res = await fetch(`${API}${path}`, { method, headers, body: payload });
  let data = null;
  try { data = await res.json(); } catch { /* без тела */ }
  return { status: res.status, data };
}

export async function loginAs(email, password) {
  const r = await api('POST', '/api/auth/login', { body: { email, password } });
  if (r.status !== 200) throw new Error(`loginAs ${email}: ${r.status} ${JSON.stringify(r.data)}`);
  return r.data.token;
}

export async function registerUser(tag) {
  const email = `test-${runId}-${tag}@test.local`;
  const r = await api('POST', '/api/auth/register', { body: { email, password: 'test123', name: `Тест ${tag}` } });
  if (r.status !== 201) throw new Error(`registerUser: ${r.status} ${JSON.stringify(r.data)}`);
  return { token: r.data.token, user: r.data.user, email };
}

// Локальная дата (таймзона контейнера), НЕ toISOString (UTC!)
export function datePlus(days) {
  const d = new Date();
  d.setDate(d.getDate() + days);
  const p = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

export async function createRoom(token, overrides = {}) {
  const body = {
    name: `TEST-${runId}-${Math.random().toString(36).slice(2, 6)}`,
    capacity: 6, floor: 2, description: 'тестовая комната',
    ...overrides,
  };
  const r = await api('POST', '/api/rooms', { token, body });
  if (r.status !== 201) throw new Error(`createRoom: ${r.status} ${JSON.stringify(r.data)}`);
  return r.data;
}

export function photoForm(bytes, type, filename) {
  const form = new FormData();
  form.append('photo', new Blob([bytes], { type }), filename);
  return form;
}