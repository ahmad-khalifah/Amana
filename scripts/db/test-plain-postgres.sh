#!/usr/bin/env bash
# Runs the migrations, seed and pgTAP tests on a throwaway plain PostgreSQL cluster.
# For CI without Docker. Locally, prefer: npx supabase db reset && npx supabase test db
# Usage: scripts/db/test-plain-postgres.sh [pg_bin_dir]   (needs pgTAP installed for that PostgreSQL)
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
PG_BIN="${1:-$(dirname "$(command -v pg_ctl || echo /usr/lib/postgresql/16/bin/pg_ctl)")}"
PORT="${PGTEST_PORT:-55432}"
DATA="$(mktemp -d)"
RUN_AS=()
if [ "$(id -u)" = "0" ]; then chown postgres "$DATA"; RUN_AS=(runuser -u postgres --); fi
"${RUN_AS[@]}" "$PG_BIN/initdb" -D "$DATA" -A trust -U postgres >/dev/null
"${RUN_AS[@]}" "$PG_BIN/pg_ctl" -D "$DATA" -o "-p $PORT -k /tmp -c listen_addresses=''" -l "$DATA/log" -w start >/dev/null
trap '"${RUN_AS[@]}" "$PG_BIN/pg_ctl" -D "$DATA" -m immediate stop >/dev/null 2>&1; rm -rf "$DATA"' EXIT
PSQL=("$PG_BIN/psql" -h /tmp -p "$PORT" -U postgres -d postgres -v ON_ERROR_STOP=1 -q -X)

"${PSQL[@]}" -f "$ROOT/scripts/db/supabase-shim.sql"
for f in "$ROOT"/supabase/migrations/*.sql; do
  echo "migrate  $(basename "$f")"
  "${PSQL[@]}" -f "$f"
done
"${PSQL[@]}" -f "$ROOT/supabase/seed.sql"
"${PSQL[@]}" -c "create extension if not exists pgtap with schema extensions;"

failed=0
for t in "$ROOT"/supabase/tests/database/*.test.sql; do
  out="$("${PSQL[@]}" -t -A -c "set search_path = public, extensions;" -f "$t" 2>&1)" || { echo "$out"; failed=1; continue; }
  total=$(grep -cE '^(not )?ok ' <<<"$out" || true)
  bad=$(grep -E '^not ok|Looks like|ERROR' <<<"$out" || true)
  if [ -n "$bad" ]; then echo "FAIL  $(basename "$t")"; echo "$out" | grep -vE '^ok ' ; failed=1
  else echo "pass  $(basename "$t")  ($total assertions)"; fi
done
exit $failed
