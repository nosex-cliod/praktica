// ВОРОТА день 3: закрой requireRole. 401-тесты зелёные сразу,
// 403-тесты красные, пока заглушка пропускает всех.
import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import { api, loginAs, registerUser, createRoom, photoForm, ADMIN } from './helpers.js';

let adminToken, userToken, room;
before(async () => {
  adminToken = await loginAs(ADMIN.email, ADMIN.password);
  userToken = (await registerUser('guard')).token;
  room = await createRoom(adminToken); // одноразовая комната, сид не трогаем
});

test('без токена -> 401', async () => {
  assert.equal((await api('GET', '/api/rooms')).status, 401);
});

test('битый токен -> 401', async () => {
  assert.equal((await api('GET', '/api/rooms', { token: 'abc.def.ghi' })).status, 401);
});

test('user создаёт комнату -> 403', async () => {
  const r = await api('POST', '/api/rooms', { token: userToken, body: { name: 'HACK', capacity: 1, floor: 1 } });
  assert.equal(r.status, 403);
});

test('user меняет комнату -> 403', async () => {
  const r = await api('PATCH', `/api/rooms/${room.id}`, { token: userToken, body: { name: 'HACKED' } });
  assert.equal(r.status, 403);
});

test('user удаляет комнату -> 403', async () => {
  assert.equal((await api('DELETE', `/api/rooms/${room.id}`, { token: userToken })).status, 403);
});

test('user грузит фото -> 403', async () => {
  const r = await api('POST', `/api/rooms/${room.id}/photo`, { token: userToken, form: photoForm(Uint8Array.from([1]), 'image/jpeg', 'x.jpg') });
  assert.equal(r.status, 403);
});

test('user смотрит админ-список броней -> 403', async () => {
  assert.equal((await api('GET', '/api/bookings', { token: userToken })).status, 403);
});

test('админ по-прежнему может создавать (guard не ломает админа)', async () => {
  const room2 = await createRoom(adminToken);
  assert.ok(room2.id);
});

test('админ-список броней для админа - не 403', async () => {
  const r = await api('GET', '/api/bookings', { token: adminToken });
  assert.notEqual(r.status, 403); // 501 до дня 4, 200 после - оба допустимы
});