# ITBook — система бронирования аудиторий ИТ ХАБа

Учебная практика: ПМ.05 (08.12–14.12.2026, бэкенд) + ПМ.08 (15.12–21.12.2026, фронтенд). Студент: Чистяков Фёдор Геннадьевич, группа 9-ВР401.

Система бронирования аудиторий и переговорных комнат ИТ ХАБа: каталог комнат с поиском и фильтрами, сетка часовых слотов, бронирование и отмена броней, администрирование комнат и просмотр всех броней.

## Как запустить

```bash
cd itbook
cp .env.example .env
docker compose up -d --build
curl http://localhost:3000/api/health   # {"status":"ok"}
cd client && npm install && npm run dev
```

- Сайт (dev-режим Vite): http://localhost:5173
- API снаружи: http://localhost:3000
- PostgreSQL снаружи: `localhost:5432` (пользователь и БД — из `.env`)
- Внутри Docker-сети сервер остаётся на `3000` — на нём завязаны прокси Vite (`/api` и `/uploads`) и тесты-ворота `scripts/check.sh`, поэтому внутренний порт не меняем. Клиента в `docker-compose.yml` нет: он запускается локально через Vite, а `/api` и `/uploads` проксируются на сервер `:3000`.

### Без полного Docker

```bash
docker compose up -d db server   # только БД и API (API снаружи — :3000)
cd client && npm ci && npm run dev   # http://localhost:5173, /api проксируется на :3000
```

Учётные записи: `admin@ithub.local` / `admin123`, `user@ithub.local` / `user123`. На экране входа есть подсказка с демо-учётками.

> С нуля на чистой Ubuntu/Debian: `bash scripts/provision.sh` — проверит и доустановит недостающее ПО (Docker, Compose), создаст `.env`, поднимет стек и проверит `/api/health`.

## Структура проекта

```
itbook/
├── docker-compose.yml
├── .env.example
├── README.md
├── INFO.md
├── docs/
│   ├── TZ.md
│   ├── ARCHITECTURE.md
│   ├── TESTING.md
│   └── OPERATION.md
├── scripts/
│   ├── check.sh
│   ├── deploy.sh
│   └── provision.sh
├── server/
│   ├── Dockerfile
│   ├── TASK.md
│   ├── migrations/
│   ├── seed/
│   │   └── seed.js
│   ├── tests/
│   └── src/
│       ├── app.js
│       ├── server.js
│       ├── modules/
│       │   ├── auth/
│       │   ├── rooms/
│       │   └── bookings/
│       ├── shared/
│       └── utils/
└── client/
    ├── vite.config.js
    ├── public/
    │   └── favicon.svg
    └── src/
        ├── index.css
        ├── main.jsx, App.jsx
        ├── store/auth.js
        ├── api/
        ├── components/
        └── pages/
```

## Что умеет

- **Авторизация** — регистрация и вход, JWT-токен, восстановление сессии на клиенте; роли `user` и `admin`.
- **Каталог комнат** — список аудиторий, поиск по названию/описанию (`q`), фильтры по вместимости (`capacity`) и этажу (`floor`), карточка комнаты, загрузка фото (только admin, лимит — из `.env`, по умолчанию 2 МБ).
- **Сетка слотов** — 12 часовых слотов с 8:00 до 19:00 на выбранную дату: свободно / занято / моё.
- **Бронирование** — создание брони на слот и отмена своей брони; админ может отменить любую бронь и смотреть все брони.
- **Администрирование** — создание, редактирование и мягкое удаление комнат (`is_active`), список всех броней с фильтрами по дате и комнате.

## API

| Метод | Маршрут | Доступ | Что делает |
|---|---|---|---|
| GET | `/api/health` | без токена | `{"status":"ok"}`, проверяет доступность БД |
| POST | `/api/auth/register` | без токена | регистрация, 201 |
| POST | `/api/auth/login` | без токена | вход, возвращает JWT |
| GET | `/api/auth/me` | авторизован | текущий пользователь |
| GET | `/api/rooms?q=&capacity=&floor=` | авторизован | каталог комнат |
| GET | `/api/rooms/:id` | авторизован | карточка комнаты |
| POST | `/api/rooms` | admin | создать комнату, 201 |
| PATCH | `/api/rooms/:id` | admin | изменить комнату |
| DELETE | `/api/rooms/:id` | admin | мягкое удаление комнаты |
| POST | `/api/rooms/:id/photo` | admin | загрузить фото комнаты (multipart) |
| GET | `/api/rooms/:id/slots?date=YYYY-MM-DD` | авторизован | 12 слотов `{slot,label,status,isMine}` |
| POST | `/api/bookings` | авторизован | создать бронь `{roomId,date,slot,purpose}` → 201 |
| GET | `/api/bookings/my?status=` | авторизован | мои брони |
| POST | `/api/bookings/:id/cancel` | авторизован | отменить бронь (владелец или admin) |
| GET | `/api/bookings?date=&roomId=` | admin | все брони |

## Предметные правила

- Слоты — часовые, с 8 до 19. Окно бронирования: сегодня … +14 дней. Прошлые слоты и даты нельзя.
- Одна активная бронь на (комната, дата, слот) — это гарантирует уникальный частичный индекс в БД: проверка в коде даёт понятную ошибку 409, а гонку двух одновременных запросов закрывает только индекс.
- Отмена брони — статус `cancelled`, не `DELETE`. Чужие брони может отменить только админ (иначе 403).
- Комнаты удаляются мягко (`is_active = false`) и не попадают в каталог.

## Тесты и проверка

```bash
bash scripts/check.sh   # все ворота stage1–stage4 (нужен поднятый стек)

docker compose exec server npm run test:stage1
docker compose exec server npm run test:stage2
docker compose exec server npm run test:stage3
docker compose exec server npm run test:stage4
```

## Документация

- [Техническое задание](docs/TZ.md) — назначение, роли, функции, состав ПО
- [Архитектура](docs/ARCHITECTURE.md) — слои, схема БД, контракт bookings API
- [Тестирование](docs/TESTING.md) — кейсы и фактические результаты ворот
- [Эксплуатация](docs/OPERATION.md) — требования, установка, резервное копирование, типовые неисправности
- [INFO.md](INFO.md) — устройство шаблона и карта репозитория

## Стек

| Компонент | Технология |
|---|---|
| Сервер | Node.js 20 + Express 5 |
| БД | PostgreSQL 16 + `pg` |
| Авторизация | `bcryptjs` + `jsonwebtoken` (JWT) |
| Загрузка фото | `multer` |
| Клиент | React 19 + Vite, React Router, Zustand |
| Инфраструктура | Docker Compose (БД + сервер) |
| Тесты | `node --test` |
