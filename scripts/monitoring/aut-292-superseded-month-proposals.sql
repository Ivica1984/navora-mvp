-- AUT-292 (aia review 125/126, AUT-299): month proposals that were never taken over and were replaced by a newer
-- proposal for an overlapping period, per home and month; `by_week` counts those replaced by a week proposal.
-- Read-only. Run only on navora-staging (synthetic data), e.g. in the SQL editor; never on real data without approval.
-- «Newer» follows `seq`, the same order institution_apply_proposal decides by (not created_at).
-- A notice before a week proposal replaces an open month proposal stays PLANNED and only if `by_week` is not 0.
select p.institution_id,
       date_trunc('month', p.period_from)::date                     as month,
       count(*) filter (where q.period_to - q.period_from <= 6)    as by_week,
       count(*)                                                     as all_newer
from public.institution_draft_proposals p
join lateral (
  select n.period_from, n.period_to
  from public.institution_draft_proposals n
  where n.institution_id = p.institution_id
    and n.seq > p.seq
    and n.period_from <= p.period_to
    and n.period_to >= p.period_from
  order by n.seq
  limit 1
) q on true
where p.applied_at is null
  and p.period_to - p.period_from > 6
group by 1, 2
order by 1, 2;
