# INFO.md - устройство шаблона ITBook (состояние на день 1)

Справочник по коду: что где лежит, что уже работает, что тебе предстоит написать.
Пометки: + готово (читай как эталон) | ! твоя работа (TODO) | # создаёшь сам.

---

## 1. Что это за проект

ITBook - бронирование аудиторий и переговорных ИТ ХАБ. Архитектура -
**модульный монолит**: один процесс Express, модули - папки с чёткими границами.

| Компонент | Технология | Зачем |
|---|---|---|
| Сервер | Node.js 20 + Express | HTTP API |
| БД | PostgreSQL 16 + `pg` | хранение, гарантии целостности |
| Аутентификация | `bcryptjs` + `jsonwebtoken` | хеш паролей, JWT-токены |
| Загрузки | `multer` | фото комнат (multipart/form-data) |
| Dev-режим | `cors`, `node --watch` | клиент Vite на другом порту |
| Тесты | `node --test` (встроенный) | ворота этапов, без зависимостей |
| Инфраструктура | Docker Compose | сервер + БД одной командой |

## 2. Карта репозитория

```
itbook/
├── server/
│   ├── src/
│   │   ├── app.js                  + сборка приложения: middleware, роуты, health
│   │   ├── server.js               + точка входа: app.listen(PORT)
│   │   ├── shared/                 + общий слой (кроме помеченного)
│   │   │   ├── config.js           + чтение .env
│   │   │   ├── db.js               + пул соединений + query()
│   │   │   ├── errors.js           + AppError + errorHandler
│   │   │   ├── migrate.js          + применение миграций
│   │   │   └── middleware/
│   │   │       ├── auth.js         + requireAuth / ! requireRole (день 3)
│   │   │       └── upload.js       ! multer (день 2)
│   │   └── modules/
│   │       ├── auth/               + эталон №1: аутентификация
│   │       │   ├── routes.js  service.js  repo.js
│   │       ├── rooms/              + эталон №2: CRUD + ! фото (д2) + ! фильтры (д5)
│   │       │   ├── routes.js  service.js  repo.js
│   │       └── bookings/           ядро практики
│   │           ├── routes.js       + роуты готовы
│   │           ├── repo.js         + SQL готов
│   │           └── service.js      ! ВСЯ бизнес-логика (день 4)
│   ├── migrations/                 + 001_users, 002_rooms, 003_bookings - не трогать
│   ├── seed/seed.js                + демо-данные
│   ├── tests/                      + stage1-4 + helpers.js - не трогать
│   ├── package.json  Dockerfile
├── client/                         скелет Vite+React+Zustand - неделя 2, не трогать
├── scripts/
│   ├── provision.sh                ! подготовка системы (день 2)
│   └── check.sh                    + приёмка: гоняет все stage-тесты
├── docs/                           # TZ.md, ARCHITECTURE.md, TESTING.md, OPERATION.md
├── docker-compose.yml  .env.example  README.md  TASK.md  INFO.md
```

## 3. Как проходит запрос (жизненный цикл)

```
fetch -> cors -> express.json -> роутер модуля -> requireAuth -> requireRole
      -> handler (routes.js) -> service.js (правила) -> repo.js (SQL) -> Postgres
      -> результат обратно -> res.json(...)
Ошибка на любом шаге: throw AppError -> errorHandler -> {error:{code,message}}
```

Пример `POST /api/bookings`:
1. `express.json` парсит тело в `req.body`;
2. `requireAuth` проверяет JWT, кладёт `req.user = {id, role, email}`;
3. `routes.js` вызывает `bookingsService.create(req.user, req.body)`;
4. `service.js` валидирует и проверяет правила, вызывает `repo.insert`;
5. `repo.js` выполняет параметризованный INSERT;
6. если слот занят - БД отклоняет (уникальный индекс), pg бросает ошибку `23505`,
   service превращает её в `AppError(409)`;
7. `errorHandler` отдаёт JSON с нужным статусом.

## 4. Что такое middleware (обязательно к пониманию)

Middleware - функция `(req, res, next)` в цепочке обработки запроса:
- `next()` - передать дальше по цепочке;
- `next(err)` - прыгнуть в обработчик ошибок;
- `res.status(...).json(...)` - оборвать цепочку и ответить сразу.

```js
const logger = (req, res, next) => {
  console.log(req.method, req.url);
  next(); // без next() запрос зависнет
};
```

Порядок подключения в `app.js` важен: сначала cors и json, потом роуты,
**errorHandler - всегда последний** (иначе он не поймает ошибки роутов).

| Middleware | Файл | Что делает |
|---|---|---|
| `cors()` | пакет cors | разрешает запросы с Vite (:5173) в dev |
| `express.json()` | express | парсит JSON-тело |
| `requireAuth` + | shared/middleware/auth.js | проверяет Bearer-JWT -> `req.user` |
| `requireRole('admin')` ! | там же | **заглушка, пропускает всех** - закроешь в день 3 |
| `upload.single('photo')` ! | shared/middleware/upload.js | multipart -> `req.file` (день 2) |
| `errorHandler` + | shared/errors.js | AppError -> JSON-ответ |

## 5. shared/ пофайлово

### config.js +
Читает `.env` через dotenv и экспортирует настройки:

| Переменная | Значение по умолчанию | Смысл |
|---|---|---|
| PORT | 3000 | порт API |
| DATABASE_URL | postgres://itbook:itbook@db:5432/itbook | подключение к БД |
| JWT_SECRET | dev-secret-change-me | ключ подписи токенов |
| JWT_EXPIRES | 7d | срок жизни токена |
| UPLOAD_DIR | uploads | куда падают фото |
| MAX_PHOTO_MB | 2 | лимит размера фото |

### db.js +
`Pool` - пул переиспользуемых соединений (не открывать соединение на каждый запрос).
`query(text, params)` - обёртка. **Только параметризованные запросы:**
```js
// ПЛОХО (SQL-инъекция): `... WHERE name ILIKE '%${q}%'`
// ХОРОШО:
db.query('SELECT * FROM rooms WHERE name ILIKE $1', [`%${q}%`]);
```

### errors.js +
`AppError(status, code, message)`. В service - только `throw`, никогда `res`.

| Статус | code | Когда |
|---|---|---|
| 400 | VALIDATION | неверные данные, прошлый слот, повторная отмена |
| 401 | UNAUTHORIZED | нет/невалиден токен, неверный логин |
| 403 | FORBIDDEN | не та роль, чужая бронь |
| 404 | NOT_FOUND | нет комнаты/брони |
| 409 | SLOT_TAKEN / EMAIL_TAKEN | слот занят / email занят |
| 501 | NOT_IMPLEMENTED | заглушки шаблона (исчезнут к дню 5) |

### middleware/auth.js + + !
JWT = подписанный токен `header.payload.signature`. Клиент шлёт
`Authorization: Bearer <token>`. `requireAuth` проверяет подпись и срок,
кладёт payload `{id, role, email}` в `req.user`. Роль берётся из токена:
сменили роль в БД - нужен новый логин (осознанное упрощение).
`requireRole(role)` - **заглушка с TODO(день 3)**, сейчас пропускает всех.

### middleware/upload.js !
multer разбирает `multipart/form-data` (файлы). Настраивается три вещи:
**storage** (куда и под каким именем), **fileFilter** (какие mime пропускаем),
**limits** (максимальный размер). Имя файла генерируем сами - клиентскому не доверяем.

### migrate.js +
Применяет `server/migrations/*.sql` по порядку, запоминает применённые
в таблице `_migrations`. Повторный запуск безопасен.

## 6. Модули: правило трёх файлов

| Файл | Отвечает за | Не делает |
|---|---|---|
| routes.js | HTTP: методы, пути, middleware, статусы | бизнес-логику, SQL |
| service.js | правила: валидация, права, ошибки | HTTP (никаких req/res), SQL |
| repo.js | SQL-запросы | правила и HTTP |

Так модуль можно читать, тестировать и менять послойно. Это и есть "модульный монолит".

### auth + - эталон №1
- routes: POST /register, POST /login, GET /me (за requireAuth);
- service: валидация email/пароля (=>6), `bcryptjs.hash` (10 раундов, соль внутри хеша),
  `jwt.sign`; при неверном логине - 401 без уточнения, что именно неверно;
- repo: findByEmail, create, findById.

### rooms + + ! - эталон №2
- GET /api/rooms, GET /api/rooms/:id - любой авторизованный;
- POST/PATCH/DELETE - admin; DELETE **мягкий**: `is_active=false` (история броней цела);
- POST /:id/photo - роут и `repo.updatePhoto` готовы, ! multer + `service.addPhoto` (день 2);
- ! фильтры q/capacity/floor в repo.findAll + service.list (день 5).

### bookings - ядро (твой день 4)
routes + и repo + готовы, service ! - заглушки 501 с подсказками.

| Ручка | Доступ | Ответ |
|---|---|---|
| GET /api/rooms/:id/slots?date= | авторизован | массив ×12: {slot, label, status, isMine} |
| POST /api/bookings | авторизован | 201 бронь / 400 / 404 / 409 |
| GET /api/bookings/my?status= | авторизован | мои брони (active/cancelled/все) |
| POST /api/bookings/:id/cancel | владелец или admin | 200 / 400 повторная / 403 / 404 |
| GET /api/bookings?date=&roomId= | admin | все брони с именами |

Нюанс маршрутизации: `/rooms/:id/slots` живёт в bookings-роутере (это проекция броней),
а rooms-роутер знает только `/rooms` и `/rooms/:id` - конфликтов нет.

## 7. База данных

**users**: id, email (UNIQUE), password_hash, name, role ('user'|'admin'), created_at.
**rooms**: id, name, capacity (>0), floor, description, photo_path, is_active, created_at.
**bookings**: id, user_id->users, room_id->rooms, booking_date DATE, slot SMALLINT (8-19),
status ('active'|'cancelled'), purpose (≤200), created_at.

### Главный механизм - частичный уникальный индекс
```sql
CREATE UNIQUE INDEX uq_active_slot
ON bookings (room_id, booking_date, slot)
WHERE status = 'active';
```
Гарантия "один активный слот - одна бронь" **на уровне БД**. Почему проверки в коде мало:
два запроса одновременно проходят проверку "свободно" -> оба делают INSERT.
Индекс отклонит второй (ошибка pg `23505`) -> сервис вернёт 409. Отменённые брони
индекс не задевает - слот освобождается. Вопрос про это - на защите.

### seed +
Учётки: admin@ithub.local/admin123, user@ithub.local/user123.
8 комнат (включая 2-411), брони на сегодня/завтра - сетка не пустая. Идемпотентен.

## 8. Тесты и ворота

Тесты - на встроенном `node --test`, ходят fetch'ем в живой API.
`tests/helpers.js`: `api()` и `loginAs('admin'|'user')` - читай, чтобы понимать assert'ы.
**Тесты - спецификация. Править нельзя.**

| Ворота | Что проверяют | Когда зелёные |
|---|---|---|
| stage1 | health, auth, CRUD rooms, **фото** | смоук - день 1; полностью - день 2 |
| stage2 | 401 без токена, 403 для user на админ-ручках | день 3 |
| stage3 | весь контракт bookings: сетка, 201/400/409/403, отмена | день 4 |
| stage4 | поиск q, фильтры capacity/floor, инъекция в q | день 5 |
| check.sh | все stage подряд + итог | день 6 (и промежуточно) |

## 9. Docker и команды

Сервисы: `db` (postgres:16-alpine, том pgdata, healthcheck) и `server`
(ждёт здоровую db -> migrate -> seed -> `node --watch`). Папка `src` примонтирована:
**правишь код на хосте - сервер перезапускается сам**. Rebuild нужен только
при изменении package.json/Dockerfile.

```bash
docker compose up -d --build          # поднять
docker compose logs -f server         # логи
docker compose exec server npm run test:stage3
docker compose exec db psql -U itbook itbook   # SQL-консоль
docker compose down                   # остановить (данные целы)
docker compose down -v                # !! УДАЛИТ ДАННЫЕ БД (tom pgdata)
```

npm-скрипты: `dev`, `start`, `migrate`, `seed`, `test:stage1..4`.

## 10. scripts/
- **check.sh** + - гоняет stage1-4, печатает итоговую таблицу, ненулевой exit при провале.
  Вывод прикладываешь к отчёту.
- **provision.sh** ! - каркас с TODO(день 2): подготовка чистой Ubuntu до работающего ITBook.

## 11. client/ (неделя 2)
Скелет Vite+React+Zustand: страницы, сайдбар, стор - **без стилей**.
На неделе 1 не трогаем. Ходит в API через `VITE_API_URL`.

## 12. FAQ
- **Порт 3000 занят** -> найди процесс или смени PORT в .env.
- **401 vs 403** -> 401 "не представился", 403 "представился, но нельзя".
- **409** -> слот занят (или email при регистрации).
- **Код поправил - ничего не изменилось** -> смотрь logs: watch должен перезапустить; менял package.json - нужен `up -d --build`.
- **Фото-тесты красные в день 1** -> норма, это задание дня 2.
- **Снёс БД через down -v** -> `up -d` заново применит миграции и seed.
- **Забыл Bearer** -> заголовок ровно `Authorization: Bearer <token>`.

## 13. Мини-глоссарий
**middleware** - функция (req,res,next) в цепочке | **JWT** - подписанный токен |
**bcrypt** - необратимый хеш пароля с солью | **CORS** - разрешение кросс-доменных
запросов в dev | **multer** - разбор multipart-загрузок | **миграция** - версионированное
изменение схемы БД | **seed** - демо-данные | **пул** - переиспользуемые соединения |
**параметризованный запрос** - SQL с $1,$2 (защита от инъекций) | **partial unique
index** - уникальность только для строк по условию | **23505** - код pg "нарушение
уникальности" | **ESM** - import/export | **смоук-тест** - быстрая проверка "дым не идёт".