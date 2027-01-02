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
#   case 4 (K3 of po, 2026-12-23): while an open transaction holds organisation A's lock, one run of the 10-minute job
#           (private.sync_all_cover_events, as the cron runs it) returns without error and without waiting, records
#           nothing for A and still records organisation B's offer; once the lock is gone, the next run records A's.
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
VISIT_A2=ae000000-0000-4000-8000-00000000000c   # case 4: a second open visit of organisation A, not yet offered
VISIT_B=ae000000-0000-4000-8000-00000000000d    # case 4: an open visit of organisation B (team 151, case 251)
ORG_B=00000000-0000-4000-b000-000000000012
psql_q() { psql "$DB_URL" -X -q -v ON_ERROR_STOP=1 "$@"; }
count() { psql "$DB_URL" -X -At -c "$1"; }

# Turning cover on may also offer other synthetic seed visits of the org that are in the window; every cover event
# the check causes is removed again (seq above the watermark read before the first write).
WATERMARK=$(count "select coalesce(max(seq), 0) from public.cover_events")
cleanup() {
  psql_q <<SQL
set session_replication_role = replica;
delete from public.cover_events where visit_id in ('$VISIT', '$VISIT_A2', '$VISIT_B') or seq > $WATERMARK;
delete from public.visit_plan_changes where visit_id in ('$VISIT', '$VISIT_A2', '$VISIT_B');
delete from public.audit_events where entity_id in ('$VISIT', '$VISIT_A2', '$VISIT_B') or idempotency_key in ('$K_ACCEPT', '$K_WITHDRAW');
delete from public.care_visits where id in ('$VISIT', '$VISIT_A2', '$VISIT_B');
delete from public.cover_settings where organization_id in ('$ORG', '$ORG_B');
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

# Case 4 (K3) -------------------------------------------------------------------------------------------------------
# Organisation B gets cover on and one open visit; organisation A gets a second open visit that is not yet offered.
psql_q <<SQL
insert into public.cover_settings (organization_id, offer_lead_hours, fallback_lead_hours, cover_enabled) values ('$ORG_B', 24, 4, true);
insert into public.care_visits (organization_id, id, case_id, team_id, visit_date, time_start, services_provided, billable, status, planned_minutes_a)
values ('$ORG', '$VISIT_A2', '00000000-0000-4000-a000-000000000208', '00000000-0000-4000-a000-000000000101',
        ((now() + interval '11 hours') at time zone 'Europe/Zurich')::date,
        date_trunc('minute', ((now() + interval '11 hours') at time zone 'Europe/Zurich'))::time, array['Grundpflege'], false, 'planned', 30),
       ('$ORG_B', '$VISIT_B', '00000000-0000-4000-a000-000000000251', '00000000-0000-4000-a000-000000000151',
        ((now() + interval '10 hours') at time zone 'Europe/Zurich')::date,
        date_trunc('minute', ((now() + interval '10 hours') at time zone 'Europe/Zurich'))::time, array['Grundpflege'], false, 'planned', 30);
SQL
[ "$(count "select count(*) from private.cover_open_visits('$ORG') v where v.id = '$VISIT_A2'")" = "1" ] \
  && [ "$(count "select count(*) from private.cover_open_visits('$ORG_B') v where v.id = '$VISIT_B'")" = "1" ] \
  || { echo "not ok - fixture (case 4): a visit is not open for cover"; exit 1; }
offered_v() { count "select count(*) from public.cover_events where visit_id = '$1' and kind = 'offered'"; }
# An open transaction holds organisation A's lock (the same key as the function) for 2 s.
psql "$DB_URL" -X -q -At -v ON_ERROR_STOP=1 > /dev/null <<SQL &
begin;
select pg_advisory_xact_lock(hashtext('navora.cover1'), hashtext('$ORG'::uuid::text));
select pg_sleep(2.0);
commit;
SQL
holder=$!
sleep 0.4
# The job as the cron runs it (cron.schedule … 'select private.sync_all_cover_events()', database owner).
# Its return value is the sum over all organisations; the events it writes are read per organisation (seq above
# this mark), so the evidence line reads the same at any hour: B's share may include synthetic seed visits of B
# that happen to be in the offer window, A's share must be 0 for every visit of A, not only VISIT_A2.
job_seq=$(count "select coalesce(max(seq), 0) from public.cover_events")
t0=$(date +%s.%N)
job_out=$(psql "$DB_URL" -X -q -At -v ON_ERROR_STOP=1 -c "select private.sync_all_cover_events()" 2>&1) && job_rc=0 || job_rc=$?
secs=$(awk -v a="$(date +%s.%N)" -v b="$t0" 'BEGIN { printf "%.3f", a - b }')
a_held=$(offered_v "$VISIT_A2"); b_held=$(offered_v "$VISIT_B")
a_job=$(count "select count(*) from public.cover_events where seq > $job_seq and organization_id = '$ORG'")
b_job=$(count "select count(*) from public.cover_events where seq > $job_seq and organization_id = '$ORG_B'")
other_job=$(count "select count(*) from public.cover_events where seq > $job_seq and organization_id not in ('$ORG', '$ORG_B')")
wait "$holder"
psql_q -c "select private.sync_all_cover_events()" > /dev/null   # the next run, lock gone
a_after=$(offered_v "$VISIT_A2"); b_after=$(offered_v "$VISIT_B")
echo "case 4: job exit $job_rc in ${secs}s while A's lock was held (sum over organisations: $job_out; events by organisation A/B/other: $a_job/$b_job/$other_job); offered A2/B during: $a_held/$b_held; after the next run: $a_after/$b_after"
if [ "$job_rc" = "0" ] && [ "$a_held" = "0" ] && [ "$a_job" = "0" ] && [ "$b_held" = "1" ] && [ "$b_job" -ge 1 ] && [ "$a_after" = "1" ] && [ "$b_after" = "1" ] \
   && awk -v s="$secs" 'BEGIN { exit !(s < 1.2) }'; then
  echo "ok - with A's lock held the 10-minute job does not wait or fail, records 0 for A and still records B; the next run records A once"
else echo "not ok - job with A's lock held (expected exit 0, < 1.2 s, no event of A during, A2 0 then 1, B 1 then 1)"; fail=1; fi

exit $fail
