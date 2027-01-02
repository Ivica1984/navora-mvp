-- HD-3b (PO brief docs/agents/briefs/HD-3b.md, approved 2026-11-30 03:05; founder FE-141 (2); ADR-237): the proposal
-- of /heim is stored by the database before it is shown, and «übernehmen» of a stored proposal writes the change log
-- from the difference itself.
--
-- New (no existing function changes; public.institution_apply_draft stays byte-identical, so the old app and the old
-- call keep working whatever the order of this migration and the Render deploy):
--   * table public.institution_draft_proposals: one stored proposal (solver, reason, class guard flag, missing grade
--     places per shift class as counts, the measured compute time in ms (AUT-271), the rows with the four keys only,
--     created_by/at, applied_by/at, diff counts).
--     RLS on and no grant to anon/authenticated, like every institution table; written only by the two commands below,
--     read only by the read function. No free text, no name.
--   * public.institution_record_draft_proposal: records a proposal (lead or planner of the home; LEAVE1-3; rows checked
--     as in apply plus «belongs to this home» and «inside the period»; idempotent on the proposal id; audit event).
--   * public.institution_draft_proposal: read-back for the screen (lead or planner; a proposal of another home answers
--     not_found; read only, no audit, as institution_draft_run_refusals).
--   * public.institution_apply_proposal: «übernehmen» of a stored proposal. Locks the proposal row, then calls the
--     unchanged public.institution_apply_draft with the proposal id as apply id (so every row passes every hard rule
--     and its locks exactly as today; no confirmation of a planning rule in the batch), then computes the difference
--     between the proposal rows and the sent rows per cell: kept, changed person, removed, added; refusals by the
--     database are counted apart (refused_unchanged, refused_hand). One audit event with the counts and the changed
--     cells (cell key and staff ids, the identity the per-row institution_assign_staff events already carry).
--   Only the newest proposal of a home and period (insert order `seq`) can be taken over; an older one answers
--   proposal_superseded and writes nothing, and the read-back names the newer one (HD-3b review 7267669143 (3)).
-- Concurrency: only institution_apply_proposal locks a proposal row, and it takes that lock before the person -> type ->
-- home -> cell order of institution_apply_draft, so no new lock cycle; a second tab waits on the proposal row and then
-- answers already_applied. A proposal is a reference for the difference only, never a fact: a forged proposal can make
-- the change count look smaller (known limit AUT-268, «Vorschlag laut App»), never place a row the database refuses.
-- Fixed, checkable rules plus mathematical optimization in the app; no AI. Synthetic simulation only.
-- Idempotent: create table/index if not exists, create or replace, revoke/grant repeatable. Way back: drop the three
-- functions and the table (no other object depends on them; the app falls back to the HD-3a render path).

create table if not exists public.institution_draft_proposals (
  id             uuid primary key,
  -- Insert order (HD-3b review 7267669143 (3)): the newest proposal of a home and period is the one with the highest seq.
  seq            bigint generated always as identity,
  institution_id uuid not null references public.institutions (id) on delete cascade,
  period_from    date not null,
  period_to      date not null,
  solver         text not null
                   constraint institution_draft_proposals_solver_check check (solver in ('optimizer', 'repair', 'greedy')),
  reason         text not null
                   constraint institution_draft_proposals_reason_check
                   check (reason in ('improved', 'no_improvement', 'work_limit', 'time_limit', 'violation', 'error',
                                     'base_invalid', 'class_worse')),
  class_held     boolean not null default false,
  class_missing  jsonb not null
                   constraint institution_draft_proposals_class_check check (jsonb_typeof(class_missing) = 'object'),
  proposal_rows  jsonb not null
                   constraint institution_draft_proposals_rows_check check (jsonb_typeof(proposal_rows) = 'array'),
  rows_count     integer not null
                   constraint institution_draft_proposals_count_check check (rows_count between 0 and 2000),
  compute_ms     integer not null
                   constraint institution_draft_proposals_ms_check check (compute_ms between 0 and 600000),
  created_by     uuid,
  created_at     timestamptz not null default private.now(),
  applied_by     uuid,
  applied_at     timestamptz,
  diff           jsonb,
  constraint institution_draft_proposals_period_check check (period_to >= period_from and period_to - period_from <= 30)
);
comment on table public.institution_draft_proposals is
  'HD-3b: one stored proposal of /heim (Optimierung, feste Regeln; no AI): solver, reason, class guard flag, missing '
  'grade places per shift class (counts), rows with four keys, applied time and difference counts. Reference for the '
  'change log only, never a planning fact. No free text, no name.';
create index if not exists institution_draft_proposals_by_inst on public.institution_draft_proposals (institution_id, created_at);
create index if not exists institution_draft_proposals_by_period
  on public.institution_draft_proposals (institution_id, period_from, period_to, seq);
alter table public.institution_draft_proposals enable row level security;
revoke all on public.institution_draft_proposals from public, anon, authenticated;

-- Whole-file re-creation from supabase/schema/functions (STAB-1); generated by scripts/fn-source.mjs.

-- public.institution_record_draft_proposal: canonical source (STAB-1). Generated by scripts/fn-source.mjs from the database; edit THIS file and
-- ship the whole file in a new migration (node scripts/fn-source.mjs migration public.institution_record_draft_proposal). No text patch.

-- public.institution_record_draft_proposal(p_institution_id uuid, p_proposal_id uuid, p_from date, p_to date, p_solver text, p_reason text, p_class_held boolean, p_rows jsonb, p_class_missing jsonb, p_compute_ms integer)
CREATE OR REPLACE FUNCTION public.institution_record_draft_proposal(p_institution_id uuid, p_proposal_id uuid, p_from date, p_to date, p_solver text, p_reason text, p_class_held boolean, p_rows jsonb, p_class_missing jsonb, p_compute_ms integer)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  r jsonb;
  n int;
  inserted int;
  v public.institution_draft_proposals;
  e record;
  uuid_re constant text := '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$';
begin
  perform private.assert_access_open();  -- LEAVE1-3
  if p_institution_id is null or not private.is_institution_member(p_institution_id, array['lead', 'planner']) then
    return jsonb_build_object('result', 'rejected');
  end if;
  -- HD-3b scope (1): the app computed the proposal once (POST) and records it here before it is shown, so a reload
  -- shows the same rows and the clock of the solver decides at most once. Every value is checked; nothing is free text.
  if p_proposal_id is null or p_from is null or p_to is null or p_to < p_from or p_to - p_from > 30
     or p_solver is null or p_solver not in ('optimizer', 'repair', 'greedy')
     or p_reason is null or p_reason not in ('improved', 'no_improvement', 'work_limit', 'time_limit', 'violation',
                                             'error', 'base_invalid', 'class_worse')
     or p_class_held is null or p_compute_ms is null or p_compute_ms < 0 or p_compute_ms > 600000 then
    return jsonb_build_object('result', 'invalid', 'problems', jsonb_build_array('proposal_not_valid'));
  end if;
  -- Missing grade places per shift class: an object of the known classes with whole numbers (counts only, no person).
  -- Nested checks: SQL does not promise the order of OR, and a cast of a non-number raises.
  if p_class_missing is null or jsonb_typeof(p_class_missing) <> 'object' then
    return jsonb_build_object('result', 'invalid', 'problems', jsonb_build_array('class_missing_not_valid'));
  end if;
  for e in select key, value from jsonb_each(p_class_missing) loop
    if e.key not in ('early', 'late', 'night', 'split', 'none') or jsonb_typeof(e.value) <> 'number' then
      return jsonb_build_object('result', 'invalid', 'problems', jsonb_build_array('class_missing_not_valid'));
    end if;
    if (e.value)::numeric <> trunc((e.value)::numeric) or (e.value)::numeric < 0 or (e.value)::numeric > 100000 then
      return jsonb_build_object('result', 'invalid', 'problems', jsonb_build_array('class_missing_not_valid'));
    end if;
  end loop;
  -- The rows: the same four keys and formats as institution_apply_draft; a proposal may be empty (nothing to fill).
  if p_rows is null or jsonb_typeof(p_rows) <> 'array' or jsonb_array_length(p_rows) > 2000 then
    return jsonb_build_object('result', 'invalid', 'problems', jsonb_build_array('rows_not_valid'));
  end if;
  n := jsonb_array_length(p_rows);
  for r in select x from jsonb_array_elements(p_rows) x loop
    if jsonb_typeof(r) <> 'object' then
      return jsonb_build_object('result', 'invalid', 'problems', jsonb_build_array('rows_not_valid'));
    end if;
    if exists (select 1 from jsonb_object_keys(r) k where k not in ('date', 'station_id', 'shift_type_id', 'staff_id'))
       or jsonb_typeof(r -> 'date') is distinct from 'string'
       or jsonb_typeof(r -> 'station_id') is distinct from 'string'
       or jsonb_typeof(r -> 'shift_type_id') is distinct from 'string'
       or jsonb_typeof(r -> 'staff_id') is distinct from 'string' then
      return jsonb_build_object('result', 'invalid', 'problems', jsonb_build_array('rows_not_valid'));
    end if;
    if (r ->> 'date') !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$' or (r ->> 'station_id') !~* uuid_re
       or (r ->> 'shift_type_id') !~* uuid_re or (r ->> 'staff_id') !~* uuid_re then
      return jsonb_build_object('result', 'invalid', 'problems', jsonb_build_array('rows_not_valid'));
    end if;
  end loop;
  begin
    perform (x ->> 'date')::date from jsonb_array_elements(p_rows) x;
  exception when invalid_datetime_format or datetime_field_overflow then
    return jsonb_build_object('result', 'invalid', 'problems', jsonb_build_array('rows_not_valid'));
  end;
  if (select count(distinct ((x ->> 'staff_id')::uuid, (x ->> 'date')::date, (x ->> 'shift_type_id')::uuid))
      from jsonb_array_elements(p_rows) x) <> n then
    return jsonb_build_object('result', 'invalid', 'problems', jsonb_build_array('duplicate_row'));
  end if;
  if exists (select 1 from jsonb_array_elements(p_rows) x
             where (x ->> 'date')::date < p_from or (x ->> 'date')::date > p_to) then
    return jsonb_build_object('result', 'invalid', 'problems', jsonb_build_array('outside_period'));
  end if;
  -- Every person, station and shift type belongs to this home, so the difference logged at «übernehmen» never names an
  -- id of another home.
  if exists (select 1 from jsonb_array_elements(p_rows) x
             where not exists (select 1 from public.institution_staff s
                               where s.id = (x ->> 'staff_id')::uuid and s.institution_id = p_institution_id)
                or not exists (select 1 from public.institution_stations st
                               where st.id = (x ->> 'station_id')::uuid and st.institution_id = p_institution_id)
                or not exists (select 1 from public.institution_shift_types t
                               where t.id = (x ->> 'shift_type_id')::uuid and t.institution_id = p_institution_id)) then
    return jsonb_build_object('result', 'invalid', 'problems', jsonb_build_array('not_found'));
  end if;
  -- Safe repeat (double click, network retry): one proposal id per click; a second call answers from the record.
  insert into public.institution_draft_proposals (id, institution_id, period_from, period_to, solver, reason, class_held,
                                                 class_missing, proposal_rows, rows_count, compute_ms, created_by)
    values (p_proposal_id, p_institution_id, p_from, p_to, p_solver, p_reason, p_class_held, p_class_missing, p_rows, n,
            p_compute_ms, (select auth.uid()))
    on conflict (id) do nothing;
  get diagnostics inserted = row_count;
  if inserted = 0 then
    select * into v from public.institution_draft_proposals where id = p_proposal_id;
    if v.institution_id is distinct from p_institution_id then
      return jsonb_build_object('result', 'invalid', 'problems', jsonb_build_array('proposal_id_used'));
    end if;
    return jsonb_build_object('result', 'ok', 'proposal_id', v.id, 'already_recorded', true);
  end if;
  perform private.institution_audit(p_institution_id, 'institution_record_draft_proposal', 'institution_draft_proposals',
    p_proposal_id, jsonb_build_object('provenance', 'optimizer_rules', 'solver', p_solver, 'reason', p_reason,
                                      'class_held', p_class_held, 'rows', n, 'period_from', p_from, 'period_to', p_to));
  return jsonb_build_object('result', 'ok', 'proposal_id', p_proposal_id);
end $function$;

revoke all on function public.institution_record_draft_proposal(p_institution_id uuid, p_proposal_id uuid, p_from date, p_to date, p_solver text, p_reason text, p_class_held boolean, p_rows jsonb, p_class_missing jsonb, p_compute_ms integer) from public, anon, authenticated, service_role;
grant execute on function public.institution_record_draft_proposal(p_institution_id uuid, p_proposal_id uuid, p_from date, p_to date, p_solver text, p_reason text, p_class_held boolean, p_rows jsonb, p_class_missing jsonb, p_compute_ms integer) to authenticated;
grant execute on function public.institution_record_draft_proposal(p_institution_id uuid, p_proposal_id uuid, p_from date, p_to date, p_solver text, p_reason text, p_class_held boolean, p_rows jsonb, p_class_missing jsonb, p_compute_ms integer) to service_role;

-- public.institution_draft_proposal: canonical source (STAB-1). Generated by scripts/fn-source.mjs from the database; edit THIS file and
-- ship the whole file in a new migration (node scripts/fn-source.mjs migration public.institution_draft_proposal). No text patch.

-- public.institution_draft_proposal(p_institution_id uuid, p_proposal_id uuid)
CREATE OR REPLACE FUNCTION public.institution_draft_proposal(p_institution_id uuid, p_proposal_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v public.institution_draft_proposals;
begin
  -- HD-3b scope (1): the screen reads the stored proposal back instead of computing it again (same rows on every
  -- view). A member of the home (lead, planner) reads only a proposal of this home; LEAVE1-3 through the membership
  -- check (an ended access is nobody's member). Read only, no audit (as institution_draft_run_refusals).
  if p_institution_id is null or p_proposal_id is null
     or not private.is_institution_member(p_institution_id, array['lead', 'planner']) then
    return jsonb_build_object('result', 'rejected');
  end if;
  select * into v from public.institution_draft_proposals where id = p_proposal_id and institution_id = p_institution_id;
  if v.id is null then
    return jsonb_build_object('result', 'not_found');
  end if;
  return jsonb_build_object('result', 'ok', 'proposal_id', v.id, 'from', v.period_from, 'to', v.period_to,
    'solver', v.solver, 'reason', v.reason, 'class_held', v.class_held, 'class_missing', v.class_missing,
    'applied', v.applied_at is not null, 'diff', v.diff, 'compute_ms', v.compute_ms,
    -- HD-3b review 7267669143 (3): a newer proposal of the same home and period replaces this one for «übernehmen».
    'newer_proposal_id', (select n.id from public.institution_draft_proposals n
                           where n.institution_id = p_institution_id and n.period_from = v.period_from
                             and n.period_to = v.period_to and n.seq > v.seq
                           order by n.seq desc limit 1),
    'rows', coalesce((select jsonb_agg(jsonb_build_object('date', x ->> 'date', 'station_id', x ->> 'station_id',
                                                         'shift_type_id', x ->> 'shift_type_id', 'staff_id', x ->> 'staff_id')
                                       order by x ->> 'date', x ->> 'station_id', x ->> 'shift_type_id', x ->> 'staff_id')
                      from jsonb_array_elements(v.proposal_rows) x), '[]'::jsonb));
end $function$;

revoke all on function public.institution_draft_proposal(p_institution_id uuid, p_proposal_id uuid) from public, anon, authenticated, service_role;
grant execute on function public.institution_draft_proposal(p_institution_id uuid, p_proposal_id uuid) to authenticated;
grant execute on function public.institution_draft_proposal(p_institution_id uuid, p_proposal_id uuid) to service_role;

-- public.institution_apply_proposal: canonical source (STAB-1). Generated by scripts/fn-source.mjs from the database; edit THIS file and
-- ship the whole file in a new migration (node scripts/fn-source.mjs migration public.institution_apply_proposal). No text patch.

-- public.institution_apply_proposal(p_institution_id uuid, p_proposal_id uuid, p_rows jsonb)
CREATE OR REPLACE FUNCTION public.institution_apply_proposal(p_institution_id uuid, p_proposal_id uuid, p_rows jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v public.institution_draft_proposals;
  v_run public.institution_draft_runs;
  res jsonb;
  v_diff jsonb;
  v_cells jsonb;
begin
  perform private.assert_access_open();  -- LEAVE1-3
  if p_institution_id is null or not private.is_institution_member(p_institution_id, array['lead', 'planner']) then
    return jsonb_build_object('result', 'rejected');
  end if;
  if p_proposal_id is null then
    return jsonb_build_object('result', 'invalid', 'problems', jsonb_build_array('proposal_not_found'));
  end if;
  -- HD-3b scope (4): lock the proposal first. Only this command locks a proposal row, and it does so before the person
  -- -> type -> home -> cell order of institution_apply_draft, so there is no new lock cycle. A second tab waits here
  -- and then answers already_applied below; nothing is written twice.
  select * into v from public.institution_draft_proposals
    where id = p_proposal_id and institution_id = p_institution_id
    for update;
  if v.id is null then
    return jsonb_build_object('result', 'invalid', 'problems', jsonb_build_array('proposal_not_found'));
  end if;
  if v.applied_at is not null then
    select * into v_run from public.institution_draft_runs where id = v.id and institution_id = p_institution_id;
    return jsonb_build_object('result', 'already_applied', 'apply_id', v.id, 'applied', coalesce(v_run.rows_applied, 0),
                              'refused', coalesce(v_run.refused, '[]'::jsonb), 'diff', v.diff);
  end if;
  -- HD-3b review 7267669143 (3): only the newest proposal of a home and period can be taken over. An older one (another
  -- tab, the browser history, a second lead) is refused before anything is written, so the change log never compares
  -- with an outdated reference. A retry of an applied proposal still answers already_applied above. The order is the
  -- insert sequence, not the clock (two proposals of one transaction keep their order).
  if exists (select 1 from public.institution_draft_proposals n
             where n.institution_id = p_institution_id and n.period_from = v.period_from and n.period_to = v.period_to
               and n.seq > v.seq) then
    return jsonb_build_object('result', 'invalid', 'problems', jsonb_build_array('proposal_superseded'));
  end if;
  -- Hand changes stay inside the proposal's period (text compare of ISO dates; a malformed row is refused by
  -- institution_apply_draft below, which checks every format before it writes anything).
  if jsonb_typeof(p_rows) = 'array'
     and exists (select 1 from jsonb_array_elements(p_rows) x
                 where jsonb_typeof(x) = 'object' and jsonb_typeof(x -> 'date') = 'string'
                   and ((x ->> 'date') < v.period_from::text or (x ->> 'date') > v.period_to::text)) then
    return jsonb_build_object('result', 'invalid', 'problems', jsonb_build_array('outside_proposal'));
  end if;
  -- The database decides every row exactly as for a draft without a stored proposal: the unchanged command, with the
  -- proposal id as apply id (every block and rule, its locks, the role check after the person lock, the weekly target,
  -- pensum_missing, no confirmation of a planning rule, `already_applied` on the run id).
  res := public.institution_apply_draft(p_institution_id, v.id, p_rows);
  if res ->> 'result' not in ('ok', 'already_applied') then
    return res;
  end if;
  if res ->> 'result' = 'already_applied' then
    -- The run id was used without this command (direct call of institution_apply_draft with the proposal id): the
    -- proposal is closed, the difference is unknown and stays null.
    update public.institution_draft_proposals set applied_at = private.now(), applied_by = (select auth.uid())
     where id = v.id;
    return res || jsonb_build_object('diff', null);
  end if;
  -- The difference per cell between the proposal rows and the sent rows (HD-3b scope (4); aia on #1962: from the
  -- difference, no free text per change). In a cell, a proposed person not sent and a sent person not proposed pair up
  -- as one changed row; the rest are removed or added rows. Refusals by the database are counted apart.
  with p as (select distinct x ->> 'date' as d, lower(x ->> 'station_id') as st, lower(x ->> 'shift_type_id') as t,
                        lower(x ->> 'staff_id') as s
               from jsonb_array_elements(v.proposal_rows) x),
       a as (select distinct x ->> 'date' as d, lower(x ->> 'station_id') as st, lower(x ->> 'shift_type_id') as t,
                        lower(x ->> 'staff_id') as s
               from jsonb_array_elements(p_rows) x),
       ref as (select distinct x ->> 'date' as d, lower(x ->> 'station_id') as st, lower(x ->> 'shift_type_id') as t,
                        lower(x ->> 'staff_id') as s
                 from jsonb_array_elements(res -> 'refused') x),
       po as (select * from p except select * from a),
       ao as (select * from a except select * from p),
       c as (select k.d, k.st, k.t,
                    (select count(*) from po where (po.d, po.st, po.t) = (k.d, k.st, k.t))::int as np,
                    (select count(*) from ao where (ao.d, ao.st, ao.t) = (k.d, k.st, k.t))::int as na
               from (select d, st, t from po union select d, st, t from ao) k)
  select jsonb_build_object(
           'kept', (select count(*) from (select * from p intersect select * from a) q)::int,
           'changed', coalesce((select sum(least(np, na)) from c), 0)::int,
           'removed', coalesce((select sum(np - least(np, na)) from c), 0)::int,
           'added', coalesce((select sum(na - least(np, na)) from c), 0)::int,
           'refused_unchanged', (select count(*) from (select * from ref intersect select * from p) q)::int,
           'refused_hand', (select count(*) from (select * from ref except select * from p) q)::int),
         coalesce((select jsonb_agg(jsonb_build_object('date', c.d, 'station_id', c.st, 'shift_type_id', c.t,
                     'proposed', coalesce((select jsonb_agg(po.s order by po.s) from po
                                           where (po.d, po.st, po.t) = (c.d, c.st, c.t)), '[]'::jsonb),
                     'applied', coalesce((select jsonb_agg(ao.s order by ao.s) from ao
                                          where (ao.d, ao.st, ao.t) = (c.d, c.st, c.t)), '[]'::jsonb))
                   order by c.d, c.st, c.t) from c), '[]'::jsonb)
    into v_diff, v_cells;
  update public.institution_draft_proposals set applied_at = private.now(), applied_by = (select auth.uid()), diff = v_diff
   where id = v.id;
  -- One audit event for the proposal: counts and the changed cells (cell key and staff ids, the identity the per-row
  -- institution_assign_staff events already carry). No free text, no grouping by person.
  perform private.institution_audit(p_institution_id, 'institution_apply_proposal', 'institution_draft_proposals', v.id,
    v_diff || jsonb_build_object('provenance', 'optimizer_rules', 'solver', v.solver, 'reason', v.reason,
                            'class_held', v.class_held, 'changed_cells', v_cells));
  return res || jsonb_build_object('diff', v_diff);
end $function$;

revoke all on function public.institution_apply_proposal(p_institution_id uuid, p_proposal_id uuid, p_rows jsonb) from public, anon, authenticated, service_role;
grant execute on function public.institution_apply_proposal(p_institution_id uuid, p_proposal_id uuid, p_rows jsonb) to authenticated;
grant execute on function public.institution_apply_proposal(p_institution_id uuid, p_proposal_id uuid, p_rows jsonb) to service_role;
