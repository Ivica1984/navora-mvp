-- D2 measurement, institution_plan() part (synthetic, rolled back by the caller). Runs after fixture.sql.
-- Home «Testheim Rhein» …4c1 (seed; lead …9e8): one station, one shift type 08:00–12:00 matching the fixture orders,
-- a staffing rule of one person, no assignments, so every cell of the 42-day window is a gap. Each day of the window
-- (2026-12-01 .. 2027-01-11) gets one *sent* gap order pointing at that day's fixture order. Of these 42 orders, the
-- live takes of fixture.sql fall on orders 7, 17, 27 and 37 (take_all takes order 10 i − 3); their cover path reaches
-- private.order_member_step once each. Gap rows are inserted as the table owner (measurement only, not the product
-- path); the product writes them through the HD-2 commands.
create function pg_temp.pst() returns uuid language sql immutable as $$ select '00000000-0000-4000-c2d2-000000000001'::uuid $$;
create function pg_temp.psh() returns uuid language sql immutable as $$ select '00000000-0000-4000-c2d2-000000000002'::uuid $$;
insert into public.institution_stations (id, institution_id, name, sort)
  values (pg_temp.pst(), '00000000-0000-4000-a000-0000000004c1', 'Station D2 Messung', 1);
insert into public.institution_shift_types (id, institution_id, code, label, starts_at, ends_at, sort)
  values (pg_temp.psh(), '00000000-0000-4000-a000-0000000004c1', 'D2', 'Morgen D2', '08:00', '12:00', 1);
insert into public.institution_staffing_rules (institution_id, station_id, shift_type_id, required_total, required_grade,
                                               required_grade_count, example)
  values ('00000000-0000-4000-a000-0000000004c1', pg_temp.pst(), pg_temp.psh(), 1, null, 0, true);
insert into public.institution_gap_orders (institution_id, station_id, shift_type_id, work_date, client_account_id,
                                           state, order_id, prepared_by, sent_by, sent_at)
select '00000000-0000-4000-a000-0000000004c1', pg_temp.pst(), pg_temp.psh(), (p.starts_at at time zone 'Europe/Zurich')::date,
       pg_temp.ca(), 'sent', p.id, '00000000-0000-4000-a000-0000000009e8', '00000000-0000-4000-a000-0000000009e8',
       private.now()
from public.partner_requests p
where p.client_account_id = pg_temp.ca()
  and (p.starts_at at time zone 'Europe/Zurich')::date between date '2026-12-01' and date '2027-01-11';
analyze public.institution_gap_orders;
select count(*) sent_gap_orders,
       count(*) filter (where exists (select 1 from public.order_takes k where k.order_id = g.order_id and k.released_at is null))
         with_live_take
from public.institution_gap_orders g where g.station_id = pg_temp.pst();
