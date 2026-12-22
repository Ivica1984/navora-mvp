#!/usr/bin/env bash
# COVER-OFFER-ONCE (AUT-434b, aia review 216; founder order #2933; migration 0243). Red first on the base (probe #2932).
# Two carers open /field at the same moment: each page load calls public.sync_cover_offers(), which inserts «offered» for
# a visit open for cover when no «offered» row exists since the last withdrawal. The guard is a `not exists` only (no
# unique index since migration …000029), so under READ COMMITTED both sessions inserted. Since 0243 a non-blocking
# per-organisation try-lock lets one sync record and the other return 0.
#   case 1: two parallel /field opens record exactly one «offered» row (red on the base: 2).
#   case 2: an acceptance while a /field sync holds the lock does not wait and wins; still one «offered» row.
#   case 3: a hand-back (withdraw_cover) while a /field sync holds the lock does not wait; the next sync records the new
#           round's offer exactly once (two «offered» rows in all, one per round).
# Uses two psql processes, as cover-accept.sh does (pgTAP cannot open a second session on Supabase).
# Commits its own fixture rows (fixed ids) and removes them again. Synthetic seed only. Usage: DB_URL=... cover-offer-once.sh
set -euo pipefail
DB_URL="${DB_URL:-postgresql://postgres:postgres@127.0.0.1:54322/postgres}"
VISIT=ae000000-0000-4000-8000-00000000000b
ORG=00000000-0000-4000-b000-000000000011
U1=00000000-0000-4000-a000-000000000901
U2=00000000-0000-4000-a000-000000000904
K_ACCEPT=ae000000-0000-4000-8000-000000000011
K_WITHDRAW=ae000000-0000-4000-8000-000000000012
psql_q() { psql "$DB_URL" -X -q -v ON_ERROR_STOP=1 "$@"; }
count() { psql "$DB_URL" -X -At -c "$1"; }

# Turning cover on may also offer other synthetic seed visits of the org that are in the window; every cover event
# the check causes is removed again (seq above the watermark read before the first write).
WATERMARK=$(count "select coalesce(max(seq), 0) from public.cover_events")
cleanup() {
  psql_q <<SQL
set session_replication_role = replica;
delete from public.cover_events where visit_id = '$VISIT' or seq > $WATERMARK;
delete from public.visit_plan_changes where visit_id = '$VISIT';
delete from public.audit_events where entity_id = '$VISIT' or idempotency_key in ('$K_ACCEPT', '$K_WITHDRAW');
delete from public.care_visits where id = '$VISIT';
delete from public.cover_settings where organization_id = '$ORG';
delete from public.team_memberships where team_id = '00000000-0000-4000-a000-000000000102' and user_id = '$U2';
SQL
}
trap cleanup EXIT
cleanup

# A visit of team 101 in the offer window (10 h ahead; offer lead 24 h, fallback lead 4 h), nobody responsible.
# U2 is a registered nurse of team 102 (same region), so she may accept it (as in cover-accept.sh).
psql_q <<SQL
insert into public.cover_settings (organization_id, offer_lead_hours, fallback_lead_hours, cover_enabled) values ('$ORG', 24, 4, true);
insert into public.team_memberships (team_id, user_id, qualification) values ('00000000-0000-4000-a000-000000000102', '$U2', 'registered_nurse');
insert into public.care_visits (organization_id, id, case_id, team_id, visit_date, time_start, services_provided, billable, status, planned_minutes_a)
values ('$ORG', '$VISIT', '00000000-0000-4000-a000-000000000208', '00000000-0000-4000-a000-000000000101',
        ((now() + interval '10 hours') at time zone 'Europe/Zurich')::date,
        date_trunc('minute', ((now() + interval '10 hours') at time zone 'Europe/Zurich'))::time, array['Grundpflege'], false, 'planned', 30);
SQL
[ "$(count "select count(*) from private.cover_open_visits('$ORG') v where v.id = '$VISIT'")" = "1" ] \
  || { echo "not ok - fixture: visit is not open for cover"; exit 1; }

offered() { count "select count(*) from public.cover_events where visit_id = '$VISIT' and kind = 'offered'"; }
as_user() {  # $1 user, $2 statement, $3 seconds to hold the transaction afterwards (the page's read work)
  psql "$DB_URL" -X -q -At -v ON_ERROR_STOP=1 <<SQL
begin;
select set_config('request.jwt.claims', '{"sub":"$1","role":"authenticated"}', true);
set local role authenticated;
$2;
select pg_sleep($3);
commit;
SQL
}
timed() {  # $1 file; runs the rest, writes «<seconds> <last line>» to $1
  local f=$1; shift
  local t0; t0=$(date +%s.%N)
  local out; out=$("$@" | grep -v '^$' | tail -1)
  echo "$(awk -v a="$(date +%s.%N)" -v b="$t0" 'BEGIN { printf "%.3f", a - b }') $out" > "$f"
}
fail=0
tmp=$(mktemp -d)

# Case 1 ---------------------------------------------------------------------------------------------------------
as_user "$U1" "select public.sync_cover_offers()" 1.5 > "$tmp/a" &
sleep 0.4   # the second open starts while the first one's transaction is still open
as_user "$U2" "select public.sync_cover_offers()" 0.1 > "$tmp/b" &
wait
n=$(offered)
echo "case 1: rows inserted per session: $(cat "$tmp/a" "$tmp/b" | grep -E '^[0-9]+$' | tr '\n' ' '); offered rows for one visit: $n"
if [ "$n" = "1" ]; then echo "ok - two parallel /field opens record one «offered» row"
else echo "not ok - two parallel /field opens record $n «offered» rows for one offer round (expected 1)"; fail=1; fi

# Case 2 ---------------------------------------------------------------------------------------------------------
as_user "$U1" "select public.sync_cover_offers()" 2.0 > /dev/null &
sleep 0.4
timed "$tmp/c" as_user "$U2" "select public.accept_cover('$VISIT', '$K_ACCEPT')" 0
wait
read -r secs res < "$tmp/c"
acc=$(count "select count(*) from public.cover_events where visit_id = '$VISIT' and kind = 'accepted'")
n=$(offered)
echo "case 2: accept_cover → $res in ${secs}s while a sync held the lock; accepted events: $acc; offered rows: $n"
if [ "$res" = "ok" ] && [ "$acc" = "1" ] && [ "$n" = "1" ] && awk -v s="$secs" 'BEGIN { exit !(s < 1.2) }'; then
  echo "ok - an acceptance during a /field sync does not wait and is recorded once"
else echo "not ok - acceptance during a /field sync (expected ok, < 1.2 s, 1 accepted, 1 offered)"; fail=1; fi

# Case 3 ---------------------------------------------------------------------------------------------------------
as_user "$U1" "select public.sync_cover_offers()" 2.0 > /dev/null &
sleep 0.4
timed "$tmp/d" as_user "$U2" "select public.withdraw_cover('$VISIT', 'Synthetischer Test: zurückgegeben', '$K_WITHDRAW')" 0
wait
read -r secs res < "$tmp/d"
as_user "$U1" "select public.sync_cover_offers()" 0 > /dev/null   # the next /field open
as_user "$U2" "select public.sync_cover_offers()" 0 > /dev/null   # and one more: nothing new
n=$(offered)
echo "case 3: withdraw_cover → $res in ${secs}s while a sync held the lock; offered rows after two later syncs: $n"
if [ "$res" = "ok" ] && [ "$n" = "2" ] && awk -v s="$secs" 'BEGIN { exit !(s < 1.2) }'; then
  echo "ok - a hand-back during a /field sync does not wait; the new round is offered once"
else echo "not ok - hand-back during a /field sync (expected ok, < 1.2 s, 2 offered rows: one per round)"; fail=1; fi

exit $fail
