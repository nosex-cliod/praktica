// ВОРОТА: смоук - день 1 (всё, кроме фото), полностью - день 2.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { api, loginAs, registerUser, createRoom, photoForm, ADMIN, runId } from './helpers.js';

const JPEG = Uint8Array.from([0xff, 0xd8, 0xff, 0xe0, 0, 0x10, 0x4a, 0x46, 0x49, 0x46, 0, 1, 1, 0, 0, 1, 0, 1, 0, 0, 0xff, 0xd9]);

test('health -> 200 ok', async () => {
  const r = await api('GET', '/api/health');
  assert.equal(r.status, 200);
  assert.equal(r.data.status, 'ok');
});

test('register -> 201 + token + user без пароля', async () => {
  const { token, user } = await registerUser('reg');
  assert.ok(token);
  assert.equal(user.role, 'user');
  assert.equal(user.passwordHash, undefined);
});

test('register повторный email -> 409', async () => {
  const { email } = await registerUser('dup');
  const r = await api('POST', '/api/auth/register', { body: { email, password: 'test123', name: 'Дубль' } });
  assert.equal(r.status, 409);
});

test('login admin -> 200, неверный пароль -> 401', async () => {
  assert.ok(await loginAs(ADMIN.email, ADMIN.password));
  const bad = await api('POST', '/api/auth/login', { body: { email: ADMIN.email, password: 'wrong' } });
  assert.equal(bad.status, 401);
});

test('me с токеном -> 200, без токена -> 401', async () => {
  const { token, email } = await registerUser('me');
  const ok = await api('GET', '/api/auth/me', { token });
  assert.equal(ok.status, 200);
  assert.equal(ok.data.email, email);
  assert.equal((await api('GET', '/api/auth/me')).status, 401);
});

test('rooms: список содержит сид-комнату 2-411', async () => {
  const token = await loginAs(ADMIN.email, ADMIN.password);
  const r = await api('GET', '/api/rooms', { token });
  assert.equal(r.status, 200);
  assert.ok(Array.isArray(r.data));
  assert.ok(r.data.some((room) => room.name === '2-411'));
});

test('rooms: CRUD админа create->patch->delete->404', async () => {
  const token = await loginAs(ADMIN.email, ADMIN.password);
  const room = await createRoom(token);
  const got = await api('GET', `/api/rooms/${room.id}`, { token });
  assert.equal(got.status, 200);
  const patched = await api('PATCH', `/api/rooms/${room.id}`, { token, body: { capacity: 9 } });
  assert.equal(patched.status, 200);
  assert.equal(patched.data.capacity, 9);
  const del = await api('DELETE', `/api/rooms/${room.id}`, { token });
  assert.equal(del.status, 200);
  assert.equal((await api('GET', `/api/rooms/${room.id}`, { token })).status, 404);
});

// ─── ФОТО: красные до дня 2 (multer + addPhoto) ───

test('фото jpeg -> 200 + photoUrl', async () => {
  const token = await loginAs(ADMIN.email, ADMIN.password);
  const room = await createRoom(token);
  const r = await api('POST', `/api/rooms/${room.id}/photo`, { token, form: photoForm(JPEG, 'image/jpeg', 'room.jpg') });
  assert.equal(r.status, 200);
  assert.ok(r.data.photoUrl?.startsWith('/uploads/'));
});

test('фото txt -> 400', async () => {
  const token = await loginAs(ADMIN.email, ADMIN.password);
  const room = await createRoom(token);
  const r = await api('POST', `/api/rooms/${room.id}/photo`, { token, form: photoForm(Uint8Array.from([1, 2, 3]), 'text/plain', 'evil.txt') });
  assert.equal(r.status, 400);
});

test('фото >2МБ -> 400', async () => {
  const token = await loginAs(ADMIN.email, ADMIN.password);
  const room = await createRoom(token);
  const big = new Uint8Array(3 * 1024 * 1024);
  const r = await api('POST', `/api/rooms/${room.id}/photo`, { token, form: photoForm(big, 'image/jpeg', 'big.jpg') });
  assert.equal(r.status, 400);
});