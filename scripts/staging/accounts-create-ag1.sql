-- AG-1 S6 (contract docs/engineering/contract-drafts/AG-1.md §2 S6, §7 AG-Q6; FE-175 (b)): one synthetic staging client
-- per client kind for the staging smoke's path 28, in Testorganisation S (simulation, synthetic data only). The same
-- rows as AG-1 S5 in supabase/seed.sql (same ids, names and kinds), each account with exactly one member, none of them an
-- organisation member or a home lead (T-2):
--   privatbs.test    (…a101) → «Haushalt Muster (synthetisch)», household (…a121)
--   spitalbs.test    (…a102) → «Spital Basel Station 3 (synthetisch)», hospital_ward (…a122)
--   heimkundebs.test (…a103) → «Testheim Birs (synthetisch, Auftraggeber)», home, no home linked (…a123)
--
-- Included by accounts-lock.sql inside its transaction, only if STAGING_SMOKE_PW_AG1 is set; never run on its own
-- against staging. No commit, no rollback and no password here: a new account is created WITHOUT a password and
-- accounts-lock.sql sets the founder's password in the same transaction (one secret for the three accounts, as
-- STAGING_SMOKE_PW_ADMINBS for two; built as proposed, `po` and the founder decide AG-Q6 at the release).
--   * An account that exists is left exactly as it is, and so are its client account and membership.
--   * Refused, with nothing changed: Testorganisation S missing or not a simulation; an e-mail or id used by another
--     account; a client account id already present without its account.
-- Not a schema change and not the seed (ADR-190). Fixture values, no real person, no real client.
do $create$
declare
  c_org constant uuid := '00000000-0000-4000-b000-000000000019';
  r record;
begin
  if not exists (select 1 from public.organizations where id = c_org and simulation) then
    raise exception 'accounts-create-ag1: Testorganisation S is missing or not a simulation; nothing changed';
  end if;
  for r in
    select * from (values
      ('00000000-0000-4000-a000-00000000a101'::uuid, '00000000-0000-4000-a000-00000000a111'::uuid,
       '00000000-0000-4000-a000-00000000a121'::uuid, 'privatbs.test@navora.test', 'Haushalt Muster (synthetisch)', 'household'),
      ('00000000-0000-4000-a000-00000000a102'::uuid, '00000000-0000-4000-a000-00000000a112'::uuid,
       '00000000-0000-4000-a000-00000000a122'::uuid, 'spitalbs.test@navora.test', 'Spital Basel Station 3 (synthetisch)', 'hospital_ward'),
      ('00000000-0000-4000-a000-00000000a103'::uuid, '00000000-0000-4000-a000-00000000a113'::uuid,
       '00000000-0000-4000-a000-00000000a123'::uuid, 'heimkundebs.test@navora.test', 'Testheim Birs (synthetisch, Auftraggeber)', 'home')
    ) v (c_user, c_identity, c_client, c_email, c_name, c_kind)
  loop
    if exists (select 1 from auth.users u where (u.id = r.c_user) is distinct from (u.email = r.c_email)) then
      raise exception 'accounts-create-ag1: the e-mail or the id of % belongs to another account; nothing changed', r.c_email;
    end if;
    continue when exists (select 1 from auth.users u where u.id = r.c_user);  -- exists: left exactly as it is
    if exists (select 1 from auth.identities where id = r.c_identity)
       or exists (select 1 from public.client_accounts where id = r.c_client) then
      raise exception 'accounts-create-ag1: an id of the client account or identity of % is already used; nothing changed', r.c_email;
    end if;
    -- The four token columns are '' as in the seed: GoTrue cannot read null there. No password.
    insert into auth.users (
      instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
      raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
      confirmation_token, recovery_token, email_change_token_new, email_change
    ) values
      ('00000000-0000-0000-0000-000000000000', r.c_user, 'authenticated', 'authenticated', r.c_email, '', now(),
       '{"provider":"email","providers":["email"]}', '{}', now(), now(), '', '', '', '');
    insert into auth.identities (id, user_id, provider_id, identity_data, provider, last_sign_in_at, created_at, updated_at) values
      (r.c_identity, r.c_user, r.c_user::text,
       jsonb_build_object('sub', r.c_user::text, 'email', r.c_email, 'email_verified', true), 'email', now(), now(), now());
    insert into public.client_accounts (id, organization_id, display_name, client_kind)
      values (r.c_client, c_org, r.c_name, r.c_kind);
    insert into public.client_account_members (client_account_id, user_id) values (r.c_client, r.c_user);
  end loop;
end
$create$;
