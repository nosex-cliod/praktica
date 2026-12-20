# Эксплуатация (день 6)

## Требования
ОС Ubuntu 22.04+/Debian 12+, Docker + Compose v2, свободно 2 ГБ RAM; порты 3000 (API), 5432 (PostgreSQL).

## Установка с нуля (чистая система)
```bash
git clone <репозиторий> && cd itbook
bash scripts/provision.sh     # КТ4: доустановит недостающее, создаст .env, поднимет стек
curl http://localhost:3000/api/health   # {"status":"ok"}
bash scripts/check.sh         # ворота stage1-4
```

## Повседневная эксплуатация
```bash
docker compose up -d --build   # запуск/пересборка
docker compose down            # остановка (данные в volumes pgdata/uploads сохраняются)
docker compose logs -f server  # логи
```

## Учётные записи
admin@ithub.local / admin123 (админ), user@ithub.local / user123 (демо-пользователь) — из seed.

## Резервное копирование
```bash
docker compose exec db pg_dump -U itbook itbook > backup.sql
```

## Типовые неисправности
| Симптом | Причина / лечение |
|---|---|
| порт 3000/5432 занят | освободить или остановить другой сервис |
| health 500 / БД не готова | `docker compose ps`, ждать `db (healthy)`, смотреть `logs db` |
| 401 | нет/истёк токен — перелогиниться |
| 403 | роль user на админ-ручке или чужая бронь |
| 409 | слот уже занят активной броней |
