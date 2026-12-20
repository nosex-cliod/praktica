// ВОРОТА день 5: поиск q, фильтры capacity/floor, защита от инъекций.
import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import { api, loginAs, createRoom, ADMIN, runId } from './helpers.js';

let token, alpha, beta;
before(async () => {
  token = await loginAs(ADMIN.email, ADMIN.password);
  alpha = await createRoom(token, { name: `FILTER-${runId}-Alpha`, capacity: 4, floor: 2, description: 'переговорная alpha' });
  beta = await createRoom(token, { name: `FILTER-${runId}-Beta`, capacity: 10, floor: 3, description: 'лаборатория beta' });
});

const search = (qs) => api('GET', `/api/rooms?${qs}`, { token });

test('q находит только помеченные комнаты', async () => {
  const r = await search(`q=${runId}`);
  assert.equal(r.status, 200);
  assert.ok(r.data.length >= 2);
  assert.ok(r.data.every((room) => room.name.includes(runId)));
});

test('q регистронезависим (ILIKE)', async () => {
  const r = await search(`q=filter-${runId}`);
  assert.ok(r.data.length >= 2);
  assert.ok(r.data.every((room) => room.name.includes(runId)));
});

test('q + capacity=10 -> только Beta', async () => {
  const r = await search(`q=${runId}&capacity=10`);
  assert.deepEqual(r.data.map((x) => x.id), [beta.id]);
});

test('q + floor=3 -> только Beta', async () => {
  const r = await search(`q=${runId}&floor=3`);
  assert.deepEqual(r.data.map((x) => x.id), [beta.id]);
});

test('q + capacity + floor вместе -> только Alpha', async () => {
  const r = await search(`q=${runId}&capacity=4&floor=2`);
  assert.deepEqual(r.data.map((x) => x.id), [alpha.id]);
});

test('capacity=abc -> 400, floor=-1 -> 400', async () => {
  assert.equal((await search('capacity=abc')).status, 400);
  assert.equal((await search('floor=-1')).status, 400);
});

test('SQL-инъекция в q ничего не ломает', async () => {
  const evil = encodeURIComponent("'; DROP TABLE rooms; --");
  const r = await search(`q=${evil}`);
  assert.equal(r.status, 200);
  assert.ok(Array.isArray(r.data));
  const alive = await search(`q=${runId}`); // таблица жива
  assert.equal(alive.status, 200);
  assert.ok(alive.data.length >= 2);
});

test('удалённая комната не попадает в поиск', async () => {
  await api('DELETE', `/api/rooms/${alpha.id}`, { token });
  const r = await search(`q=${runId}`);
  assert.ok(r.data.every((room) => room.id !== alpha.id));
});