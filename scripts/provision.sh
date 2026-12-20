#!/usr/bin/env bash
# ═══════════════════════════════════════════════════════════════════════
# КТ4 / день 2: ПОДГОТОВКА СИСТЕМЫ (Ubuntu 22.04/24.04, чистая ВМ)
# Идемпотентно проверяет систему и доустанавливает недостающее:
#   - set -euo pipefail; повторный запуск не ломает систему;
#   - установка git, curl, docker, docker compose (проверяй "уже стоит?");
#   - systemctl enable --now docker; usermod -aG docker "$USER";
#   - cp .env.example .env (только если .env нет - существующий не трогаем);
#   - docker compose up -d --build (volumes pgdata/uploads сохраняются);
#   - ожидание и curl http://localhost:3000/api/health -> {"status":"ok"}.
#
# Использование:
#   bash scripts/provision.sh               # проверить, доустановить, запустить
#   bash scripts/provision.sh --check-only  # только проверка (код 1 = не готово)
#   bash scripts/provision.sh --no-up       # проверить/доустановить, не запускать
#   bash scripts/provision.sh --help
# Приёмка: чистая ВМ -> provision.sh -> health ok; второй запуск без ошибок.
# ═══════════════════════════════════════════════════════════════════════
set -euo pipefail

SCRIPT_PATH="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)/$(basename "${BASH_SOURCE[0]}")"
ROOT_DIR="$(cd "$(dirname "$SCRIPT_PATH")/.." && pwd)"
cd "$ROOT_DIR"

CHECK_ONLY=0; NO_UP=0
for arg in "$@"; do
  case "$arg" in
    --check-only) CHECK_ONLY=1 ;;
    --no-up)      NO_UP=1 ;;
    -h|--help)    sed -n '2,20p' "$SCRIPT_PATH"; exit 0 ;;
    *) echo "Неизвестный аргумент: $arg (см. --help)" >&2; exit 2 ;;
  esac
done

HEALTH_TIMEOUT="${HEALTH_TIMEOUT:-120}"
APP_PORT=3000; DB_PORT=5432
MISSING=(); APT_UPDATED=0

log_ok()   { printf '  [ ok ] %s\n' "$*"; }
log_warn() { printf '  [warn] %s\n' "$*" >&2; }
log_fail() { printf '  [FAIL] %s\n' "$*" >&2; MISSING+=("$*"); }
log_step() { printf '\n== %s ==\n' "$*"; }
log_run()  { printf '  [ .. ] %s\n' "$*"; }

SUDO=""
if [ "$(id -u)" -ne 0 ]; then
  if command -v sudo >/dev/null 2>&1; then SUDO="sudo";
  else log_warn "нет root и нет sudo - установка пакетов недоступна"; fi
fi

# ─── 1. ОС ───────────────────────────────────────────────────────────────
log_step "1/7. Операционная система"
if [ -r /etc/os-release ]; then
  # shellcheck disable=SC1091
  . /etc/os-release
  log_ok "${PRETTY_NAME:-неизвестная ОС} (ID=${ID:-?})"
  case "${ID:-}" in
    ubuntu|debian) ;;
    *) log_warn "скрипт рассчитан на Ubuntu/Debian; доустановка может не сработать" ;;
  esac
else
  log_fail "/etc/os-release не найден - неизвестная ОС"
fi

apt_update_once() {
  [ "$APT_UPDATED" -eq 1 ] && return 0
  command -v apt-get >/dev/null 2>&1 || return 1
  log_run "apt-get update"
  $SUDO apt-get update -qq
  APT_UPDATED=1
}

ensure_pkg() { # ensure_pkg <команда> <пакет apt> [ещё пакеты]
  local cmd="$1" pkg="$2"; shift 2
  if command -v "$cmd" >/dev/null 2>&1; then
    log_ok "$cmd уже установлен ($(command -v "$cmd"))"; return 0
  fi
  if [ "$CHECK_ONLY" -eq 1 ]; then
    log_fail "$cmd не установлен (пакет: $pkg)"; return 0
  fi
  log_run "устанавливаю $cmd (пакет $pkg $*)"
  apt_update_once || { log_fail "$cmd не установлен, apt недоступен"; return 0; }
  # shellcheck disable=SC2086
  $SUDO apt-get install -y -qq "$pkg" "$@" || log_fail "$cmd: не удалось установить пакет $pkg"
}

# ─── 2. Базовые утилиты ──────────────────────────────────────────────────
log_step "2/7. Базовые инструменты (git, curl)"
ensure_pkg git  git
ensure_pkg curl curl ca-certificates

# ─── 3. Docker и Docker Compose ──────────────────────────────────────────
log_step "3/7. Docker и Docker Compose"
COMPOSE_CMD=""
if command -v docker >/dev/null 2>&1; then
  log_ok "docker уже установлен ($(docker --version 2>/dev/null | head -1))"
else
  ensure_pkg docker docker.io
fi

if command -v docker >/dev/null 2>&1 && docker compose version >/dev/null 2>&1; then
  COMPOSE_CMD="docker compose"
  log_ok "docker compose (плагин) доступен: $(docker compose version --short 2>/dev/null || docker compose version | head -1)"
elif command -v docker-compose >/dev/null 2>&1; then
  COMPOSE_CMD="docker-compose"
  log_ok "docker compose (отдельный бинарь) доступен: $(docker-compose --version 2>/dev/null | head -1)"
else
  if [ "$CHECK_ONLY" -eq 1 ]; then
    log_fail "docker compose не установлен (ни плагин, ни docker-compose)"
  else
    log_run "устанавливаю docker compose (docker-compose-v2)"
    apt_update_once && $SUDO apt-get install -y -qq docker-compose-v2 \
      || $SUDO apt-get install -y -qq docker-compose \
      || log_fail "docker compose: не удалось установить"
    if command -v docker >/dev/null 2>&1 && docker compose version >/dev/null 2>&1; then
      COMPOSE_CMD="docker compose"; log_ok "docker compose (плагин) установлен"
    elif command -v docker-compose >/dev/null 2>&1; then
      COMPOSE_CMD="docker-compose"; log_ok "docker-compose установлен"
    else
      log_fail "docker compose так и не появился"
    fi
  fi
fi

if command -v systemctl >/dev/null 2>&1; then
  if systemctl is-active --quiet docker 2>/dev/null; then
    log_ok "служба docker активна"
  elif [ "$CHECK_ONLY" -eq 1 ]; then
    log_fail "служба docker не активна"
  else
    log_run "systemctl enable --now docker"
    $SUDO systemctl enable --now docker >/dev/null 2>&1 \
      && log_ok "служба docker запущена" \
      || log_warn "не удалось запустить службу docker через systemctl (контейнер/WSL?)"
  fi
fi

if command -v docker >/dev/null 2>&1; then
  if docker info >/dev/null 2>&1; then
    log_ok "docker daemon отвечает (docker info)"
  else
    log_fail "docker установлен, но daemon недоступен (проверьте службу docker / права)"
  fi
fi

TARGET_USER="${SUDO_USER:-${USER:-$(id -un)}}"
if getent group docker >/dev/null 2>&1; then
  if id -nG "$TARGET_USER" 2>/dev/null | tr ' ' '\n' | grep -qx docker; then
    log_ok "пользователь $TARGET_USER уже в группе docker"
  elif [ "$CHECK_ONLY" -eq 1 ]; then
    log_fail "пользователь $TARGET_USER не в группе docker"
  else
    log_run "usermod -aG docker $TARGET_USER"
    $SUDO usermod -aG docker "$TARGET_USER" \
      && log_ok "пользователь $TARGET_USER добавлен в группу docker" \
      || log_warn "не удалось добавить $TARGET_USER в группу docker"
  fi
else
  log_warn "группы docker нет - добавится вместе с установкой docker"
fi

# ─── 4. Файлы проекта и .env ─────────────────────────────────────────────
log_step "4/7. Файлы проекта и конфигурация .env"
for f in docker-compose.yml .env.example server/Dockerfile server/package.json \
         server/src/app.js server/migrations/001_users.sql scripts/check.sh; do
  [ -f "$ROOT_DIR/$f" ] && log_ok "$f" || log_fail "нет файла $f"
done

if [ -f .env ]; then
  log_ok ".env уже есть - не перезаписываю (идемпотентность, секреты целы)"
elif [ -f .env.example ]; then
  if [ "$CHECK_ONLY" -eq 1 ]; then
    log_fail ".env отсутствует (создастся из .env.example при обычном запуске)"
  else
    cp .env.example .env
    log_ok "создал .env из .env.example - смените JWT_SECRET/пароли перед боевым использованием!"
  fi
else
  log_fail ".env.example не найден, создать .env не из чего"
fi

# ─── 5. Синтаксис compose ────────────────────────────────────────────────
log_step "5/7. Проверка docker-compose.yml"
if [ -n "$COMPOSE_CMD" ] && [ -f .env ]; then
  # shellcheck disable=SC2086
  if $COMPOSE_CMD config --quiet >/dev/null 2>&1; then
    log_ok "docker compose config - синтаксис верный"
  else
    log_fail "docker compose config вернул ошибку (см. '$COMPOSE_CMD config')"
  fi
elif [ "$CHECK_ONLY" -eq 1 ]; then
  log_fail "проверку compose выполнить нельзя: нет docker compose или .env"
fi

# ─── 6. Занятость портов ─────────────────────────────────────────────────
log_step "6/7. Свободность портов $APP_PORT (API) и $DB_PORT (PostgreSQL)"
if command -v ss >/dev/null 2>&1; then
  for p in "$APP_PORT" "$DB_PORT"; do
    if ss -ltn 2>/dev/null | grep -Eq "[:.]${p}[[:space:]]"; then
      log_warn "порт $p уже занят (при повторном запуске - возможно, нашим проектом; решает шаг 7)"
    else
      log_ok "порт $p свободен"
    fi
  done
else
  log_warn "утилита ss не найдена (пакет iproute2) - занятость портов не проверяю"
fi

# ─── 7. Запуск и health ──────────────────────────────────────────────────
log_step "7/7. Запуск (docker compose up -d --build) и проверка здоровья"
HEALTH_OK=0
if [ "$CHECK_ONLY" -eq 1 ]; then
  log_warn "--check-only: контейнеры не запускаю"
elif [ "$NO_UP" -eq 1 ]; then
  log_warn "--no-up: контейнеры не запускаю"
elif [ -z "$COMPOSE_CMD" ]; then
  log_fail "docker compose недоступен - запустить проект нечем"
elif ! docker info >/dev/null 2>&1; then
  log_fail "docker daemon недоступен - запустить проект нечем"
else
  log_run "$COMPOSE_CMD up -d --build"
  # shellcheck disable=SC2086
  $COMPOSE_CMD up -d --build

  log_run "жду http://localhost:${APP_PORT}/api/health (до ${HEALTH_TIMEOUT}с)"
  deadline=$((SECONDS + HEALTH_TIMEOUT))
  while [ "$SECONDS" -lt "$deadline" ]; do
    if curl -fsS "http://localhost:${APP_PORT}/api/health" >/dev/null 2>&1; then
      HEALTH_OK=1; break
    fi
    sleep 2
  done

  if [ "$HEALTH_OK" -eq 1 ]; then
    log_ok "health: $(curl -fsS "http://localhost:${APP_PORT}/api/health" 2>/dev/null)"
    # shellcheck disable=SC2086
    $COMPOSE_CMD ps
  else
    log_fail "health не дождались за ${HEALTH_TIMEOUT}с - смотрите: $COMPOSE_CMD logs"
    # shellcheck disable=SC2086
    $COMPOSE_CMD ps || true
  fi
fi

# ─── Итог ────────────────────────────────────────────────────────────────
echo ""
echo "══ Итог ══"
if [ "${#MISSING[@]}" -gt 0 ]; then
  echo "Недостаёт / не готово:"
  printf '  - %s\n' "${MISSING[@]}"
  [ "$CHECK_ONLY" -eq 1 ] && echo "Режим --check-only: ничего не установлено. Запустите без ключа для доустановки."
  exit 1
fi
if [ "$CHECK_ONLY" -eq 1 ]; then
  echo "Система готова к запуску (проверка пройдена, контейнеры не трогал)."
elif [ "$NO_UP" -eq 1 ]; then
  echo "Система готова. Контейнеры не запускал (--no-up: $COMPOSE_CMD up -d --build)."
else
  echo "Готово. API: http://localhost:${APP_PORT}/api/health  |  проверка: bash scripts/check.sh"
fi
exit 0
