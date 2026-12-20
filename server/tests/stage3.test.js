// ВОРОТА день 4: контракт bookings. Красные, пока service - заглушки.
import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import { api, loginAs, registerUser, createRoom, datePlus, ADMIN, runId } from './helpers.js';

let adminToken, a, b, room, bookingId, bBookingId;
const tomorrow = datePlus(1);

before(async () => {
  adminToken = await loginAs(ADMIN.email, ADMIN.password);
  a = await registerUser('bookA');
  b = await registerUser('bookB');
  room = await createRoom(adminToken, { name: `BOOK-${runId}` });
});

test('сетка: 12 слотов, все свободны, формат label', async () => {
  const r = await api('GET', `/api/rooms/${room.id}/slots?date=${tomorrow}`, { token: a.token });
  assert.equal(r.status, 200);
  assert.equal(r.data.length, 12);
  assert.deepEqual(r.data[0], { slot: 8, label: '08:00-09:00', status: 'free', isMine: false });
});

test('сетка: битая дата -> 400, несуществующая комната -> 404', async () => {
  assert.equal((await api('GET', `/api/rooms/${room.id}/slots?date=09-12-2026`, { token: a.token })).status, 400);
  assert.equal((await api('GET', `/api/rooms/999999/slots?date=${tomorrow}`, { token: a.token })).status, 404);
});

test('бронь -> 201 active', async () => {
  const r = await api('POST', '/api/bookings', { token: a.token, body: { roomId: room.id, date: tomorrow, slot: 10, purpose: 'Проектная встреча' } });
  assert.equal(r.status, 201);
  assert.equal(r.data.status, 'active');
  assert.equal(r.data.roomId, room.id);
  bookingId = r.data.id;
});

test('двойная бронь тем же -> 409', async () => {
  const r = await api('POST', '/api/bookings', { token: a.token, body: { roomId: room.id, date: tomorrow, slot: 10 } });
  assert.equal(r.status, 409);
});

test('тот же слот другим пользователем -> 409', async () => {
  const r = await api('POST', '/api/bookings', { token: b.token, body: { roomId: room.id, date: tomorrow, slot: 10 } });
  assert.equal(r.status, 409);
});

test('сетка после брони: busy, isMine у владельца true, у чужого false', async () => {
  const mine = await api('GET', `/api/rooms/${room.id}/slots?date=${tomorrow}`, { token: a.token });
  const slot10 = mine.data.find((s) => s.slot === 10);
  assert.equal(slot10.status, 'busy');
  assert.equal(slot10.isMine, true);
  const other = await api('GET', `/api/rooms/${room.id}/slots?date=${tomorrow}`, { token: b.token });
  assert.equal(other.data.find((s) => s.slot === 10).isMine, false);
});

test('прошлая дата -> 400; дата дальше +14 -> 400', async () => {
  const past = await api('POST', '/api/bookings', { token: a.token, body: { roomId: room.id, date: datePlus(-1), slot: 10 } });
  assert.equal(past.status, 400);
  const far = await api('POST', '/api/bookings', { token: a.token, body: { roomId: room.id, date: datePlus(15), slot: 10 } });
  assert.equal(far.status, 400);
});

test('слот вне 8-19 -> 400; purpose >200 символов -> 400', async () => {
  for (const slot of [7, 20]) {
    const r = await api('POST', '/api/bookings', { token: a.token, body: { roomId: room.id, date: tomorrow, slot } });
    assert.equal(r.status, 400);
  }
  const long = await api('POST', '/api/bookings', { token: a.token, body: { roomId: room.id, date: tomorrow, slot: 11, purpose: 'x'.repeat(201) } });
  assert.equal(long.status, 400);
});

test('сегодняшний прошедший слот -> 400', async (t) => {
  const h = new Date().getHours();
  if (h < 9) return t.skip('прошедших слотов сегодня ещё нет');
  const r = await api('POST', '/api/bookings', { token: a.token, body: { roomId: room.id, date: datePlus(0), slot: h - 1 } });
  assert.equal(r.status, 400);
});

test('сегодняшний будущий слот -> 201', async (t) => {
  const h = new Date().getHours();
  if (h >= 19) return t.skip('рабочий день уже закончился');
  const r = await api('POST', '/api/bookings', { token: a.token, body: { roomId: room.id, date: datePlus(0), slot: Math.max(8, h + 1) } });
  assert.equal(r.status, 201);
});

test('мои брони: список и фильтр status', async () => {
  const all = await api('GET', '/api/bookings/my', { token: a.token });
  assert.equal(all.status, 200);
  assert.ok(all.data.some((x) => x.id === bookingId));
  assert.ok(all.data.every((x) => x.roomName));
  const active = await api('GET', '/api/bookings/my?status=active', { token: a.token });
  assert.ok(active.data.some((x) => x.id === bookingId));
});

test('чужая отмена -> 403', async () => {
  assert.equal((await api('POST', `/api/bookings/${bookingId}/cancel`, { token: b.token })).status, 403);
});

test('отмена владельцем -> 200 cancelled; повторная -> 400', async () => {
  const r = await api('POST', `/api/bookings/${bookingId}/cancel`, { token: a.token });
  assert.equal(r.status, 200);
  assert.equal(r.data.status, 'cancelled');
  assert.equal((await api('POST', `/api/bookings/${bookingId}/cancel`, { token: a.token })).status, 400);
});

test('слот освободился: другой бронирует -> 201; админ отменяет чужую -> 200', async () => {
  const r = await api('POST', '/api/bookings', { token: b.token, body: { roomId: room.id, date: tomorrow, slot: 10 } });
  assert.equal(r.status, 201);
  bBookingId = r.data.id;
  const cancel = await api('POST', `/api/bookings/${bBookingId}/cancel`, { token: adminToken });
  assert.equal(cancel.status, 200);
});

test('админ-список: фильтры date/roomId, есть userName/roomName', async () => {
  const r = await api('GET', `/api/bookings?date=${tomorrow}&roomId=${room.id}`, { token: adminToken });
  assert.equal(r.status, 200);
  assert.ok(r.data.some((x) => x.id === bookingId));
  assert.ok(r.data.every((x) => x.userName && x.roomName));
});