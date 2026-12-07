#!/usr/bin/env bash
# Concurrency check: 8 clients post deposits and exchanges for the same customer at once,
# with duplicated idempotency keys. Afterwards every journal must balance, the projection
# must equal the entries, and no key may have produced two journals.
# Usage: scripts/db/stress-ledger.sh [pg_bin_dir]
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
PG_BIN="${1:-/usr/lib/postgresql/16/bin}"
PORT=55433; DATA="$(mktemp -d)"; RUN_AS=()
if [ "$(id -u)" = "0" ]; then chown postgres "$DATA"; RUN_AS=(runuser -u postgres --); fi
"${RUN_AS[@]}" "$PG_BIN/initdb" -D "$DATA" -A trust -U postgres >/dev/null
"${RUN_AS[@]}" "$PG_BIN/pg_ctl" -D "$DATA" -o "-p $PORT -k /tmp -c listen_addresses=''" -l "$DATA/log" -w start >/dev/null
trap '"${RUN_AS[@]}" "$PG_BIN/pg_ctl" -D "$DATA" -m immediate stop >/dev/null 2>&1; rm -rf "$DATA"' EXIT
PSQL=("$PG_BIN/psql" -h /tmp -p "$PORT" -U postgres -d postgres -v ON_ERROR_STOP=1 -q -X)
"${PSQL[@]}" -f "$ROOT/scripts/db/supabase-shim.sql"
for f in "$ROOT"/supabase/migrations/*.sql; do "${PSQL[@]}" -f "$f"; done
"${PSQL[@]}" -f "$ROOT/supabase/seed.sql"
"${PSQL[@]}" <<'SQL'
update public.app_settings set value = '100000' where key = 'posting_rate_limit_per_minute';
update public.transaction_limits set daily_max_minor = 9000000000000, monthly_max_minor = 9000000000000;
insert into auth.users (id, email, email_confirmed_at) values ('11111111-1111-4111-8111-111111111111', 'stress@example.test', now());
select public.open_demo_wallets('11111111-1111-4111-8111-111111111111');
select public.post_demo_deposit('11111111-1111-4111-8111-111111111111', 'NGN', 100000000, 'stress-seed-0001');
-- Expected business refusals (replayed key for a different quote, insufficient funds) are counted,
-- anything else (deadlocks, constraint violations) aborts the run.
create table stress_outcomes (outcome text);
create function stress_step(k int, a int) returns void language plpgsql as $f$
declare u uuid := '11111111-1111-4111-8111-111111111111';
begin
  if a = 1 then
    perform public.post_demo_deposit(u, 'NGN', 1000, 'stress-dep-' || k);
  else
    perform public.execute_exchange(u, (public.create_exchange_quote(u, 'NGN', 'SAR', 20000)).id, 'stress-fx-' || k);
  end if;
  insert into stress_outcomes values ('posted or replayed');
exception when sqlstate 'P0001' then
  if sqlerrm like 'idempotency_conflict%' or sqlerrm like 'insufficient_funds%' then
    insert into stress_outcomes values (split_part(sqlerrm, ':', 1));
  else raise; end if;
end;
$f$;
SQL
cat > "$DATA/tx.sql" <<'SQL'
\set k random(1, 400)
\set a random(1, 3)
select stress_step(:k, :a);
SQL
chmod 644 "$DATA/tx.sql"
"${RUN_AS[@]}" "$PG_BIN/pgbench" -h /tmp -p "$PORT" -U postgres -n -c 8 -j 4 -t 150 -f "$DATA/tx.sql" postgres 2>&1 \
  | grep -E "number of (transactions actually processed|failed)|deadlock|ERROR" | sort | uniq -c | head
"${PSQL[@]}" -t -A <<'SQL'
select outcome || ': ' || count(*) from stress_outcomes group by outcome order by 1;
select 'journals: ' || count(*) from ledger.transactions;
select 'unbalanced journals: ' || count(*) from ledger.find_unbalanced_journals();
select 'balance mismatches: ' || count(*) from ledger.find_balance_mismatches();
select 'duplicate keys: ' || count(*) from (select user_id, idempotency_key from ledger.transactions group by 1, 2 having count(*) > 1) d;
select 'negative customer balances: ' || count(*) from ledger.account_balances b join ledger.accounts a on a.id = b.account_id
  where a.account_type = 'customer_wallet' and b.balance_minor < 0;
SQL
