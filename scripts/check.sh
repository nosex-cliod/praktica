#!/usr/bin/env bash
# Приёмка всех этапов. Запуск из любого места: bash scripts/check.sh
# Вывод прикладываешь к отчёту (день 6). Ненулевой exit - есть красные ворота.
set -uo pipefail
cd "$(dirname "$0")/.."

failed=0
results=()
for i in 1 2 3 4; do
  echo ""
  echo "══════════ stage$i ══════════"
  if docker compose exec -T server npm run "test:stage$i"; then
    results+=("stage$i: OK")
  else
    results+=("stage$i: FAIL")
    failed=1
  fi
done

echo ""
echo "══════════ ИТОГ ══════════"
for line in "${results[@]}"; do echo "$line"; done
if [ "$failed" -eq 0 ]; then
  echo "Все ворота зелёные. Допуск к защите +"
else
  echo "Есть красные ворота. Смотри TASK.md по дням."
fi
exit "$failed"