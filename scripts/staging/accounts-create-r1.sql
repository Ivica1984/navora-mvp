-- READ-COST-3 R1 (brief docs/agents/briefs/READ-COST-3.md Q2 and Q9, `po` 2026-12-26 06:39; FE-173 (1)): a fresh
-- synthetic client login, client account and simulation home for the staging smoke's order and plan paths, in
-- Testorganisation S (simulation, synthetic data only). The old smoke client kundebs.test and its rows stay exactly as
-- they are (nothing deleted, history and audit kept); only the paths that switch stop reading them.
--   kunde2bs.test (…9d2): lead of the home «Testheim Rhein R1 (synthetisch)» (…4d1) and member of its client account
--                         (…3d1). The same rows as kundebs.test has in supabase/seed.sql: client account of kind
--                         «home», its three synthetic shift plans, the home tenant (simulation) and the lead membership.
--                         No stations, no staff: the home loads the synthetic example itself («Beispieldaten laden»),
--                         as the smoke paths already do on an empty home.
--
-- Included by accounts-lock.sql inside its transaction, only if STAGING_SMOKE_PW_KUNDE2BS is set; never run on its own
-- against staging. No commit, no rollback and no password here: the account is created WITHOUT a password (nobody can
-- sign in) and accounts-lock.sql sets the founder's password in the same transaction.
--   * An account that exists is left exactly as it is, and so are its client account and home: a later run never
--     restores a membership or a row that was changed in the app in the meantime.
--   * Refused, with nothing changed: Testorganisation S missing or not a simulation; the e-mail or one of the ids used
--     by another account; the client account or home id already present without this account.
-- Not a schema change and not the seed (ADR-190). Fixture values, no real person, no real home.
do $create$
declare
  c_org      constant uuid := '00000000-0000-4000-b000-000000000019';
  c_user     constant uuid := '00000000-0000-4000-a000-0000000009d2';
  c_identity constant uuid := '00000000-0000-4000-a000-0000000009d3';
  c_client   constant uuid := '00000000-0000-4000-a000-0000000003d1';
  c_home     constant uuid := '00000000-0000-4000-a000-0000000004d1';
  c_email    constant text := 'kunde2bs.test@navora.test';
  c_name     constant text := 'Testheim Rhein R1 (synthetisch)';
begin
  if not exists (select 1 from public.organizations where id = c_org and simulation) then
    raise exception 'accounts-create-r1: Testorganisation S is missing or not a simulation; nothing changed';
  end if;
  if exists (select 1 from auth.users u where (u.id = c_user) is distinct from (u.email = c_email)) then
    raise exception 'accounts-create-r1: the e-mail or the id of % belongs to another account; nothing changed', c_email;
  end if;
  if exists (select 1 from auth.users u where u.id = c_user) then
    return;  -- exists: left exactly as it is
  end if;
  if exists (select 1 from auth.identities where id = c_identity)
     or exists (select 1 from public.client_accounts where id = c_client)
     or exists (select 1 from public.institutions where id = c_home) then
    raise exception 'accounts-create-r1: an id of the R1 client account, home or identity is already used; nothing changed';
  end if;

  -- The four token columns are '' as in the seed: GoTrue cannot read null there. No password.
  insert into auth.users (
    instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
    raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
    confirmation_token, recovery_token, email_change_token_new, email_change
  ) values
    ('00000000-0000-0000-0000-000000000000', c_user, 'authenticated', 'authenticated', c_email, '', now(),
     '{"provider":"email","providers":["email"]}', '{}', now(), now(), '', '', '', '');
  insert into auth.identities (id, user_id, provider_id, identity_data, provider, last_sign_in_at, created_at, updated_at) values
    (c_identity, c_user, c_user::text,
     jsonb_build_object('sub', c_user::text, 'email', c_email, 'email_verified', true), 'email', now(), now(), now());

  insert into public.client_accounts (id, organization_id, display_name, client_kind) values (c_client, c_org, c_name, 'home');
  insert into public.client_account_members (client_account_id, user_id) values (c_client, c_user);
  insert into public.client_shift_plans (client_account_id, label, starts_at, ends_at, source) values
    (c_client, 'Früh', time '07:00', time '15:30', 'synthetic'),
    (c_client, 'Spät', time '14:30', time '23:00', 'synthetic'),
    (c_client, 'Nacht', time '22:00', time '07:00', 'synthetic');
  insert into public.institutions (id, display_name, kind, simulation) values (c_home, c_name, 'home', true);
  update public.client_accounts set institution_id = c_home where id = c_client;
  insert into public.institution_members (institution_id, user_id, role) values (c_home, c_user, 'lead');
end
$create$;
