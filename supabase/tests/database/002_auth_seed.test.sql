-- T8: synthetic sign-in accounts exist locally and auth data is not exposed to anon.
begin;
create extension if not exists pgtap with schema extensions;

select plan(4);

select is(
  (select count(*)::int from auth.users where email like '%@navora.test' and email_confirmed_at is not null),
  28,
  'twenty-eight confirmed synthetic test users are seeded (admin.test for ADM1, assist.test for F7, teamc.test for ADM2 part b, admind.test and ohnequal.test for UX2-22/-23, teame.test and opsf.test for AIG1 part b, teamf.test for AIG1-C2, opsg.test for AIG1-C5, teamh.test for PLAN3 part b, opsbs.test, pflegebs.test and assistbs.test for BD Q-BD-2, kundebs.test for BK-a, a client account member only, kolleginbs.test for BK-c2, a second HF nurse of Testteam Basel, heim60.test for HD-3a CGR-284 (b), lead of a second empty synthetic home, stationsleitung.test, stationsleitung2.test and mitarbeit.test for HEIM-ACL, no membership until the home lead gives them a station access, teamw.test for TEAM-AUTOPLAN-2, privatbs.test, spitalbs.test, heimkundebs.test and zweikontenbs.test for AG-1, client account members only, one account per kind and one person with two accounts)'
);

select is(
  (select count(*)::int from auth.users where email not like '%@navora.test'),
  0,
  'no non-test accounts in the seed'
);

select is(
  (select count(*)::int from auth.identities where provider = 'email'),
  28,
  'each test user has an email identity'
);

select ok(
  not has_table_privilege('anon', 'auth.users', 'select'),
  'anon has no SELECT privilege on auth.users'
);

select * from finish();
rollback;
