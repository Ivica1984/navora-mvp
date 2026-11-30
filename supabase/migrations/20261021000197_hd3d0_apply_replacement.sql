-- HD-3d-0 (founder decision 2026-11-30 ca. 13:35, live session, recorded on #1994 7278483686; ADR-240 with the build
-- addendum): after an absence the home lead picks one checked replacement for a shift of the absent person, and one
-- command writes it.
--
-- New (no existing function changes; institution_assign_staff stays byte-identical and is only called):
--   * public.institution_apply_replacement(p_assignment_id, p_staff_id): lead or planner; LEAVE1-3 first.
--     p_assignment_id is the stored shift of a person who is absent on it (HD-1 R3: an absence day touches the shift,
--     the night D-1 -> D too); p_staff_id is the replacement of the same home.
--     In one transaction: the absent person and the replacement are locked `for update` in id order, then the shift type
--     (share) and the home (share): the same prefix as institution_assign_staff and institution_apply_draft, so no new
--     lock cycle. Then the plan cell (private.institution_cell_lock, the key institution_apply_draft and
--     institution_prepare_gap_order take), then the absence rows of the shift `for share` (a concurrent
--     institution_remove_absence, which locks the absence row `for update`, waits or is waited for; it takes no other
--     lock). Every check is read again under these locks:
--       - the shift still exists and its person is still absent on it, else `stale` (assignment_gone, not_absent);
--       - the cell has no active external order (HD-2), else `invalid` cell_has_order (no double cover);
--       - the replacement through the unchanged institution_assign_staff with NO confirmation: absence, double booking,
--         overlap and an inactive person stay refused (`invalid`), and any planning rule (shift model, rest, days in a
--         row, Pensum, monthly target) answers `stale` planning_rule with the rules and writes nothing. HD-3d-0 offers
--         only options without a warning (founder decision: the most cautious variant of ADR-240 Q4, until `cra`
--         decides), so a rule that appeared after the options were read is never saved unconfirmed.
--     Then the absent person's shift is deleted (released) in the same transaction, and one audit event
--     `institution_apply_replacement` names the released shift, the new shift, the absence and both persons.
--     Safe repeat (double click, retry): a second identical call finds the released shift gone and its audit event,
--     and answers `already_applied` with the same new shift; nothing is written twice. A second call with another
--     person answers `stale` already_replaced.
--   * index institution_audit_replacement (partial, on the released shift id): the repeat lookup reads one row.
-- Not changed: institution_record_absence keeps every shift of the absent person (the lead decides per shift);
-- institution_unassign_staff, institution_plan, the planner and the rule functions are unchanged. Whether an absence
-- day counts toward a monthly target is OPEN (`po`, `lca`, ADR-240 Q1); this command does not decide it.
-- Fixed, checkable rules; no AI. Synthetic simulation only. Idempotent: create index if not exists, create or replace,
-- revoke/grant repeatable. Way back: drop the function and the index (nothing depends on them).

create index if not exists institution_audit_replacement
  on public.institution_audit_events (entity_id)
  where command = 'institution_apply_replacement';

create or replace function public.institution_apply_replacement(p_assignment_id uuid, p_staff_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $function$
declare
  a     public.institution_assignments;
  t     public.institution_shift_types;
  r     public.institution_staff;
  ev    public.institution_audit_events;
  res   jsonb;
  v_absences uuid[];
  v_new uuid;
begin
  perform private.assert_access_open();  -- LEAVE1-3
  if p_assignment_id is null or p_staff_id is null then
    return jsonb_build_object('result', 'invalid', 'problems', jsonb_build_array('not_found'));
  end if;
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
  if p_staff_id = a.staff_id then
    return jsonb_build_object('result', 'invalid', 'problems', jsonb_build_array('same_person'));
  end if;
  -- Locks: persons (id order, this home only) -> shift type (share) -> home (share) -> plan cell -> absences (share).
  perform 1 from public.institution_staff s
    where s.institution_id = a.institution_id and s.id in (a.staff_id, p_staff_id)
    order by s.id
    for update;
  select * into t from public.institution_shift_types where id = a.shift_type_id and institution_id = a.institution_id
    for share;
  perform 1 from public.institutions h where h.id = a.institution_id for share;
  perform private.institution_cell_lock(a.station_id, a.shift_type_id, a.work_date);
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
  -- HD-1 R3: the absence days the shift touches (the night D-1 -> D too), locked against a concurrent removal.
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
  -- HD-2: an active external order keeps the cell; the lead withdraws it first (no double cover).
  if exists (select 1 from public.institution_gap_orders g
             where g.institution_id = a.institution_id and g.station_id = a.station_id
               and g.shift_type_id = a.shift_type_id and g.work_date = a.work_date
               and g.state in ('prepared', 'sent')) then
    return jsonb_build_object('result', 'invalid', 'problems', jsonb_build_array('cell_has_order'));
  end if;
  -- The replacement through the hand path, unconfirmed: every hard rule refuses, every planning rule warns (written
  -- nothing) and is answered `stale` here.
  res := public.institution_assign_staff(a.institution_id, a.station_id, a.shift_type_id, a.work_date, r.id, null);
  if res ->> 'result' = 'warning' then
    return jsonb_build_object('result', 'stale', 'problems', jsonb_build_array('planning_rule'), 'rules', res -> 'rules');
  elsif res ->> 'result' is distinct from 'ok' then
    return res;
  end if;
  v_new := (res ->> 'assignment_id')::uuid;
  delete from public.institution_assignments where id = a.id;
  perform private.institution_audit(a.institution_id, 'institution_apply_replacement', 'institution_assignments', a.id,
    jsonb_build_object('released_staff_id', a.staff_id, 'staff_id', r.id, 'assignment_id', v_new,
                       'station_id', a.station_id, 'shift_type_id', a.shift_type_id, 'work_date', a.work_date,
                       'absence_ids', to_jsonb(v_absences)));
  return jsonb_build_object('result', 'ok', 'assignment_id', v_new, 'released_assignment_id', a.id);
end $function$;

revoke all on function public.institution_apply_replacement(p_assignment_id uuid, p_staff_id uuid) from public, anon, authenticated, service_role;
grant execute on function public.institution_apply_replacement(p_assignment_id uuid, p_staff_id uuid) to authenticated;
grant execute on function public.institution_apply_replacement(p_assignment_id uuid, p_staff_id uuid) to service_role;
