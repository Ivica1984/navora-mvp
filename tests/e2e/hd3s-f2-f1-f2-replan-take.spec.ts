import { execFileSync } from "node:child_process";
import { expect, test, type Page } from "@playwright/test";
import { zurichDay } from "./support/durchgang-time";

// HD-3s-F2-F1-F2 e2e (founder order 2026-11-28; `aia` AUT-248, probe #1891; ADR-233; migration 0193): pflegebs takes a
// split order 07:00–11:30 und 16:00–20:00 of «Testheim Rhein» with her own small team «Testteam F1F2 <width>» (with
// kolleginbs), so the two block visits of the take sit in that team and are hers. The colleague asks the day plan with
// «auch zugewiesene neu vorschlagen»: the block visits are no lines (before 0193 they were, and every confirm of them was
// refused `not_open`); the open 12:00 visit (the pause) is proposed for kolleginbs and confirms; the take and its
// visits stay with pflegebs. Fixed, checkable rule, no AI (PLAN3 rule agent). Synthetic local accounts.
// Fixture (local database only): the split order is prepared, sent and taken through the real commands as the home lead
// and as pflegebs; team (created before the send, so it gets an offer), memberships, case and the open visit as the table
// owner. HD-TXT-F2 (UXR-323, migration 0194, ADR-235) adds the status line that names how many visits stay with the
// taking person (steps 2 and 4). Own team per width. Days +8 and +9 (inside the 14-day bound of the day plan; no other spec uses them; checked with
// `grep -rn "zurichDay(" tests/`). Shift code GF6 (GF2, GF3, GF5: other specs).
const PASSWORD = "navora-local-only";
const VIEWER = "kolleginbs.test@navora.test";
const LEAD = "00000000-0000-4000-a000-0000000009e8"; // kundebs, lead of «Testheim Rhein»
const NURSE = "00000000-0000-4000-a000-0000000009e6"; // pflegebs
const COLLEAGUE = "00000000-0000-4000-a000-0000000009ec"; // kolleginbs
const ORG = "00000000-0000-4000-b000-000000000019";
const INST = "00000000-0000-4000-a000-0000000004c1";
const CODE = "GF6";
const DB_URL = process.env.E2E_DB_URL ?? "postgresql://postgres:postgres@127.0.0.1:54322/postgres";
const LOCAL_DB = /^postgres(ql)?:\/\/[^@]+@(127\.0\.0\.1|localhost):54322\//;

function psql(sql: string): string {
  if (!LOCAL_DB.test(DB_URL)) throw new Error("HD-3s-F2-F1-F2 fixture: only the local Supabase database (port 54322)");
  return execFileSync("psql", [DB_URL, "-X", "-q", "-At", "-v", "ON_ERROR_STOP=1", "-c", sql], { encoding: "utf8" }).trim();
}

/** Runs one command as a user (claims + role authenticated, as PostgREST), returns its jsonb result as text. */
function as(user: string, call: string): string {
  if (!LOCAL_DB.test(DB_URL)) throw new Error("HD-3s-F2-F1-F2 fixture: only the local Supabase database (port 54322)");
  const out = execFileSync("psql", [DB_URL, "-X", "-q", "-At", "-v", "ON_ERROR_STOP=1",
    "-c", `select set_config('request.jwt.claims', json_build_object('sub', '${user}', 'role', 'authenticated')::text, false),
                  set_config('request.jwt.claim.sub', '${user}', false)`,
    "-c", "set role authenticated",
    "-c", `select (${call})::text`], { encoding: "utf8" }).trim().split("\n");
  return out[out.length - 1];
}

const teamOf = (width: number) => `00000000-0000-4000-8193-00000000${String(width).padStart(4, "0")}`;
const caseOf = (width: number) => `00000000-0000-4000-8193-00000001${String(width).padStart(4, "0")}`;

function fixture(day: string, width: number): string {
  // A station of the home: the first one if earlier specs created it, else one of this spec.
  psql(`insert into public.institution_stations (institution_id, name, sort)
        select '${INST}', 'Station F1F2', 99
        where not exists (select 1 from public.institution_stations where institution_id = '${INST}');
        insert into public.institution_shift_types (institution_id, code, label, starts_at, block1_ends_at, block2_starts_at,
          ends_at, shift_class, sort)
        values ('${INST}', '${CODE}', 'Geteilt F1F2', '07:00', '11:30', '16:00', '20:00', 'split', 93)
        on conflict do nothing;
        insert into public.institution_staffing_rules (institution_id, station_id, shift_type_id, required_total,
          required_grade, required_grade_count, example)
        select '${INST}', (select id from public.institution_stations where institution_id = '${INST}' order by sort, name limit 1),
               t.id, 1, 'nurse_hf_fh', 1, true
        from public.institution_shift_types t where t.institution_id = '${INST}' and t.code = '${CODE}'
        on conflict do nothing;`);
  const station = psql(`select id from public.institution_stations where institution_id = '${INST}' order by sort, name limit 1`);
  const shift = psql(`select id from public.institution_shift_types where institution_id = '${INST}' and code = '${CODE}'`);
  // Her own small team with the colleague, created before the send so that the order is offered to it.
  psql(`insert into public.teams (organization_id, id, name, region, status, max_distance_km)
        values ('${ORG}', '${teamOf(width)}', 'Testteam F1F2 ${width}', 'Basel-Stadt', 'active', 10) on conflict (id) do nothing;
        insert into public.team_service_postcodes (team_id, postcode) values ('${teamOf(width)}', '4051') on conflict do nothing;
        insert into public.team_memberships (team_id, user_id, qualification)
        values ('${teamOf(width)}', '${NURSE}', 'registered_nurse'), ('${teamOf(width)}', '${COLLEAGUE}', 'registered_nurse')
        on conflict do nothing;`);
  const prep = JSON.parse(as(LEAD, `public.institution_prepare_gap_order('${INST}', '${station}', '${shift}', '${day}')`));
  expect(prep.result, `prepare ${JSON.stringify(prep)}`).toBe("ok");
  const sent = JSON.parse(as(LEAD, `public.institution_send_gap_order('${prep.gap_order_id}', '4051', 'nurse_hf_fh', '{C1}',
    '{}', null, gen_random_uuid())`));
  expect(sent.result, `send ${JSON.stringify(sent)}`).toBe("ok");
  const took = JSON.parse(as(NURSE, `public.take_order('${sent.order_id}', '${teamOf(width)}', '${NURSE}', gen_random_uuid())`));
  expect(took.result, `take ${JSON.stringify(took)}`).toBe("ok");
  // The case (copy of seed case …208) has her as primary nurse; one open visit in the pause.
  psql(`insert into public.cases
        select (jsonb_populate_record(k, jsonb_build_object('id', '${caseOf(width)}', 'organization_id', '${ORG}',
          'assigned_team_id', '${teamOf(width)}', 'first_name', 'Testfall', 'last_name', 'F1F2 ${width}', 'auto_planning', false,
          'primary_nurse_id', '${NURSE}', 'deputy_nurse_id', null, 'proposed_primary_nurse_id', null, 'previous_case_id', null,
          'source_partner_request_id', null))).*
        from public.cases k where k.id = '00000000-0000-4000-a000-000000000208'
        on conflict (id) do nothing;
        insert into public.care_visits (organization_id, case_id, team_id, visit_date, time_start, time_end, services_provided,
          billable, status, planned_minutes_a, responsible_user_id)
        values ('${ORG}', '${caseOf(width)}', '${teamOf(width)}', '${day}', '12:00', '12:30', array['Grundpflege'], false, 'planned', 30, null);`);
  return sent.order_id as string;
}
function cleanup() {
  psql(`delete from public.institution_staffing_rules where shift_type_id in
          (select id from public.institution_shift_types where institution_id = '${INST}' and code = '${CODE}')`);
}

async function signIn(page: Page, email: string) {
  await page.context().clearCookies();
  await page.goto("/login");
  await page.getByLabel("E-Mail").fill(email);
  await page.getByLabel("Passwort").fill(PASSWORD);
  await page.getByRole("button", { name: "Anmelden" }).click();
  await page.waitForURL((url) => !url.pathname.startsWith("/login"));
}
const de = (iso: string) => iso.split("-").reverse().join(".");
async function noSideScroll(page: Page) {
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
}

test.describe.configure({ mode: "serial" });
test.afterAll(() => cleanup());

for (const [width, offset] of [[1440, 8], [390, 9]] as const) {
  test(`HD-3s-F2-F1-F2 at ${width} px: «auch zugewiesene neu vorschlagen» leaves the block visits of her take with her`, async ({ page }) => {
    test.setTimeout(180_000);
    const day = zurichDay(Date.now(), offset);
    const orderId = fixture(day, width);
    const live = () => psql(`select count(*) from public.order_takes where order_id = '${orderId}' and member_id = '${NURSE}'
                               and released_at is null`);
    const blocks = () => psql(`select count(*) from public.care_visits v join public.order_takes t on t.id = v.order_take_id
                                 where t.order_id = '${orderId}' and v.team_id = '${teamOf(width)}' and v.status = 'planned'
                                   and v.responsible_user_id = '${NURSE}'`);
    expect(live()).toBe("1");
    // Precondition: the take wrote its two block visits into this team, assigned to her (so they are «zugewiesen»).
    expect(blocks()).toBe("2");

    // 1. The colleague switches the proposal on and asks for that day with «auch zugewiesene neu vorschlagen».
    await page.setViewportSize({ width, height: 900 });
    await signIn(page, VIEWER);
    await page.goto(`/team/tagesplan?team=${teamOf(width)}`);
    await expect(page.getByRole("heading", { name: `Testteam F1F2 ${width}` })).toBeVisible();
    await page.getByTestId("day-plan-switch").click();
    await expect(page.getByRole("button", { name: "Tag vorschlagen" })).toBeVisible();
    await page.getByLabel("Tag", { exact: true }).fill(day);
    await page.getByLabel("auch zugewiesene neu vorschlagen").check();
    await page.getByRole("button", { name: "Tag vorschlagen" }).click();
    await page.waitForURL(new RegExp(`datum=${day}`));

    // 2. Negative case (was red): no line for a block visit of her take, 07:00 or 16:00; only the open 12:00 visit.
    const lines = page.getByTestId("day-plan-line");
    await expect(lines).toHaveCount(1);
    await expect(lines.filter({ hasText: "07:00" })).toHaveCount(0);
    await expect(lines.filter({ hasText: "16:00" })).toHaveCount(0);
    const line1200 = lines.filter({ hasText: "12:00" });
    await expect(line1200.getByTestId("day-plan-reason")).toHaveText("freie Kapazität");
    // HD-TXT-F2: the two left-out block visits are named by number only, in a status line (no person, order, time).
    const held = page.getByTestId("day-plan-held-by-take");
    await expect(held).toHaveCount(1);
    // HD-TXT-F3 (UXR-330, CGR-296 (a)): the line sits in the always-rendered live region; plural per visit.
    await expect(page.getByTestId("day-plan-status")).toHaveAttribute("role", "status");
    await expect(page.getByTestId("day-plan-status").getByTestId("day-plan-held-by-take")).toHaveCount(1);
    await expect(held).toHaveText("2 Einsätze gehören je zu einer laufenden Übernahme und bleiben jeweils bei der Person, die ihn übernommen hat.");
    await noSideScroll(page);

    // 3. What is proposed confirms; no refusal; the take and its block visits stay hers.
    await line1200.getByRole("button", { name: "Bestätigen", exact: true }).click();
    await expect(line1200.getByTestId("day-plan-decision")).toHaveText("bestätigt");
    await expect(page.getByTestId("day-plan-refusal")).toHaveCount(0);
    expect(psql(`select coalesce(responsible_user_id::text, '-') from public.care_visits
                   where case_id = '${caseOf(width)}' and to_char(time_start, 'HH24:MI') = '12:00'`)).toBe(COLLEAGUE);
    expect(blocks()).toBe("2");
    expect(live()).toBe("1");
    await noSideScroll(page);

    // 4. HD-TXT-F2 negatives: without «auch zugewiesene» nothing is left out because of the take, so no status line; a
    //    day of this team without a take shows none either.
    await page.getByLabel("Tag", { exact: true }).fill(day);
    await page.getByLabel("auch zugewiesene neu vorschlagen").uncheck();
    await page.getByRole("button", { name: "Tag vorschlagen" }).click();
    // HD-TXT-F3 (UXR-329 (b)): the refusal names the asked day.
    await expect(page.getByTestId("day-plan-error")).toHaveText(`Am ${de(day)} ist kein Einsatz offen.`);
    await expect(page.getByTestId("day-plan-held-by-take")).toHaveCount(0);
    // UXR-330: the live region exists, empty, when there is no line.
    await expect(page.getByTestId("day-plan-status")).toHaveText("");
    const other = zurichDay(Date.now(), offset + 2);
    await page.getByLabel("Tag", { exact: true }).fill(other);
    await page.getByLabel("auch zugewiesene neu vorschlagen").check();
    await page.getByRole("button", { name: "Tag vorschlagen" }).click();
    await expect(page.getByTestId("day-plan-error")).toHaveText(`Am ${de(other)} ist kein Einsatz offen.`);
    await expect(page.getByTestId("day-plan-held-by-take")).toHaveCount(0);
    expect(blocks()).toBe("2");
    await noSideScroll(page);

    // 5. HD-TXT-F3 (UXR-329 (a)): only take visits left on the asked day (the 12:00 visit suspended): the answer comes
    //    first («Am … ist kein Einsatz offen.»), then its reason (the take line), in this order on the screen.
    psql(`update public.care_visits set suspended_at = now() where case_id = '${caseOf(width)}'
            and to_char(time_start, 'HH24:MI') = '12:00'`);
    await page.getByLabel("Tag", { exact: true }).fill(day);
    await page.getByLabel("auch zugewiesene neu vorschlagen").check();
    await page.getByRole("button", { name: "Tag vorschlagen" }).click();
    const refusal = page.getByTestId("day-plan-error");
    await expect(refusal).toHaveText(`Am ${de(day)} ist kein Einsatz offen.`);
    const heldAgain = page.getByTestId("day-plan-held-by-take");
    await expect(heldAgain).toHaveText("2 Einsätze gehören je zu einer laufenden Übernahme und bleiben jeweils bei der Person, die ihn übernommen hat.");
    const a = await refusal.boundingBox();
    const b = await heldAgain.boundingBox();
    expect(a && b && a.y + a.height <= b.y, "the refusal is above the take line").toBe(true);
    expect(blocks()).toBe("2");
    await noSideScroll(page);
  });
}
