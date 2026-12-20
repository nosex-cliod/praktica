# Архитектура (глава 2)

## Слои
`routes` (HTTP, привязка middleware) → `service` (бизнес-логика, `throw AppError`)
→ `repo` (только параметризованный SQL) → `shared` (db-пул, конфиг, ошибки, валидация) → PostgreSQL.
SQL в routes запрещён: service тестируем и переиспользуем без HTTP.

## Схема БД
- `users(id, email UNIQUE, password_hash, name, role)`
- `rooms(id, name UNIQUE, capacity, floor, description, photo_path, is_active, created_at)`
- `bookings(id, user_id→users, room_id→rooms, booking_date, slot 8..19, status active/cancelled, purpose, created_at)`
- `uq_active_slot` — уникальный частичный индекс `(room_id, booking_date, slot) WHERE status='active'`

## Контракт bookings API
| Метод | Ответы |
|---|---|
| GET /api/rooms/:id/slots?date= | 200: 12 слотов `{slot,label,status,isMine}`; 400 дата; 404 комната |
| POST /api/bookings | 201 бронь; 400 валидация/прошлый слот; 404 комната; 409 занят |
| GET /api/bookings/my?status= | 200 мои брони (+roomName) |
| POST /api/bookings/:id/cancel | 200 cancelled; 400 уже отменена; 403 чужая; 404 нет брони |
| GET /api/bookings?date=&roomId= | 200 все брони (admin), иначе 403 |

## Алгоритм createBooking
валидация (roomId/date/slot/purpose) → окно дат и прошлый слот → комната активна →
предварительная проверка занятости (понятный 409) → INSERT в try/catch:
ошибка `23505` уникального индекса → 409 SLOT_TAKEN. Проверка в коде даёт понятную
ошибку, но гонку двух одновременных запросов закрывает только индекс БД.
