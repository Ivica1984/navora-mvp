// HD-3b-0 scope (5), database parity (AUT-254): generates supabase/tests/database/192_hd3b0_candidate_parity.test.sql.
// Each case rebuilds a synthetic home in the database through the real commands (stations, shift types, limits, staffing
// rules, persons, Pensum and shift model, absences, monthly targets, stored assignments), then hands the candidate rows
// to `public.institution_apply_draft` and expects 0 refusals. Everything runs in the test transaction (rollback).
// The unit test `hd3b0-pgtap-drift.test.ts` fails when the checked-in SQL and this generator differ.
// External orders of a fixture are not rebuilt: neither the draft nor the candidate proposes a row in such a cell
// (asserted in hd3b0-candidate.test.ts), so they change no row of the parity check.
import type { DraftInput, DraftRow } from "@/features/home-plan/draft";

export const PGTAP_FILE = "supabase/tests/database/192_hd3b0_candidate_parity.test.sql";

export type ParityCase = {
  key: string;
  title: string;
  input: DraftInput;
  stations: { id: string; name: string }[];
  rules: { station_id: string; shift_type_id: string; required_total: number; required_grade: string | null; required_grade_count: number }[];
  existing: DraftRow[];
  rows: DraftRow[];
};

const q = (s: string) => `'${s.replace(/'/g, "''")}'`;
const lit = (v: string | number | null) => (v === null ? "null" : typeof v === "number" ? String(v) : q(v));

function caseSql(c: ParityCase, n: number): { sql: string; tests: number } {
  const inst = `00000000-0000-4000-b192-0000000000${String(n).padStart(2, "0")}`;
  const lead = `00000000-0000-4000-b192-0000000001${String(n).padStart(2, "0")}`;
  const apply = `00000000-0000-4000-b192-0000000002${String(n).padStart(2, "0")}`;
  const L: string[] = [];
  // Fixture ids are keyed per case, so two cases may rebuild the same fixture (HD-3b-0-H: repair and optimizer rows).
  const K = (id: string) => `${n}:${id}`;
  const step = (label: string, sqlText: string, idKey?: string, idField?: string) => {
    L.push(
      `select pg_temp.run(${q(`${c.key}: ${label}`)}, ${q(lead)}, ${q(sqlText)}${idKey ? `, ${q(idKey)}, ${q(idField!)}` : ""});`,
    );
  };
  const fmt = (fn: string, args: string[]) => `select public.${fn}(${args.join(", ")})`;
  L.push(`-- ${c.title}`);
  L.push(`insert into auth.users (id, email) values (${q(lead)}, ${q(`lead.hd3b0-${n}@navora.test`)});`);
  L.push(
    `insert into public.institutions (id, display_name, kind, simulation) values (${q(inst)}, ${q(`Testheim HD-3b-0 ${c.key} (synthetisch)`)}, 'home', true);`,
  );
  L.push(`insert into public.institution_members (institution_id, user_id, role) values (${q(inst)}, ${q(lead)}, 'lead');`);
  for (const s of c.stations) step(`station ${s.name}`, fmt("institution_add_station", [lit(inst), lit(s.name)]), K(s.id), "station_id");
  for (const t of c.input.shiftTypes) {
    if (t.shift_class === "split") {
      step(
        `split type ${t.code}`,
        fmt("institution_set_split_shift_type", [lit(inst), lit(t.code), lit(t.label), lit(t.starts_at), lit(t.block1_ends_at!), lit(t.block2_starts_at!), lit(t.ends_at)]),
        K(t.id),
        "shift_type_id",
      );
    } else {
      step(`type ${t.code}`, fmt("institution_set_shift_type", [lit(inst), lit(t.code), lit(t.label), lit(t.starts_at), lit(t.ends_at)]), K(t.id), "shift_type_id");
      if (t.shift_class) {
        L.push(
          `select pg_temp.run(${q(`${c.key}: class ${t.code}`)}, ${q(lead)}, format('select public.institution_set_shift_class(%L, %L, %L::jsonb)', pg_temp.id(${q(K(t.id))}), ${q(t.shift_class)}, pg_temp.exp_class(pg_temp.id(${q(K(t.id))}))));`,
        );
      }
    }
  }
  const lim = c.input.limits;
  L.push(
    `select pg_temp.run(${q(`${c.key}: limits`)}, ${q(lead)}, format('select public.institution_set_planning_limits(%L, ${lim.minRestHours}, ${lim.maxConsecutiveDays}, ${(lim.fullTimeMinutesPerWeek as number) / 60}, %L::jsonb)', ${q(inst)}::uuid, pg_temp.exp_limits(${q(inst)}::uuid)));`,
  );
  for (const r of c.rules) {
    L.push(
      `select pg_temp.run(${q(`${c.key}: rule`)}, ${q(lead)}, format('select public.institution_set_staffing_rule(%L, %L, %L, ${r.required_total}, ${r.required_grade ? `%L` : "null"}, ${r.required_grade_count})', ${q(inst)}::uuid, pg_temp.id(${q(K(r.station_id))}), pg_temp.id(${q(K(r.shift_type_id))})${r.required_grade ? `, ${q(r.required_grade)}` : ""}));`,
    );
  }
  for (const p of c.input.staff) {
    step(`person ${p.display_name}`, fmt("institution_add_staff", [lit(inst), lit(p.display_name), lit(p.grade), "null"]), K(p.id), "staff_id");
    if (p.pensum_pct !== null || p.shift_model !== "any") {
      L.push(
        `select pg_temp.run(${q(`${c.key}: planning ${p.display_name}`)}, ${q(lead)}, format('select public.institution_set_staff_planning(%L, ${p.pensum_pct ?? "null"}, %L, %L::jsonb)', pg_temp.id(${q(K(p.id))}), ${q(p.shift_model)}, pg_temp.exp_staff(pg_temp.id(${q(K(p.id))}))));`,
      );
    }
    if (!p.active) {
      L.push(`select pg_temp.run(${q(`${c.key}: inactive ${p.display_name}`)}, ${q(lead)}, format('select public.institution_set_staff_active(%L, false)', pg_temp.id(${q(K(p.id))})));`);
    }
  }
  for (const a of c.input.absences) {
    L.push(
      `select pg_temp.run(${q(`${c.key}: absence`)}, ${q(lead)}, format('select public.institution_record_absence(%L, %L, %L, %L, %L)', ${q(inst)}::uuid, pg_temp.id(${q(K(a.staff_id))}), ${q(a.starts_on)}, ${q(a.ends_on)}, 'vacation'));`,
    );
  }
  for (const m of c.input.monthTargets ?? []) {
    L.push(
      `select pg_temp.run(${q(`${c.key}: monthly target`)}, ${q(lead)}, format('select public.institution_set_monthly_target(%L, %L, ${m.target_minutes}, %L::jsonb)', pg_temp.id(${q(K(m.staff_id))}), ${q(m.month)}, '{"target_minutes": null}'));`,
    );
  }
  for (const e of c.existing) {
    L.push(
      `select pg_temp.run(${q(`${c.key}: stored assignment`)}, ${q(lead)}, format('select public.institution_assign_staff(%L, %L, %L, %L, %L, null)', ${q(inst)}::uuid, pg_temp.id(${q(K(e.station_id))}), pg_temp.id(${q(K(e.shift_type_id))}), ${q(e.date)}, pg_temp.id(${q(K(e.staff_id))})));`,
    );
  }
  const values = c.rows.map((r) => `(${q(r.date)}, ${q(K(r.station_id))}, ${q(K(r.shift_type_id))}, ${q(K(r.staff_id))})`).join(",\n    ");
  L.push(
    `insert into results select ${q(c.key)}, pg_temp.cmd(${q(lead)}, format('select public.institution_apply_draft(%L, %L, %L::jsonb)', ${q(inst)}::uuid, ${q(apply)}::uuid,
  (select jsonb_agg(jsonb_build_object('date', d, 'station_id', pg_temp.id(s), 'shift_type_id', pg_temp.id(t), 'staff_id', pg_temp.id(p)))
   from (values
    ${values}) v(d, s, t, p))));`,
  );
  L.push(`select is((select r ->> 'result' from results where k = ${q(c.key)}), 'ok', ${q(`${c.key}: institution_apply_draft answers ok`)});`);
  L.push(
    `select is((select jsonb_array_length(r -> 'refused') from results where k = ${q(c.key)}), 0, ${q(`${c.key}: 0 of ${c.rows.length} candidate rows refused`)});`,
  );
  L.push(`select is((select (r ->> 'applied')::int from results where k = ${q(c.key)}), ${c.rows.length}, ${q(`${c.key}: all ${c.rows.length} rows saved`)});`);
  L.push(
    `select is((select count(*)::int from public.institution_audit_events where command = 'institution_apply_draft' and entity_id = ${q(apply)}::uuid), 1, ${q(`${c.key}: one batch audit event, as before`)});`,
  );
  return { sql: L.join("\n"), tests: 4 };
}

export function parityPgtap(cases: ParityCase[]): string {
  const parts = cases.map((c, i) => caseSql(c, i + 1));
  const plan = parts.reduce((n, p) => n + p.tests, 0) + 3;
  return `-- GENERATED by tests/bench/planner/pgtap.ts (HD-3b-0 scope (5), AUT-254; HD-3b-0-H scope (5)). Do not edit by hand: regenerate with
--   BENCH_WRITE_FIXTURES=1 npx vitest run tests/unit/hd3b0-pgtap-drift.test.ts
-- The drift guard (same test, without the variable) fails when this file and the generator differ.
-- Database parity of the solver benchmark: the candidate rows, the optimizer rows (HD-3b-0-H) and the 7-place plan of
-- probe #1922 are taken over by
-- public.institution_apply_draft with 0 refusals; the batch audit event and the access-end check run unchanged.
-- Synthetic data only (every value a «Beispielwert»); rolled back. No migration, no function change.
begin;
create extension if not exists pgtap with schema extensions;

select plan(${plan});

create function pg_temp.act_as(uid text) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true);
  select set_config('request.jwt.claim.sub', uid, true);
$$;
create function pg_temp.as_owner() returns void language sql as $$
  select set_config('request.jwt.claims', '', true);
  select set_config('request.jwt.claim.sub', '', true);
$$;
create function pg_temp.cmd(p_user text, p_sql text) returns jsonb language plpgsql as $$
declare r jsonb;
begin
  perform pg_temp.act_as(p_user);
  execute 'set local role authenticated';
  execute format('select to_jsonb(x) from (%s) s(x)', p_sql) into r;
  execute 'reset role';
  perform pg_temp.as_owner();
  return r;
exception when others then
  execute 'reset role';
  perform pg_temp.as_owner();
  return jsonb_build_object('sqlstate', sqlstate, 'message', sqlerrm);
end $$;
-- What the screen showed (the planning commands take the current values, migration 0188).
create function pg_temp.exp_limits(i uuid) returns jsonb language sql as $exp$
  select jsonb_build_object('min_rest_hours', h.min_rest_hours, 'max_consecutive_days', h.max_consecutive_days,
                            'weekly_target_hours', h.weekly_target_hours) from public.institutions h where h.id = i $exp$;
create function pg_temp.exp_staff(s uuid) returns jsonb language sql as $exp$
  select jsonb_build_object('pensum_pct', p.pensum_pct, 'shift_model', p.shift_model)
  from public.institution_staff p where p.id = s $exp$;
create function pg_temp.exp_class(t uuid) returns jsonb language sql as $exp$
  select jsonb_build_object('shift_class', x.shift_class) from public.institution_shift_types x where x.id = t $exp$;

-- Fixture id -> database id; every setup command and its answer.
create temp table ids (k text primary key, v uuid);
create temp table setup (n serial primary key, step text, res jsonb);
create temp table results (k text primary key, r jsonb);
create function pg_temp.id(k text) returns uuid language sql as $$ select v from ids where ids.k = $1 $$;
create function pg_temp.run(p_step text, p_user text, p_sql text, p_key text default null, p_field text default null)
returns void language plpgsql as $$
declare r jsonb := pg_temp.cmd(p_user, p_sql);
begin
  insert into setup (step, res) values (p_step, r);
  if p_key is not null then insert into ids values (p_key, (r ->> p_field)::uuid); end if;
end $$;

${parts.map((p) => p.sql).join("\n\n")}

select is((select count(*)::int from setup where res ->> 'result' is distinct from 'ok'), 0,
  'every setup command of the parity homes answered ok (no stored assignment needed a confirmation)');
select ok(pg_get_functiondef('public.institution_apply_draft(uuid, uuid, jsonb)'::regprocedure) like '%private.assert_access_open()%',
  'institution_apply_draft still checks the access end first (LEAVE1-3, unchanged)');
select ok(pg_get_functiondef('public.institution_apply_draft(uuid, uuid, jsonb)'::regprocedure) like '%private.institution_audit(p_institution_id, ''institution_apply_draft''%',
  'institution_apply_draft still writes its batch audit event (unchanged)');

select * from finish();
rollback;
`;
}
