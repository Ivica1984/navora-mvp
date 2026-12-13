select pg_temp.measure('a_client_orders', '00000000-0000-4000-a000-0000000009e8', 'select * from public.client_orders()');
select pg_temp.measure('b_team_order_offers_m1', pg_temp.m(1)::text, 'select * from public.team_order_offers()');
