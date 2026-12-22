#!/usr/bin/env bash
# AUT-434b red probe (aia review 216, named by po 2026-12-22 20:39; not placed, do not merge).
# Two carers open /field at the same moment: each page load calls public.sync_cover_offers(), which inserts
# «offered» for a visit open for cover when no «offered» row exists since the last withdrawal. The guard is a
# `not exists` only (no unique index since migration …000029, which dropped cover_events_once so a visit can be
# offered again after a withdrawal). Under READ COMMITTED the second session does not see the first one's
# uncommitted row, and nothing makes it wait, so both insert.
# Expected (desired) behaviour: exactly one «offered» row per offer round. On the base this probe is RED (2 rows).
# Uses two psql processes, as cover-accept.sh does (pgTAP cannot open a second session on Supabase).
# Commits its own fixture rows (fixed ids) and removes them again. Synthetic seed only. Usage: DB_URL=... cover-offer-once.sh
set -euo pipefail
DB_URL="${DB_URL:-postgresql://postgres:postgres@127.0.0.1:54322/postgres}"
VISIT=ae000000-0000-4000-8000-00000000000b
ORG=00000000-0000-4000-b000-000000000011
U1=00000000-0000-4000-a000-000000000901
U2=00000000-0000-4000-a000-000000000904
psql_q() { psql "$DB_URL" -X -q -v ON_ERROR_STOP=1 "$@"; }

# Turning cover on may also offer other synthetic seed visits of the org that are in the window; every cover event
# the probe causes is removed again (seq above the watermark read before the first write).
WATERMARK=$(psql "$DB_URL" -X -At -c "select coalesce(max(seq), 0) from public.cover_events")
cleanup() {
  psql_q <<SQL
set session_replication_role = replica;
delete from public.cover_events where visit_id = '$VISIT' or seq > $WATERMARK;
delete from public.audit_events where entity_id = '$VISIT';
delete from public.care_visits where id = '$VISIT';
delete from public.cover_settings where organization_id = '$ORG';
SQL
}
trap cleanup EXIT
cleanup

# A visit of team 101 in the offer window (10 h ahead; offer lead 24 h, fallback lead 4 h), nobody responsible.
psql_q <<SQL
insert into public.cover_settings (organization_id, offer_lead_hours, fallback_lead_hours, cover_enabled) values ('$ORG', 24, 4, true);
insert into public.care_visits (organization_id, id, case_id, team_id, visit_date, time_start, services_provided, billable, status, planned_minutes_a)
values ('$ORG', '$VISIT', '00000000-0000-4000-a000-000000000208', '00000000-0000-4000-a000-000000000101',
        ((now() + interval '10 hours') at time zone 'Europe/Zurich')::date,
        date_trunc('minute', ((now() + interval '10 hours') at time zone 'Europe/Zurich'))::time, array['Grundpflege'], false, 'planned', 30);
SQL

open_visit() {  # is the fixture visit open for cover in that org right now?
  psql "$DB_URL" -X -At -c "select count(*) from private.cover_open_visits('$ORG') v where v.id = '$VISIT'"
}
[ "$(open_visit)" = "1" ] || { echo "not ok - fixture: visit is not open for cover"; exit 1; }

field_open() {  # $1 user, $2 seconds to hold the transaction after the sync (the page's read work)
  psql "$DB_URL" -X -q -At -v ON_ERROR_STOP=1 <<SQL
begin;
select set_config('request.jwt.claims', '{"sub":"$1","role":"authenticated"}', true);
set local role authenticated;
select public.sync_cover_offers();
select pg_sleep($2);
commit;
SQL
}
tmp=$(mktemp -d)
field_open "$U1" 1.5 > "$tmp/a" &
sleep 0.4   # the second open starts while the first one's transaction is still open
field_open "$U2" 0.1 > "$tmp/b" &
wait
offered=$(psql "$DB_URL" -X -At -c "select count(*) from public.cover_events where visit_id = '$VISIT' and kind = 'offered'")
echo "rows inserted per session: $(cat "$tmp/a" "$tmp/b" | grep -E '^[0-9]+$' | tr '\n' ' '); offered rows for one visit: $offered"
if [ "$offered" = "1" ]; then
  echo "ok - two parallel /field opens record one «offered» row"
else
  echo "not ok - two parallel /field opens record $offered «offered» rows for one offer round (expected 1)"; exit 1
fi
