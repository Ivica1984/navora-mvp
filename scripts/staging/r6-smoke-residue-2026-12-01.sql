-- HEIM-DP-R R6 — one-time maintenance of `navora-staging` (founder decision 2026-12-01 ca. 21:45 CET, live to `eng`:
-- «SQL-Wartung, dokumentiert»). NEVER for `navora-prod` or any other project; synthetic data only.
--
-- Why: every `staging-smoke` run leaves its taken orders behind (paths 1, 2, 3, 5, 9). On 2026-12-01 20:20 UTC there
-- were 441 orders with a live take by the one smoke nurse; `client_orders` computes `order_member_step` for each
-- (≈ 2.5 ms each, 1.1 s of 1.5 s warm) and crosses the 8 s statement timeout under load (57014, 19:20:40 and
-- 19:21:50 UTC). The app has no path to undo them: a self-named take is never released (UXR-221) and a covered order
-- is never withdrawn by the client (HD.md §3), so the founder chose this documented SQL maintenance.
--
-- What (nothing is deleted; audit triggers write their rows, command `staging_maintenance_r6`):
--   only orders of the smoke client account (member 00000000-0000-4000-a000-0000000009e8), not yet withdrawn, starting
--   more than one hour from now (started or almost started orders, with visits under way, invoices or reports, stay);
--   1. the order is marked withdrawn (withdrawn_by = the smoke client, as the app's withdrawal would);
--   2. its live take is released with reason `withdrawn` (the take-visit trigger cancels the planned visit, as in
--      `institution_withdraw_gap_order`);
--   3. a home gap order in state `sent` for it becomes `withdrawn`.
-- Way back: none needed for synthetic smoke data; the audit rows name every changed row (old/new values).
-- Run: in ONE transaction, when no `staging-smoke` run is in progress. Dry run first with `rollback`, then `commit`.

begin;
select set_config('navora.command', 'staging_maintenance_r6', true);

create temp table r6_scope on commit drop as
  select p.id
  from public.partner_requests p
  where p.order_kind is not null
    and p.withdrawn_at is null
    and p.starts_at > now() + interval '1 hour'
    and p.client_account_id in (select m.client_account_id from public.client_account_members m
                                where m.user_id = '00000000-0000-4000-a000-0000000009e8')
    and not exists (select 1 from public.order_takes k where k.order_id = p.id and k.released_at is null
                    and private.take_visit_under_way(k.id));

select 'before' as step,
       (select count(*) from r6_scope) as orders_in_scope,
       (select count(*) from public.order_takes k where k.released_at is null) as live_takes_all,
       (select count(*) from public.order_takes k where k.released_at is null and k.order_id in (select id from r6_scope)) as live_takes_in_scope;

-- Lock order as in the app's withdrawal: the order rows first, then the takes (the take-visit trigger locks the person).
select count(*) as locked_orders from (select 1 from public.partner_requests where id in (select id from r6_scope) order by id for update) l;

update public.partner_requests
   set withdrawn_at = now(), withdrawn_by = '00000000-0000-4000-a000-0000000009e8'
 where id in (select id from r6_scope);

update public.order_takes
   set released_at = now(), release_reason = 'withdrawn'
 where released_at is null and order_id in (select id from r6_scope);

update public.institution_gap_orders
   set state = 'withdrawn', withdrawn_at = now(), withdrawn_by = '00000000-0000-4000-a000-0000000009e8'
 where state = 'sent' and order_id in (select id from r6_scope);

select 'after' as step,
       (select count(*) from public.partner_requests where id in (select id from r6_scope) and withdrawn_at is not null) as orders_withdrawn,
       (select count(*) from public.order_takes k where k.released_at is null) as live_takes_all,
       (select count(*) from public.order_takes k where k.released_at is null and k.order_id in (select id from r6_scope)) as live_takes_in_scope,
       (select count(*) from public.audit_events where command = 'staging_maintenance_r6') as audit_rows;

-- Dry run: rollback. The real run replaces the next line by `commit;`.
rollback;
