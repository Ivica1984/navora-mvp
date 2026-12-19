-- HD-3d-0 (PO brief docs/agents/briefs/HD-3d-0.md, approved 2026-11-30 13:39; founder decision 2026-11-30 ca. 13:35,
-- #1994 7278483686; ADR-240 with the build addendum): after an absence the home lead picks one checked replacement for
-- one shift of the absent person, and one command writes it.
--
-- New (no existing function changes; institution_assign_staff stays byte-identical and is only called):
--   * public.institution_apply_replacement(p_assignment_id, p_staff_id, p_absence_ids, p_confirm_rules, p_move_from,
--     p_refill_staff_id, p_option_position, p_options_shown): lead or planner; LEAVE1-3 first.
--     p_assignment_id is the stored shift of a person who is absent on it (HD-1 R3: an absence day touches the shift,
--     the night D-1 -> D too); p_staff_id is the replacement of the same home; p_absence_ids are the absences the screen
--     read for that shift (any removal, new absence or other change since then answers `stale` absence_changed).
--     Two kinds (brief scope 2):
--       (a) person: p_staff_id takes the shift. Planning warnings (consecutive, pensum_full, month_target_full) are
--           saved only when every one is confirmed by name in p_confirm_rules (as «Trotzdem einteilen»; the hand path
--           writes override_rules, author and time); `rest` is never saved through this command (brief scope 3: the
--           legal minimum rest is UNKNOWN, `lca`): refused as `invalid` rest_not_offered, also when «confirmed».
--       (b) move with refill: p_move_from is p_staff_id's own stored shift on the same day in another cell; she leaves
--           it for the absent shift and p_refill_staff_id takes her place. No warning is ever confirmed in (b); the left
--           cell keeps at least as many present persons and of its required grade as before (else `stale`
--           refill_grade). All rows of (b) are written in one sub-transaction: any refusal rolls every row back.
--     Locks, in this order (the prefix of institution_assign_staff and institution_apply_draft, so no new cycle):
--     the persons (absent, replacement, refill) `for update` in id order, the shift types (share, id order), the home
--     (share), the plan cells (private.institution_cell_lock; station, shift type, day order), then the absence rows of
--     the shift `for share` (institution_remove_absence locks the absence row `for update` and takes no other lock).
--     Every check is read again under these locks: the shift still exists and is still absent, the absences are the
--     ones the screen read, the cell has no active external order (HD-2: no double cover), and every hard and planning
--     rule through the unchanged institution_assign_staff.
--     Then the absent person's shift is deleted (released) in the same transaction and one audit event
--     `institution_apply_replacement` names the released shift, the new shift(s), the absence, both persons, the kind,
--     the confirmed rules, and the position of the chosen option and the number of options shown (AUT-282; no name,
--     no text). Safe repeat: a second identical call finds the released shift gone and its audit event and answers
--     `already_applied` with the same new shift; another person on a released shift answers `stale` already_replaced.
--   * index institution_audit_replacement (partial, on the released shift id): the repeat lookup reads one row.
-- Not changed: institution_record_absence keeps every shift of the absent person (the lead decides per shift); option (c)
-- (external order) is the unchanged institution_prepare_gap_order and releases no row (brief scope 6). Whether an
-- absence day counts toward a weekly or monthly target is OPEN (HD-3d-F1, `po`/`lca`); this command does not decide it.
-- Fixed, checkable rules; no AI. Synthetic simulation only. Idempotent: drop of the unmerged first signature if it
-- exists, create index if not exists, create or replace, revoke/grant repeatable. Way back: drop the function and the
-- index (nothing depends on them).

drop function if exists public.institution_apply_replacement(uuid, uuid);

create index if not exists institution_audit_replacement
  on public.institution_audit_events (entity_id)
  where command = 'institution_apply_replacement';

create or replace function public.institution_apply_replacement(
  p_assignment_id uuid, p_staff_id uuid, p_absence_ids uuid[], p_confirm_rules text[] default null,
  p_move_from uuid default null, p_refill_staff_id uuid default null,
  p_option_position integer default null, p_options_shown integer default null)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $function$
declare
  a     public.institution_assignments;
  m     public.institution_assignments;
  t     public.institution_shift_types;
  mt    public.institution_shift_types;
  r     public.institution_staff;
  y     public.institution_staff;
  ev    public.institution_audit_events;
  rule  public.institution_staffing_rules;
  res   jsonb;
  v_absences uuid[];
  v_new uuid;
  v_refill uuid;
  v_kind text;
  v_confirm text[];
  before_present int;
  before_grade int;
  after_present int;
  after_grade int;
begin
  perform private.assert_access_open();  -- LEAVE1-3
  if p_assignment_id is null or p_staff_id is null then
    return jsonb_build_object('result', 'invalid', 'problems', jsonb_build_array('not_found'));
  end if;
  v_kind := case when p_move_from is null then 'person' else 'move' end;
  v_confirm := coalesce(p_confirm_rules, '{}'::text[]);
  select * into a from public.institution_assignments where id = p_assignment_id;
  if a.id is null then
    -- Released already? Only the event of a home the caller plans for answers; any other id is `rejected` (no oracle).
    select * into ev from public.institution_audit_events e
      where e.command = 'institution_apply_replacement' and e.entity_id = p_assignment_id
      order by e.id limit 1;
    if ev.id is null or not private.is_institution_member(ev.institution_id, array['lead', 'planner']) then
      return jsonb_build_object('result', 'rejected');
    end if;
    if ev.changed ->> 'staff_id' = p_staff_id::text then
      return jsonb_build_object('result', 'already_applied', 'assignment_id', (ev.changed ->> 'assignment_id')::uuid,
                                'released_assignment_id', p_assignment_id);
    end if;
    return jsonb_build_object('result', 'stale', 'problems', jsonb_build_array('already_replaced'));
  end if;
  if not private.is_institution_member(a.institution_id, array['lead', 'planner']) then
    return jsonb_build_object('result', 'rejected');
  end if;
  if p_absence_ids is null or cardinality(p_absence_ids) = 0 then
    return jsonb_build_object('result', 'invalid', 'problems', jsonb_build_array('absence_ids_missing'));
  end if;
  if p_staff_id = a.staff_id or p_refill_staff_id = a.staff_id or p_refill_staff_id = p_staff_id then
    return jsonb_build_object('result', 'invalid', 'problems', jsonb_build_array('same_person'));
  end if;
  -- Brief scope 3: a `rest` warning is never saved here; a move (b) never confirms a warning.
  if 'rest' = any(v_confirm) then
    return jsonb_build_object('result', 'invalid', 'problems', jsonb_build_array('rest_not_offered'));
  end if;
  if not (v_confirm <@ array['consecutive', 'pensum_full', 'month_target_full']) then
    return jsonb_build_object('result', 'invalid', 'problems', jsonb_build_array('confirm_not_valid'));
  end if;
  if v_kind = 'move' and (p_refill_staff_id is null or cardinality(v_confirm) > 0) then
    return jsonb_build_object('result', 'invalid', 'problems', jsonb_build_array('move_not_valid'));
  end if;
  if v_kind = 'person' and p_refill_staff_id is not null then
    return jsonb_build_object('result', 'invalid', 'problems', jsonb_build_array('move_not_valid'));
  end if;
  if v_kind = 'move' then
    select * into m from public.institution_assignments where id = p_move_from;
    if m.id is null or m.institution_id is distinct from a.institution_id then
      return jsonb_build_object('result', 'stale', 'problems', jsonb_build_array('move_gone'));
    end if;
  end if;
  -- Locks: persons (id order, this home only) -> shift types (share, id order) -> home (share) -> plan cells -> absences.
  perform 1 from public.institution_staff s
    where s.institution_id = a.institution_id and s.id in (a.staff_id, p_staff_id, p_refill_staff_id)
    order by s.id
    for update;
  perform 1 from public.institution_shift_types x
    where x.institution_id = a.institution_id and x.id in (a.shift_type_id, m.shift_type_id)
    order by x.id
    for share;
  select * into t from public.institution_shift_types where id = a.shift_type_id and institution_id = a.institution_id;
  perform 1 from public.institutions h where h.id = a.institution_id for share;
  if v_kind = 'move' and (m.station_id, m.shift_type_id, m.work_date) < (a.station_id, a.shift_type_id, a.work_date) then
    perform private.institution_cell_lock(m.station_id, m.shift_type_id, m.work_date);
    perform private.institution_cell_lock(a.station_id, a.shift_type_id, a.work_date);
  elsif v_kind = 'move' then
    perform private.institution_cell_lock(a.station_id, a.shift_type_id, a.work_date);
    perform private.institution_cell_lock(m.station_id, m.shift_type_id, m.work_date);
  else
    perform private.institution_cell_lock(a.station_id, a.shift_type_id, a.work_date);
  end if;
  -- The role may have been removed while this call waited (fresh snapshot, as institution_apply_draft).
  if not private.is_institution_member(a.institution_id, array['lead', 'planner']) then
    return jsonb_build_object('result', 'rejected');
  end if;
  -- Read the shift again under the locks: a concurrent replacement or «entfernen» released it.
  select * into a from public.institution_assignments where id = p_assignment_id for update;
  if a.id is null then
    select * into ev from public.institution_audit_events e
      where e.command = 'institution_apply_replacement' and e.entity_id = p_assignment_id
      order by e.id limit 1;
    if ev.id is not null and ev.changed ->> 'staff_id' = p_staff_id::text then
      return jsonb_build_object('result', 'already_applied', 'assignment_id', (ev.changed ->> 'assignment_id')::uuid,
                                'released_assignment_id', p_assignment_id);
    end if;
    return jsonb_build_object('result', 'stale', 'problems',
      jsonb_build_array(case when ev.id is null then 'assignment_gone' else 'already_replaced' end));
  end if;
  select * into r from public.institution_staff where id = p_staff_id and institution_id = a.institution_id;
  if r.id is null or t.id is null then
    return jsonb_build_object('result', 'invalid', 'problems', jsonb_build_array('not_found'));
  end if;
  if v_kind = 'move' then
    select * into y from public.institution_staff where id = p_refill_staff_id and institution_id = a.institution_id;
    select * into m from public.institution_assignments where id = p_move_from for update;
    if y.id is null then
      return jsonb_build_object('result', 'invalid', 'problems', jsonb_build_array('not_found'));
    end if;
    if m.id is null or m.staff_id <> r.id or m.work_date <> a.work_date
       or (m.station_id = a.station_id and m.shift_type_id = a.shift_type_id) then
      return jsonb_build_object('result', 'stale', 'problems', jsonb_build_array('move_gone'));
    end if;
    select * into mt from public.institution_shift_types where id = m.shift_type_id and institution_id = a.institution_id;
  end if;
  -- HD-1 R3: the absence days the shift touches (the night D-1 -> D too), locked against a concurrent removal, and the
  -- same set the screen read.
  select array_agg(x.id order by x.id) into v_absences
    from (select ab.id from public.institution_absences ab
          where ab.staff_id = a.staff_id
            and daterange(ab.starts_on, ab.ends_on, '[]')
                && private.institution_shift_days(a.work_date, t.starts_at, t.ends_at)
          order by ab.id
          for share) x;
  if v_absences is null then
    return jsonb_build_object('result', 'stale', 'problems', jsonb_build_array('not_absent'));
  end if;
  if v_absences <> (select array_agg(distinct u order by u) from unnest(p_absence_ids) u) then
    return jsonb_build_object('result', 'stale', 'problems', jsonb_build_array('absence_changed'));
  end if;
  -- HD-2: an active external order keeps a cell; the lead withdraws it first (no double cover).
  if exists (select 1 from public.institution_gap_orders g
             where g.institution_id = a.institution_id and g.state in ('prepared', 'sent')
               and ((g.station_id = a.station_id and g.shift_type_id = a.shift_type_id and g.work_date = a.work_date)
                    or (v_kind = 'move' and g.station_id = m.station_id and g.shift_type_id = m.shift_type_id
                        and g.work_date = m.work_date))) then
    return jsonb_build_object('result', 'invalid', 'problems', jsonb_build_array('cell_has_order'));
  end if;
  begin
    if v_kind = 'move' then
      -- The left cell before the move: present persons (active, not absent on it) and those of its required grade.
      select * into rule from public.institution_staffing_rules sr
        where sr.station_id = m.station_id and sr.shift_type_id = m.shift_type_id;
      select count(*), count(*) filter (where p.grade = rule.required_grade) into before_present, before_grade
        from public.institution_assignments x join public.institution_staff p on p.id = x.staff_id
        where x.station_id = m.station_id and x.shift_type_id = m.shift_type_id and x.work_date = m.work_date and p.active
          and not exists (select 1 from public.institution_absences ab where ab.staff_id = p.id
                          and daterange(ab.starts_on, ab.ends_on, '[]')
                              && private.institution_shift_days(x.work_date, mt.starts_at, mt.ends_at));
      delete from public.institution_assignments where id = m.id;
      perform private.institution_audit(a.institution_id, 'institution_unassign_staff', 'institution_assignments', m.id,
        jsonb_build_object('staff_id', m.staff_id, 'station_id', m.station_id, 'shift_type_id', m.shift_type_id,
                           'work_date', m.work_date, 'reason', 'replacement_move'));
    end if;
    res := public.institution_assign_staff(a.institution_id, a.station_id, a.shift_type_id, a.work_date, r.id,
                                           case when cardinality(v_confirm) > 0 then v_confirm end);
    if res ->> 'result' = 'warning' then
      if res -> 'rules' ? 'rest' then
        raise exception using errcode = 'NVR01',
          message = jsonb_build_object('result', 'invalid', 'problems', jsonb_build_array('rest_not_offered'))::text;
      end if;
      raise exception using errcode = 'NVR01',
        message = jsonb_build_object('result', case when v_kind = 'move' then 'stale' else 'warning' end,
                                     'problems', jsonb_build_array('planning_rule'), 'rules', res -> 'rules')::text;
    elsif res ->> 'result' is distinct from 'ok' then
      raise exception using errcode = 'NVR01', message = res::text;
    end if;
    v_new := (res ->> 'assignment_id')::uuid;
    if v_kind = 'move' then
      res := public.institution_assign_staff(a.institution_id, m.station_id, m.shift_type_id, m.work_date, y.id, null);
      if res ->> 'result' = 'warning' then
        raise exception using errcode = 'NVR01',
          message = jsonb_build_object('result', 'stale', 'problems', jsonb_build_array('refill_rule'),
                                       'rules', res -> 'rules')::text;
      elsif res ->> 'result' is distinct from 'ok' then
        raise exception using errcode = 'NVR01', message = res::text;
      end if;
      v_refill := (res ->> 'assignment_id')::uuid;
      select count(*), count(*) filter (where p.grade = rule.required_grade) into after_present, after_grade
        from public.institution_assignments x join public.institution_staff p on p.id = x.staff_id
        where x.station_id = m.station_id and x.shift_type_id = m.shift_type_id and x.work_date = m.work_date and p.active
          and not exists (select 1 from public.institution_absences ab where ab.staff_id = p.id
                          and daterange(ab.starts_on, ab.ends_on, '[]')
                              && private.institution_shift_days(x.work_date, mt.starts_at, mt.ends_at));
      if after_present < before_present
         or (rule.required_grade is not null and after_grade < least(before_grade, rule.required_grade_count)) then
        raise exception using errcode = 'NVR01',
          message = jsonb_build_object('result', 'stale', 'problems', jsonb_build_array('refill_grade'))::text;
      end if;
    end if;
  exception when sqlstate 'NVR01' then
    -- Every row of this sub-transaction is rolled back; nothing was written.
    return sqlerrm::jsonb;
  end;
  delete from public.institution_assignments where id = a.id;
  perform private.institution_audit(a.institution_id, 'institution_apply_replacement', 'institution_assignments', a.id,
    jsonb_build_object('released_staff_id', a.staff_id, 'staff_id', r.id, 'assignment_id', v_new,
                       'station_id', a.station_id, 'shift_type_id', a.shift_type_id, 'work_date', a.work_date,
                       'absence_ids', to_jsonb(v_absences), 'kind', v_kind,
                       'confirmed_rules', case when cardinality(v_confirm) > 0 then to_jsonb(v_confirm) end,
                       'moved_from_assignment_id', m.id, 'refill_staff_id', y.id, 'refill_assignment_id', v_refill,
                       'option_position', p_option_position, 'options_shown', p_options_shown));
  return jsonb_build_object('result', 'ok', 'assignment_id', v_new, 'released_assignment_id', a.id,
                            'refill_assignment_id', v_refill);
end $function$;

revoke all on function public.institution_apply_replacement(uuid, uuid, uuid[], text[], uuid, uuid, integer, integer) from public, anon, authenticated, service_role;
grant execute on function public.institution_apply_replacement(uuid, uuid, uuid[], text[], uuid, uuid, integer, integer) to authenticated;
grant execute on function public.institution_apply_replacement(uuid, uuid, uuid[], text[], uuid, uuid, integer, integer) to service_role;
