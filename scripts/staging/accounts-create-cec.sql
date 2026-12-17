-- STG-CEC-ADMIN (docs/engineering/STG-CEC-ADMIN_STEPS.md; brief CONTRACT-END-COVER.md): the two synthetic accounts the
-- staging path of a recorded contract end needs, in Testorganisation S (simulation, synthetic data only):
--   adminbs.test    (…9ee): administrator. Only an administrator may record a contract end. Not in supabase/seed.sql.
--   kolleginbs.test (…9ec): registered nurse of Testteam Basel, the person whose contract ends. Same rows as in
--                           supabase/seed.sql. Never pflegebs.test: the other smoke paths need her shifts.
--
-- Included by accounts-lock.sql inside its transaction, only if STAGING_SMOKE_PW_ADMINBS is set; never run on its own
-- against staging. No commit, no rollback and no password here: an account is created WITHOUT a password (nobody can
-- sign in) and accounts-lock.sql sets the founder's password in the same transaction.
--   * An account that exists is left exactly as it is: a later run never restores a role, a team or an access that was
--     ended in the app in the meantime.
--   * Refused, with nothing changed: Testorganisation S missing or not a simulation, Testteam Basel missing, or one of
--     the two e-mails or ids used by another account.
-- Not a schema change and not the seed (ADR-190). Fixture values for synthetic people, no statement about a real
-- qualification (as in the seed).
do $create$
declare
  c_org   constant uuid := '00000000-0000-4000-b000-000000000019';
  c_team  constant uuid := '00000000-0000-4000-a000-0000000001b9';
  c_admin constant uuid := '00000000-0000-4000-a000-0000000009ee';
  c_nurse constant uuid := '00000000-0000-4000-a000-0000000009ec';
  a record;
begin
  if not exists (select 1 from public.organizations where id = c_org and simulation) then
    raise exception 'accounts-create-cec: Testorganisation S is missing or not a simulation; nothing changed';
  end if;
  if not exists (select 1 from public.teams where id = c_team and organization_id = c_org) then
    raise exception 'accounts-create-cec: Testteam Basel is missing; nothing changed';
  end if;

  for a in select * from (values
      (c_admin, '00000000-0000-4000-a000-0000000009fe'::uuid, 'adminbs.test@navora.test', 'admin'),
      (c_nurse, '00000000-0000-4000-a000-0000000009fc'::uuid, 'kolleginbs.test@navora.test', 'nurse'))
    as t (user_id, identity_id, email, org_role)
  loop
    if exists (select 1 from auth.users u where (u.id = a.user_id) is distinct from (u.email = a.email)) then
      raise exception 'accounts-create-cec: the e-mail or the id of % belongs to another account; nothing changed', a.email;
    end if;
    continue when exists (select 1 from auth.users u where u.id = a.user_id);

    -- The four token columns are '' as in the seed: GoTrue cannot read null there. No password.
    insert into auth.users (
      instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
      raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
      confirmation_token, recovery_token, email_change_token_new, email_change
    ) values
      ('00000000-0000-0000-0000-000000000000', a.user_id, 'authenticated', 'authenticated', a.email, '', now(),
       '{"provider":"email","providers":["email"]}', '{}', now(), now(), '', '', '', '');
    insert into auth.identities (id, user_id, provider_id, identity_data, provider, last_sign_in_at, created_at, updated_at) values
      (a.identity_id, a.user_id, a.user_id::text,
       jsonb_build_object('sub', a.user_id::text, 'email', a.email, 'email_verified', true), 'email', now(), now(), now());
    insert into public.organization_memberships (organization_id, user_id, role) values (c_org, a.user_id, a.org_role);

    if a.user_id = c_nurse then
      insert into public.team_memberships (team_id, user_id, qualification) values (c_team, c_nurse, 'registered_nurse');
      insert into public.member_profiles (organization_id, user_id, display_name, updated_by) values
        (c_org, c_nurse, 'Kollegin Basel S', c_nurse);
      insert into public.member_qualification_evidence (organization_id, user_id, requirement, grade, state, synthetic, valid_until) values
        (c_org, c_nurse, 'grade', 'nurse_hf_fh', 'verified', true, null),
        (c_org, c_nurse, 'practice_licence', null, 'verified', true, null);
    end if;
  end loop;
end
$create$;
