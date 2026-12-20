# ITBook - бронирование аудиторий ИТ ХАБ

## Запуск (день 1)
```bash
git clone <репозиторий> && cd itbook
cp .env.example .env
docker compose up -d --build
curl http://localhost:3000/api/health        # {"status":"ok"}
docker compose exec server npm run test:stage1   # смоук-тесты зелёные, "фото" - красные (это твоё задание)
```
Учётки: admin@ithub.local / admin123, user@ithub.local / user123.

## Правило работы
Все твои задания помечены `TODO(день N)` в коде. Найди их: `grep -rn "TODO" server/src`
Этап сдан, когда его тесты зелёные. Красные тесты - не баг шаблона, а твой план работы.

| День | Работа | Ворота |
|---|---|---|
| 1 (08.12) | Инструктаж, запуск, изучи auth и rooms как эталоны | stage1 смоук + |
| 2 (09.12) | ТЗ и состав ПО (глава 1), provision.sh, загрузка фото (rooms) | stage1 полностью + |
| 3 (10.12) | Архитектура и схема БД (глава 2), закрой requireRole | stage2 + |
| 4 (11.12) | Реализуй bookings/service.js по подсказкам (глава 3) | stage3 + |
| 5 (12.12) | Поиск q, фильтры кабинетов, оценка и модернизация (глава 4) | stage4 + |
| 6 (14.12) | Документация на эксплуатацию, отчёт, защита | scripts/check.sh + |

## Контракт bookings API
- GET /api/rooms/:id/slots?date=YYYY-MM-DD -> [{slot,label,status,isMine}] ×12
- POST /api/bookings {roomId,date,slot,purpose} -> 201 | 400 | 409
- GET /api/bookings/my?status= -> мои брони
- POST /api/bookings/:id/cancel -> владелец или админ, иначе 403
- GET /api/bookings?date=&roomId= -> админ

## Правила предметной области
Слоты 8-19 (часовые). Окно: сегодня … +14 дней. Прошлые слоты нельзя.
Одна активная бронь на (комната, дата, слот) - гарантирует уникальный индекс в БД.
Отмена = статус cancelled, не DELETE. Комнаты удаляются мягко (is_active).

## Защита: покажи
1. scripts/check.sh - все этапы зелёные
2. Живое демо: бронь -> двойная бронь (409) -> чужая отмена (403) -> админ
3. Ответь: почему проверки занятости в коде недостаточно без индекса в БД?