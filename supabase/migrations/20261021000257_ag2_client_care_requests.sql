-- AG-2 S1, S2 (contract docs/engineering/contract-drafts/AG-2.md §2, §3; FE-175 (b), question card AG-Q1 «Ja, mit
-- Abklärung», AG-Q5 «Beides, je nach Fall»): a client sends a care request herself, and reads its state.
--
-- (1) public.client_care_requests: one row per client-sent request, linking the client account to an ordinary intake row
--     of public.partner_requests (order_kind is null). A care request is never an order: every order reader keys on
--     order_kind is not null (take_order, client_orders, client_order_counts, client_order_days, order_cover_on,
--     derived_exceptions_of, institution_withdraw_gap_order), so none of them can see or take it, and
--     partner_requests_order_shape is unchanged. RLS on, no table grant to any app role, LEAVE1 restrictive policy,
--     append-only, audited.
-- (2) public.request_care_at_home: security definer, search_path ''. Member check private.is_client_member (includes the
--     LEAVE1 access end). Kind must fit the account: 'self' only for a household account, 'hospital_discharge' only for a
--     hospital ward account; a home account gets kind_not_allowed. 'self' needs p_for_self = true, otherwise
--     representation_open (AG-Q2, `lca`: a request for another person stays refused). Urgency as the referrer states it
--     (niedrig, mittel, hoch; urgency_source referrer_stated, as record_partner_request). Postcode from public.postcodes
--     inside an active region of the account's organisation. Wished start not before today (Zurich). Fixed title and
--     need text: no free text, no care content (treatment care and acute and transitional care stay with `cra`/`lca`).
--     Idempotent per key through the command audit (private.begin_command).
--     The first care visit still needs the case's needs assessment: public.plan_visit (assessment_first, order_required)
--     and private.generate_case_plan are unchanged and apply to the case this request may become (pgTAP 265).
-- (3) public.client_care_requests(): her own requests only (private.is_client_member), state from the intake row in a code
--     (received, in_review, case_opened, closed); no case content, no team.
-- Idempotent: create table if not exists, constraints by name, drop ... if exists before create, create or replace function,
-- revoke and grant repeated. Way back: drop the two functions and the table (no other object depends on them).
-- Synthetic data only.

-- 1. Table -----------------------------------------------------------------------------------------------------------------
create table if not exists public.client_care_requests (
  id                 uuid        primary key default gen_random_uuid(),
  organization_id    uuid        not null,
  client_account_id  uuid        not null,
  partner_request_id uuid        not null,
  kind               text        not null,
  requested_by       uuid        not null,
  requested_at       timestamptz not null default private.now()
);
do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'client_care_requests_kind_check') then
    alter table public.client_care_requests add constraint client_care_requests_kind_check
      check (kind in ('self', 'hospital_discharge'));
  end if;
  if not exists (select 1 from pg_constraint where conname = 'client_care_requests_request_key') then
    alter table public.client_care_requests add constraint client_care_requests_request_key unique (partner_request_id);
  end if;
  if not exists (select 1 from pg_constraint where conname = 'client_care_requests_account_same_org') then
    alter table public.client_care_requests add constraint client_care_requests_account_same_org
      foreign key (client_account_id, organization_id) references public.client_accounts (id, organization_id);
  end if;
  if not exists (select 1 from pg_constraint where conname = 'client_care_requests_request_same_org') then
    alter table public.client_care_requests add constraint client_care_requests_request_same_org
      foreign key (partner_request_id, organization_id) references public.partner_requests (id, organization_id);
  end if;
end;
$$;
create index if not exists client_care_requests_account_idx
  on public.client_care_requests (client_account_id, requested_at desc);
comment on table public.client_care_requests is
  'AG-2 (FE-175): a care request a client sent herself (kind self: household; hospital_discharge: hospital ward). Links '
  'the client account to an intake row of partner_requests with order_kind null, never an order. Append-only; no grant '
  'to app roles; written by public.request_care_at_home, read by public.client_care_requests().';
alter table public.client_care_requests enable row level security;
revoke all on public.client_care_requests from public, anon, authenticated, service_role;
drop policy if exists leave1_access_open on public.client_care_requests;
create policy leave1_access_open on public.client_care_requests as restrictive for all to authenticated
  using (not (select private.access_ended((select auth.uid()))));  -- LEAVE1-3
drop trigger if exists client_care_requests_append_only on public.client_care_requests;
create trigger client_care_requests_append_only before update or delete on public.client_care_requests
  for each row execute function private.aig1_append_only();
drop trigger if exists client_care_requests_no_truncate on public.client_care_requests;
create trigger client_care_requests_no_truncate before truncate on public.client_care_requests
  for each statement execute function private.aig1_append_only();
drop trigger if exists audit_client_care_requests on public.client_care_requests;
create trigger audit_client_care_requests after insert on public.client_care_requests
  for each row execute function private.write_audit_event('client_account_id', 'partner_request_id', 'kind');
insert into private.audit_value_classes (table_name, key, class) values
  ('client_care_requests', 'client_account_id', 'code'),
  ('client_care_requests', 'partner_request_id', 'code'),
  ('client_care_requests', 'kind', 'code')
on conflict (table_name, key) do nothing;

-- 2. Command ---------------------------------------------------------------------------------------------------------------
create or replace function public.request_care_at_home(
  p_client_account_id uuid,
  p_kind              text,
  p_for_self          boolean,
  p_postcode          text,
  p_urgency           text,
  p_wished_start      date,
  p_idempotency_key   uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid      uuid := (select auth.uid());
  acct     public.client_accounts;
  pc       public.postcodes;
  problems text[] := '{}';
  req_id   uuid;
begin
  if uid is null or p_client_account_id is null or not private.is_client_member(p_client_account_id) then
    return jsonb_build_object('result', 'rejected');
  end if;
  if private.begin_command('request_care_at_home', p_idempotency_key) then
    perform private.end_command('duplicate');
    return jsonb_build_object('result', 'duplicate');
  end if;

  select * into acct from public.client_accounts where id = p_client_account_id;
  if not ((p_kind = 'self' and acct.client_kind = 'household')
          or (p_kind = 'hospital_discharge' and acct.client_kind = 'hospital_ward')) then
    perform private.end_command('rejected');
    return jsonb_build_object('result', 'rejected', 'reason', 'kind_not_allowed');
  end if;
  -- AG-Q2 (`lca`): a request for another person (relative, deputy) stays refused until the representation basis is decided.
  if p_kind = 'self' and p_for_self is not true then
    perform private.end_command('rejected');
    return jsonb_build_object('result', 'rejected', 'reason', 'representation_open');
  end if;

  if p_urgency is null or p_urgency not in ('niedrig', 'mittel', 'hoch') then
    problems := array_append(problems, 'urgency');
  end if;
  if p_wished_start is null then
    problems := array_append(problems, 'missing_start');
  elsif p_wished_start < (private.at_zurich(private.now()))::date then
    problems := array_append(problems, 'start_in_past');
  end if;
  if nullif(btrim(p_postcode), '') is null then
    problems := array_append(problems, 'missing_postcode');
  else
    select * into pc from public.postcodes where postcode = btrim(p_postcode);
    if pc.postcode is null then
      problems := array_append(problems, 'postcode_not_in_list');
    elsif not exists (select 1 from public.regions r
                      where r.organization_id = acct.organization_id and r.name = pc.region_name and r.active) then
      problems := array_append(problems, 'postcode_outside_regions');
    end if;
  end if;
  if cardinality(problems) > 0 then
    perform private.end_command('invalid');
    return jsonb_build_object('result', 'invalid', 'problems', to_jsonb(problems));
  end if;

  insert into public.partner_requests
    (organization_id, partner_name, partner_type, region, city, postcode, urgency, urgency_source,
     referrer_requested_start, request_title, need_summary, status)
  values
    (acct.organization_id, acct.display_name,
     case p_kind when 'self' then 'Privatperson, selbst' else 'Spital, Austritt' end,
     pc.region_name, pc.place_name, pc.postcode, p_urgency, 'referrer_stated', p_wished_start,
     case p_kind when 'self' then 'Pflege zu Hause angefragt (Privatperson, selbst)'
                 else 'Austritt nach Hause gemeldet (Spital)' end,
     'Vom Auftraggeber selbst gesendet. Vor jedem Pflegeeinsatz: Bedarfsabklärung durch eine Pflegefachperson.',
     'open')
  returning id into req_id;

  insert into public.client_care_requests (organization_id, client_account_id, partner_request_id, kind, requested_by)
  values (acct.organization_id, p_client_account_id, req_id, p_kind, uid);

  perform private.end_command('ok');
  return jsonb_build_object('result', 'ok', 'request_id', req_id);
end;
$$;
revoke all on function public.request_care_at_home(uuid, text, boolean, text, text, date, uuid)
  from public, anon, authenticated, service_role;
grant execute on function public.request_care_at_home(uuid, text, boolean, text, text, date, uuid) to authenticated;

-- 3. Read ------------------------------------------------------------------------------------------------------------------
create or replace function public.client_care_requests()
returns table (request_id uuid, client_account_id uuid, kind text, requested_at timestamptz, postcode text,
               place_name text, wished_start date, state text)
language sql
stable
security definer
set search_path = ''
as $$
  -- LEAVE1-3: private.is_client_member includes the access end, so a person whose access ended reads nothing.
  -- IPA1-8: the referrer's date is shown back to her only; it never orders, filters or sets a deadline.
  select r.partner_request_id, r.client_account_id, r.kind, r.requested_at, p.postcode, p.city,
         p.referrer_requested_start,
         case when p.converted_case_id is not null or p.status = 'converted' then 'case_opened'
              when p.status = 'open' then 'received'
              when p.status = 'ready_to_convert' then 'in_review'
              else 'closed' end
    from public.client_care_requests r
    join public.partner_requests p on p.id = r.partner_request_id and p.organization_id = r.organization_id
   where private.is_client_member(r.client_account_id)
   order by r.requested_at desc
   limit 50;
$$;
revoke all on function public.client_care_requests() from public, anon, authenticated, service_role;
grant execute on function public.client_care_requests() to authenticated;
