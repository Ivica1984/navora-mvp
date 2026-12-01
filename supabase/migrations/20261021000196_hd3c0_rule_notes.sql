-- HD-3c-0 (PO brief docs/agents/briefs/HD-3c-0.md, approved 2026-11-30 11:39; contract eng #1994 7276738989; ADR-239):
-- the Heimleitung writes a rule in her own words beside the existing form. Only the confirmed FORM rule acts on the
-- planner; the text stays beside it as the source. A text that cannot be put into the fields is marked «nicht als Regel
-- abbildbar» and stays visible with «Der Plan beachtet diese Punkte nicht.».
--
-- New (no existing function changes; institution_set_staffing_rule and institution_set_staff_wishes stay byte-identical
-- and are only called):
--   * table public.institution_rule_notes: text (1-500 characters), optional station and shift type, status
--     draft / confirmed / not_mappable, target (staffing_rule / staff_wish), snapshot of exactly what was written,
--     create_key (one key per intent, unique per home), created and decided by/at.
--     RLS on and no grant to anon/authenticated, like every institution table; written only by the commands below,
--     read only by the read function. No planner, draft, verify or apply function reads it (pgTAP 195 catalogue check).
--   * public.institution_add_rule_note: lead or planner; LEAVE1-3; idempotent on (home, key): a retry answers duplicate.
--   * public.institution_confirm_rule_note_staffing: lead; locks the note, a confirmed note answers duplicate whatever
--     the key (a retry with a new key cannot apply twice, CGR-303 lesson); calls the unchanged
--     institution_set_staffing_rule and marks the note confirmed only on its ok, in the same transaction. Any other
--     answer is passed back and the note stays draft: no confirmed note without a written rule.
--   * public.institution_confirm_rule_note_wish: lead or planner; same pattern; adds one entry to the person's set
--     through the unchanged institution_set_staff_wishes (its checks refuse a conflict or an invalid value).
--   * public.institution_mark_rule_note_not_mappable: lead or planner; draft -> not_mappable.
--   * public.institution_delete_rule_note: lead or planner; deletes the note row (the rule it confirmed stays
--     unchanged); audit rows stay (append-only, no foreign key to the note).
--   * public.institution_rule_notes: read for the screen (lead or planner; no audit, like institution_draft_proposal);
--     `effective` is computed live: true only for a confirmed note whose current rule row or wish equals the snapshot.
-- Audit: one institution_audit_events row per add, confirm, mark and delete; it never copies the free text (status,
-- length, target and the written values only), so a deleted note leaves no copy of the text.
-- Concurrency: every note command takes the membership check first, then the note row lock (`for update`); the wish path
-- then locks the person row, the order institution_set_staff_wishes uses itself, so no new lock cycle. Two tabs
-- confirming one note: the second waits on the note row and answers duplicate.
-- Fixed, checkable rules; text to form = test substitute (empty form, no parser); no AI. Synthetic simulation only.
-- Idempotent: create table/index if not exists, create or replace, revoke/grant repeatable. Way back: drop the six
-- functions and the table (no other object depends on them).

create table if not exists public.institution_rule_notes (
  id               uuid primary key default gen_random_uuid(),
  institution_id   uuid not null references public.institutions (id) on delete cascade,
  create_key       uuid not null,
  body             text not null
                     constraint institution_rule_notes_body_check check (char_length(body) between 1 and 500
                                                                         and body = btrim(body)),
  station_id       uuid,
  shift_type_id    uuid,
  status           text not null default 'draft'
                     constraint institution_rule_notes_status_check check (status in ('draft', 'confirmed', 'not_mappable')),
  target           text
                     constraint institution_rule_notes_target_check check (target is null or target in ('staffing_rule', 'staff_wish')),
  confirmed_values jsonb
                     constraint institution_rule_notes_values_check check (confirmed_values is null
                                                                           or jsonb_typeof(confirmed_values) = 'object'),
  wish_staff_id    uuid,
  created_by       uuid,
  created_at       timestamptz not null default private.now(),
  decided_by       uuid,
  decided_at       timestamptz,
  constraint institution_rule_notes_key_unique unique (institution_id, create_key),
  -- confirmed <=> a target and a snapshot; draft <=> no decision.
  constraint institution_rule_notes_state_check check (
    ((status = 'confirmed') = (target is not null and confirmed_values is not null))
    and ((status = 'draft') = (decided_at is null))),
  foreign key (station_id, institution_id) references public.institution_stations (id, institution_id)
    on delete set null (station_id),
  foreign key (shift_type_id, institution_id) references public.institution_shift_types (id, institution_id)
    on delete set null (shift_type_id),
  foreign key (wish_staff_id, institution_id) references public.institution_staff (id, institution_id)
    on delete set null (wish_staff_id)
);
comment on table public.institution_rule_notes is
  'HD-3c-0: a rule of the home in its own words. Only the confirmed form rule (institution_staffing_rules / '
  'institution_staff_wishes) acts on the planner; the note is the source beside it and is never read by the planner. '
  'not_mappable = «nicht als Regel abbildbar, der Plan beachtet das nicht». Free text: synthetic data only (lca before real data).';
create index if not exists institution_rule_notes_by_inst on public.institution_rule_notes (institution_id, created_at desc);
alter table public.institution_rule_notes enable row level security;
revoke all on public.institution_rule_notes from public, anon, authenticated;

-- public.institution_add_rule_note(p_institution_id uuid, p_body text, p_station_id uuid, p_shift_type_id uuid, p_idempotency_key uuid)
CREATE OR REPLACE FUNCTION public.institution_add_rule_note(p_institution_id uuid, p_body text, p_station_id uuid, p_shift_type_id uuid, p_idempotency_key uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  b text := btrim(coalesce(p_body, ''));
  new_id uuid;
begin
  perform private.assert_access_open();  -- LEAVE1-3
  if p_institution_id is null or not private.is_institution_member(p_institution_id, array['lead', 'planner']) then
    return jsonb_build_object('result', 'rejected');
  end if;
  -- HD-3c-0: one key per intent (a double tap or a retry answers duplicate with the first note).
  if p_idempotency_key is null then
    return jsonb_build_object('result', 'invalid', 'problems', jsonb_build_array('key_missing'));
  end if;
  if char_length(b) < 1 or char_length(b) > 500 then
    return jsonb_build_object('result', 'invalid', 'problems', jsonb_build_array('note_text_not_valid'));
  end if;
  if p_station_id is not null and not exists (select 1 from public.institution_stations s
                                              where s.id = p_station_id and s.institution_id = p_institution_id) then
    return jsonb_build_object('result', 'invalid', 'problems', jsonb_build_array('station_not_found'));
  end if;
  if p_shift_type_id is not null and not exists (select 1 from public.institution_shift_types t
                                                 where t.id = p_shift_type_id and t.institution_id = p_institution_id) then
    return jsonb_build_object('result', 'invalid', 'problems', jsonb_build_array('shift_type_not_found'));
  end if;
  insert into public.institution_rule_notes (institution_id, create_key, body, station_id, shift_type_id, created_by)
    values (p_institution_id, p_idempotency_key, b, p_station_id, p_shift_type_id, (select auth.uid()))
    on conflict (institution_id, create_key) do nothing
    returning id into new_id;
  if new_id is null then
    return jsonb_build_object('result', 'duplicate', 'note_id',
      (select n.id from public.institution_rule_notes n
       where n.institution_id = p_institution_id and n.create_key = p_idempotency_key));
  end if;
  -- The audit row never copies the free text (length only).
  perform private.institution_audit(p_institution_id, 'institution_add_rule_note', 'institution_rule_notes', new_id,
    jsonb_build_object('status', 'draft', 'length', char_length(b), 'station_id', p_station_id,
                       'shift_type_id', p_shift_type_id));
  return jsonb_build_object('result', 'ok', 'note_id', new_id);
end $function$;

revoke all on function public.institution_add_rule_note(p_institution_id uuid, p_body text, p_station_id uuid, p_shift_type_id uuid, p_idempotency_key uuid) from public, anon, authenticated, service_role;
grant execute on function public.institution_add_rule_note(p_institution_id uuid, p_body text, p_station_id uuid, p_shift_type_id uuid, p_idempotency_key uuid) to authenticated;
grant execute on function public.institution_add_rule_note(p_institution_id uuid, p_body text, p_station_id uuid, p_shift_type_id uuid, p_idempotency_key uuid) to service_role;
comment on function public.institution_add_rule_note(p_institution_id uuid, p_body text, p_station_id uuid, p_shift_type_id uuid, p_idempotency_key uuid) is 'HD-3c-0 (ADR-239): records a rule of the home in its own words as a draft note (lead or planner; 1-500 characters; optional station and shift type of this home; idempotent on the key per home). The note never acts on the planner.';

-- public.institution_confirm_rule_note_staffing(p_institution_id uuid, p_note_id uuid, p_station_id uuid, p_shift_type_id uuid, p_required_total integer, p_required_grade text, p_required_grade_count integer, p_confirm_lower boolean)
-- CGR-305 (cra review of 496351d4, PO merge conditions 2026-11-30 13:39): a staffing rule has no weekday, so a confirmed
-- note can lower the minimum of a cell for every day. The command now names what it replaces and refuses to lower
-- without a second, explicit confirmation (p_confirm_lower). The 7-argument version of this unmerged migration is
-- dropped first, so re-applying this file never leaves two overloads.
drop function if exists public.institution_confirm_rule_note_staffing(uuid, uuid, uuid, uuid, integer, text, integer);

CREATE OR REPLACE FUNCTION public.institution_confirm_rule_note_staffing(p_institution_id uuid, p_note_id uuid, p_station_id uuid, p_shift_type_id uuid, p_required_total integer, p_required_grade text, p_required_grade_count integer, p_confirm_lower boolean DEFAULT false)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  n public.institution_rule_notes;
  prev public.institution_staffing_rules;
  r public.institution_staffing_rules;
  res jsonb;
  snap jsonb;
  previous jsonb;  -- null when the cell had no rule
  lowers boolean := false;
begin
  perform private.assert_access_open();  -- LEAVE1-3
  -- Only the lead sets a staffing rule (institution_set_staffing_rule refuses a planner as well).
  if p_institution_id is null or not private.is_institution_member(p_institution_id, array['lead']) then
    return jsonb_build_object('result', 'rejected');
  end if;
  -- Membership first, then the note row lock (a second tab waits here and then answers duplicate).
  select * into n from public.institution_rule_notes
    where id = p_note_id and institution_id = p_institution_id for update;
  if n.id is null then
    return jsonb_build_object('result', 'not_found');
  end if;
  -- A confirmed note answers duplicate whatever the key: one note confirms one rule once (CGR-303 lesson).
  if n.status = 'confirmed' then
    return jsonb_build_object('result', 'duplicate');
  end if;
  if n.status <> 'draft' then
    return jsonb_build_object('result', 'not_draft');
  end if;
  -- CGR-305: the value this confirmation replaces, read under locks so it cannot change before the write. The advisory
  -- lock serialises two note confirmations of one cell that has no row yet; the row lock serialises against the plain
  -- form (institution_set_staffing_rule takes the same row in its upsert). Lock order: note row, cell key, rule row.
  perform pg_advisory_xact_lock(hashtextextended('institution_staffing_rule:' || coalesce(p_station_id::text, '') || ':'
                                                 || coalesce(p_shift_type_id::text, ''), 0));
  select * into prev from public.institution_staffing_rules
    where institution_id = p_institution_id and station_id = p_station_id and shift_type_id = p_shift_type_id for update;
  if prev.station_id is not null then
    previous := jsonb_build_object('required_total', prev.required_total, 'required_grade', prev.required_grade,
                                   'required_grade_count', prev.required_grade_count);
    -- Lower: fewer persons, or the previous grade requirement is not kept in full (fewer of that grade, another grade
    -- or none). No grade is ranked against another here: any change of a required grade counts as lowering it.
    lowers := coalesce(p_required_total < prev.required_total, false)
              or (prev.required_grade_count > 0
                  and (p_required_grade is distinct from prev.required_grade
                       or coalesce(p_required_grade_count, 0) < prev.required_grade_count));
  end if;
  -- The existing command does every check and the write; a value outside its fields or ranges is refused, never
  -- approximated, and the note then stays draft. A lowering without p_confirm_lower is rolled back (rule row and the
  -- command's audit row), so the existing checks still decide first and nothing is written.
  begin
    res := public.institution_set_staffing_rule(p_institution_id, p_station_id, p_shift_type_id, p_required_total,
                                                p_required_grade, p_required_grade_count);
    if res ->> 'result' is distinct from 'ok' then
      return res;
    end if;
    if lowers and not coalesce(p_confirm_lower, false) then
      raise exception using errcode = 'NVL05', message = 'would_lower';
    end if;
  exception when sqlstate 'NVL05' then
    return jsonb_build_object('result', 'would_lower', 'previous', previous,
      'proposed', jsonb_build_object('required_total', p_required_total, 'required_grade', p_required_grade,
                                     'required_grade_count', coalesce(p_required_grade_count, 0)));
  end;
  -- The snapshot is the row as the database holds it now (not the request values).
  select * into r from public.institution_staffing_rules where station_id = p_station_id and shift_type_id = p_shift_type_id;
  snap := jsonb_build_object('station_id', r.station_id, 'shift_type_id', r.shift_type_id,
                             'required_total', r.required_total, 'required_grade', r.required_grade,
                             'required_grade_count', r.required_grade_count);
  update public.institution_rule_notes
    set status = 'confirmed', target = 'staffing_rule', confirmed_values = snap, station_id = r.station_id,
        shift_type_id = r.shift_type_id, wish_staff_id = null, decided_by = (select auth.uid()), decided_at = private.now()
    where id = n.id;
  perform private.institution_audit(p_institution_id, 'institution_confirm_rule_note_staffing', 'institution_rule_notes',
    n.id, jsonb_build_object('status', jsonb_build_object('old', n.status, 'new', 'confirmed'),
                             'target', 'staffing_rule', 'values', snap, 'previous', previous, 'lowered', lowers));
  return jsonb_build_object('result', 'ok', 'note_id', n.id, 'previous', previous, 'values', snap, 'lowered', lowers);
end $function$;

revoke all on function public.institution_confirm_rule_note_staffing(p_institution_id uuid, p_note_id uuid, p_station_id uuid, p_shift_type_id uuid, p_required_total integer, p_required_grade text, p_required_grade_count integer, p_confirm_lower boolean) from public, anon, authenticated, service_role;
grant execute on function public.institution_confirm_rule_note_staffing(p_institution_id uuid, p_note_id uuid, p_station_id uuid, p_shift_type_id uuid, p_required_total integer, p_required_grade text, p_required_grade_count integer, p_confirm_lower boolean) to authenticated;
grant execute on function public.institution_confirm_rule_note_staffing(p_institution_id uuid, p_note_id uuid, p_station_id uuid, p_shift_type_id uuid, p_required_total integer, p_required_grade text, p_required_grade_count integer, p_confirm_lower boolean) to service_role;
comment on function public.institution_confirm_rule_note_staffing(p_institution_id uuid, p_note_id uuid, p_station_id uuid, p_shift_type_id uuid, p_required_total integer, p_required_grade text, p_required_grade_count integer, p_confirm_lower boolean) is 'HD-3c-0 (ADR-239, CGR-305): confirms a draft note as a staffing rule (lead). The rule applies on every day. Calls the unchanged institution_set_staffing_rule; only on its ok the note becomes confirmed with a snapshot of the written row, in the same transaction. If the new values are lower than the current rule (fewer persons, or the previous grade requirement not kept in full), it answers would_lower with previous and proposed values and writes nothing, unless p_confirm_lower is true; the audit row carries previous. A confirmed note answers duplicate; any refusal of the existing checks is passed back and the note stays draft.';

-- public.institution_confirm_rule_note_wish(p_institution_id uuid, p_note_id uuid, p_staff_id uuid, p_weekday integer, p_kind text, p_shift_type_id uuid)
CREATE OR REPLACE FUNCTION public.institution_confirm_rule_note_wish(p_institution_id uuid, p_note_id uuid, p_staff_id uuid, p_weekday integer, p_kind text, p_shift_type_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  n public.institution_rule_notes;
  p public.institution_staff;
  entry jsonb;
  cur jsonb;
  res jsonb;
begin
  perform private.assert_access_open();  -- LEAVE1-3
  if p_institution_id is null or not private.is_institution_member(p_institution_id, array['lead', 'planner']) then
    return jsonb_build_object('result', 'rejected');
  end if;
  -- Membership first, then the note row lock, then the person row (the lock institution_set_staff_wishes takes itself).
  select * into n from public.institution_rule_notes
    where id = p_note_id and institution_id = p_institution_id for update;
  if n.id is null then
    return jsonb_build_object('result', 'not_found');
  end if;
  if n.status = 'confirmed' then
    return jsonb_build_object('result', 'duplicate');
  end if;
  if n.status <> 'draft' then
    return jsonb_build_object('result', 'not_draft');
  end if;
  select * into p from public.institution_staff
    where id = p_staff_id and institution_id = p_institution_id for update;
  if p.id is null then
    return jsonb_build_object('result', 'invalid', 'problems', jsonb_build_array('staff_not_found'));
  end if;
  -- One entry in the format of institution_set_staff_wishes; its checks decide whether it is valid.
  entry := jsonb_build_object('weekday', p_weekday, 'kind', p_kind, 'shift_type_id', p_shift_type_id);
  select coalesce(jsonb_agg(jsonb_build_object('weekday', x.weekday, 'kind', x.kind, 'shift_type_id', x.shift_type_id)
                            order by x.weekday, x.kind, x.shift_type_id), '[]'::jsonb)
    into cur from public.institution_staff_wishes x where x.staff_id = p.id;
  if not exists (select 1 from jsonb_array_elements(cur) e where e = entry) then
    cur := cur || jsonb_build_array(entry);
  end if;
  res := public.institution_set_staff_wishes(p.id, cur);
  if res ->> 'result' is distinct from 'ok' then
    return res;
  end if;
  update public.institution_rule_notes
    set status = 'confirmed', target = 'staff_wish',
        confirmed_values = jsonb_build_object('staff_id', p.id) || entry,
        shift_type_id = p_shift_type_id, wish_staff_id = p.id, decided_by = (select auth.uid()), decided_at = private.now()
    where id = n.id;
  perform private.institution_audit(p_institution_id, 'institution_confirm_rule_note_wish', 'institution_rule_notes',
    n.id, jsonb_build_object('status', jsonb_build_object('old', n.status, 'new', 'confirmed'),
                             'target', 'staff_wish', 'values', jsonb_build_object('staff_id', p.id) || entry));
  return jsonb_build_object('result', 'ok', 'note_id', n.id);
end $function$;

revoke all on function public.institution_confirm_rule_note_wish(p_institution_id uuid, p_note_id uuid, p_staff_id uuid, p_weekday integer, p_kind text, p_shift_type_id uuid) from public, anon, authenticated, service_role;
grant execute on function public.institution_confirm_rule_note_wish(p_institution_id uuid, p_note_id uuid, p_staff_id uuid, p_weekday integer, p_kind text, p_shift_type_id uuid) to authenticated;
grant execute on function public.institution_confirm_rule_note_wish(p_institution_id uuid, p_note_id uuid, p_staff_id uuid, p_weekday integer, p_kind text, p_shift_type_id uuid) to service_role;
comment on function public.institution_confirm_rule_note_wish(p_institution_id uuid, p_note_id uuid, p_staff_id uuid, p_weekday integer, p_kind text, p_shift_type_id uuid) is 'HD-3c-0 (ADR-239): confirms a draft note as one wish of a person (lead or planner). Adds the entry to the person''s set through the unchanged institution_set_staff_wishes; only on its ok the note becomes confirmed, in the same transaction. A confirmed note answers duplicate; any refusal is passed back and the note stays draft.';

-- public.institution_mark_rule_note_not_mappable(p_institution_id uuid, p_note_id uuid)
CREATE OR REPLACE FUNCTION public.institution_mark_rule_note_not_mappable(p_institution_id uuid, p_note_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  n public.institution_rule_notes;
begin
  perform private.assert_access_open();  -- LEAVE1-3
  if p_institution_id is null or not private.is_institution_member(p_institution_id, array['lead', 'planner']) then
    return jsonb_build_object('result', 'rejected');
  end if;
  select * into n from public.institution_rule_notes
    where id = p_note_id and institution_id = p_institution_id for update;
  if n.id is null then
    return jsonb_build_object('result', 'not_found');
  end if;
  if n.status = 'not_mappable' then
    return jsonb_build_object('result', 'duplicate');
  end if;
  -- A confirmed note stays confirmed (its rule acts); only a draft can be marked.
  if n.status <> 'draft' then
    return jsonb_build_object('result', 'not_draft');
  end if;
  update public.institution_rule_notes
    set status = 'not_mappable', decided_by = (select auth.uid()), decided_at = private.now()
    where id = n.id;
  perform private.institution_audit(p_institution_id, 'institution_mark_rule_note_not_mappable', 'institution_rule_notes',
    n.id, jsonb_build_object('status', jsonb_build_object('old', n.status, 'new', 'not_mappable')));
  return jsonb_build_object('result', 'ok', 'note_id', n.id);
end $function$;

revoke all on function public.institution_mark_rule_note_not_mappable(p_institution_id uuid, p_note_id uuid) from public, anon, authenticated, service_role;
grant execute on function public.institution_mark_rule_note_not_mappable(p_institution_id uuid, p_note_id uuid) to authenticated;
grant execute on function public.institution_mark_rule_note_not_mappable(p_institution_id uuid, p_note_id uuid) to service_role;
comment on function public.institution_mark_rule_note_not_mappable(p_institution_id uuid, p_note_id uuid) is 'HD-3c-0 (ADR-239): marks a draft note «nicht als Regel abbildbar» (lead or planner). The planner does not consider it; the screen lists it always.';

-- public.institution_delete_rule_note(p_institution_id uuid, p_note_id uuid)
CREATE OR REPLACE FUNCTION public.institution_delete_rule_note(p_institution_id uuid, p_note_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  n public.institution_rule_notes;
begin
  perform private.assert_access_open();  -- LEAVE1-3
  if p_institution_id is null or not private.is_institution_member(p_institution_id, array['lead', 'planner']) then
    return jsonb_build_object('result', 'rejected');
  end if;
  select * into n from public.institution_rule_notes
    where id = p_note_id and institution_id = p_institution_id for update;
  if n.id is null then
    return jsonb_build_object('result', 'not_found');
  end if;
  -- Only the note goes; a rule it confirmed stays as it is (the screen says so). The audit row keeps no text.
  delete from public.institution_rule_notes where id = n.id;
  perform private.institution_audit(p_institution_id, 'institution_delete_rule_note', 'institution_rule_notes', n.id,
    jsonb_build_object('status', n.status, 'target', n.target));
  return jsonb_build_object('result', 'ok', 'note_id', n.id);
end $function$;

revoke all on function public.institution_delete_rule_note(p_institution_id uuid, p_note_id uuid) from public, anon, authenticated, service_role;
grant execute on function public.institution_delete_rule_note(p_institution_id uuid, p_note_id uuid) to authenticated;
grant execute on function public.institution_delete_rule_note(p_institution_id uuid, p_note_id uuid) to service_role;
comment on function public.institution_delete_rule_note(p_institution_id uuid, p_note_id uuid) is 'HD-3c-0 (ADR-239): deletes a note of the home (lead or planner). A staffing rule or wish it confirmed stays unchanged; the audit row records status and target, never the text.';

-- public.institution_rule_notes(p_institution_id uuid)
CREATE OR REPLACE FUNCTION public.institution_rule_notes(p_institution_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
  if p_institution_id is null or not private.is_institution_member(p_institution_id, array['lead', 'planner']) then
    return jsonb_build_object('result', 'rejected');
  end if;
  -- `effective` is computed now: a confirmed note acts only while its rule row or wish still equals the snapshot
  -- (another change in the plain form or a deleted station makes it false; it is never shown as acting then).
  return jsonb_build_object('result', 'ok', 'notes', coalesce((
    select jsonb_agg(jsonb_build_object(
             'id', n.id, 'body', n.body, 'status', n.status, 'station_id', n.station_id,
             'shift_type_id', n.shift_type_id, 'target', n.target, 'confirmed_values', n.confirmed_values,
             'wish_staff_id', n.wish_staff_id, 'created_at', n.created_at, 'decided_at', n.decided_at,
             'current_rule', case when n.target = 'staffing_rule' then (
                 select jsonb_build_object('required_total', r.required_total, 'required_grade', r.required_grade,
                                           'required_grade_count', r.required_grade_count)
                 from public.institution_staffing_rules r
                 where r.institution_id = n.institution_id
                   and r.station_id = (n.confirmed_values ->> 'station_id')::uuid
                   and r.shift_type_id = (n.confirmed_values ->> 'shift_type_id')::uuid) end,
             'effective', case
               when n.status <> 'confirmed' then false
               when n.target = 'staffing_rule' then exists (
                 select 1 from public.institution_staffing_rules r
                 where r.institution_id = n.institution_id
                   and r.station_id = (n.confirmed_values ->> 'station_id')::uuid
                   and r.shift_type_id = (n.confirmed_values ->> 'shift_type_id')::uuid
                   and r.required_total = (n.confirmed_values ->> 'required_total')::integer
                   and r.required_grade is not distinct from (n.confirmed_values ->> 'required_grade')
                   and r.required_grade_count = (n.confirmed_values ->> 'required_grade_count')::integer)
               when n.target = 'staff_wish' then exists (
                 select 1 from public.institution_staff_wishes w
                 where w.institution_id = n.institution_id
                   and w.staff_id = (n.confirmed_values ->> 'staff_id')::uuid
                   and w.weekday = (n.confirmed_values ->> 'weekday')::smallint
                   and w.kind = (n.confirmed_values ->> 'kind')
                   and w.shift_type_id is not distinct from (n.confirmed_values ->> 'shift_type_id')::uuid)
               else false end)
           order by n.created_at desc, n.id)
    from public.institution_rule_notes n where n.institution_id = p_institution_id), '[]'::jsonb));
end $function$;

revoke all on function public.institution_rule_notes(p_institution_id uuid) from public, anon, authenticated, service_role;
grant execute on function public.institution_rule_notes(p_institution_id uuid) to authenticated;
grant execute on function public.institution_rule_notes(p_institution_id uuid) to service_role;
comment on function public.institution_rule_notes(p_institution_id uuid) is 'HD-3c-0 (ADR-239): the notes of the home for /heim (lead or planner; read only, no audit). effective is true only for a confirmed note whose current staffing rule or wish equals the snapshot.';
