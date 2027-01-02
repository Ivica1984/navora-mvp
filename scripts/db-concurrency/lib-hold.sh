# READINESS-LOCK (ADR-285): two real sessions without a timing guess. Sourced by db-concurrency scripts; needs DB_URL and $tmp.
# Session A runs its statement and then holds its transaction open until it SEES session B (pg_stat_activity, by
# application_name) either waiting on a lock or finished with its statement; only then A commits. So B always runs while
# A's write is uncommitted, and A never commits before B reached its first conflicting lock. The superuser of the test
# database reads pg_stat_activity (both reset their role first). B, once done, stays visible until A has committed, so A
# can not miss a fast B. Fail-closed: a hold that never sees the other session is an error.
#
#   hold_both "<A statement>" <member|intake|owner> "<B statement>" <member|intake|owner> <tag>  → «A value | B value»
# The caller sets HOLD_MEMBER and HOLD_INTAKE (user ids). <tag> keeps parallel scripts apart.

hold_who() {
  case "$1" in
    member) echo "set local request.jwt.claims to '{\"sub\":\"$HOLD_MEMBER\",\"role\":\"authenticated\"}'; set local role authenticated;" ;;
    intake) echo "set local request.jwt.claims to '{\"sub\":\"$HOLD_INTAKE\",\"role\":\"authenticated\"}'; set local role authenticated;" ;;
    owner)  echo "" ;;
    *) echo "hold_who: unknown «$1»" >&2; return 1 ;;
  esac
}

hold_both() {
  local a_stmt="$1" a_who b_stmt="$3" b_who tag="$5" i n
  a_who=$(hold_who "$2"); b_who=$(hold_who "$4")
  psql "$DB_URL" -X -q -At -v ON_ERROR_STOP=1 > "$tmp/hold_a" 2>&1 <<SQL &
begin;
set application_name = '${tag}_a';
$a_who
$a_stmt;
reset role;
set application_name = '${tag}_a_hold';
do \$\$
declare t0 timestamptz := clock_timestamp();
begin
  loop
    perform pg_stat_clear_snapshot();   -- pg_stat_activity is cached per transaction otherwise
    exit when exists (select 1 from pg_stat_activity where application_name = '${tag}_b_done')
           or exists (select 1 from pg_stat_activity where application_name = '${tag}_b' and wait_event_type = 'Lock');
    if clock_timestamp() - t0 > interval '30 seconds' then raise exception 'hold: session B was never seen'; end if;
    perform pg_sleep(0.02);
  end loop;
end
\$\$;
commit;
SQL
  local apid=$!
  n=0
  until [ "$(psql "$DB_URL" -X -At -c "select count(*) from pg_stat_activity where application_name = '${tag}_a_hold'")" = "1" ]; do
    if ! kill -0 "$apid" 2>/dev/null; then break; fi   # A ended early (an error): B still runs, the output shows A's error
    n=$((n + 1)); if [ "$n" -gt 1500 ]; then echo "hold: session A never reached its hold" > "$tmp/hold_b"; break; fi
    sleep 0.02
  done
  psql "$DB_URL" -X -q -At -v ON_ERROR_STOP=1 > "$tmp/hold_b" 2>&1 <<SQL || true
begin;
set application_name = '${tag}_b';
$b_who
$b_stmt;
reset role;
set application_name = '${tag}_b_done';
do \$\$
declare t0 timestamptz := clock_timestamp();
begin
  loop   -- stay visible as «done» until A has seen it and committed (A's hold ends), so A never misses B
    perform pg_stat_clear_snapshot();
    exit when not exists (select 1 from pg_stat_activity where application_name = '${tag}_a_hold');
    if clock_timestamp() - t0 > interval '30 seconds' then raise exception 'hold: session A never ended'; end if;
    perform pg_sleep(0.02);
  end loop;
end
\$\$;
commit;
SQL
  wait "$apid" || true
  # The first non-empty line is the statement's value or its error; any later error (the hold itself) is reported too.
  local va vb
  va=$(grep -v '^$' "$tmp/hold_a" | head -1); vb=$(grep -v '^$' "$tmp/hold_b" | head -1)
  if grep -q 'hold: session B was never seen' "$tmp/hold_a"; then va="$va (hold: B never seen)"; fi
  if grep -q 'hold: session A never ended' "$tmp/hold_b"; then vb="$vb (hold: A never ended)"; fi
  echo "$va | $vb"
}
