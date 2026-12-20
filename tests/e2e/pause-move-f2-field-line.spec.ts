import { execFileSync } from "node:child_process";
import { expect, test } from "@playwright/test";
import { zurichDay } from "./support/durchgang-time";

// PAUSE-MOVE-F2 (CGR-394; brief docs/agents/briefs/PAUSE-MOVE-F2.md; ADR-281) at 390 px: the card of yesterday's still open visit
// of a case that is closed today says «Fall abgeschlossen am <today>», and «Einsatz starten» stays possible (`cra`, #2772 point 2):
// care that was given is never lost. While the case is active the card has no such line. The database half (field_visits.
// case_closed_on) is pgTAP 248; this spec checks the wiring to the card. Own synthetic case per run in Testorganisation S,
// closed with close_case as the nurse herself in the local database only; nothing is deleted (append-only events).
const ORG_S = "00000000-0000-4000-b000-000000000019";
const TEAM_S = "00000000-0000-4000-a000-0000000001b9"; // Testteam Basel
const NURSE_S = "00000000-0000-4000-a000-0000000009e6"; // pflegebs.test, registered nurse HF (seed)
const NURSE = "pflegebs.test@navora.test";
const PASSWORD = "navora-local-only";
const DB_URL = process.env.E2E_DB_URL ?? "postgresql://postgres:postgres@127.0.0.1:54322/postgres";
const LOCAL_DB = /^postgres(ql)?:\/\/[^@]+@(127\.0\.0\.1|localhost):54322\//;
const deDate = (iso: string) => iso.split("-").reverse().join(".");

function psql(sql: string): string {
  if (!LOCAL_DB.test(DB_URL)) throw new Error("PAUSE-MOVE-F2 fixture: only the local Supabase database (port 54322)");
  return execFileSync("psql", [DB_URL, "-X", "-q", "-At", "-v", "ON_ERROR_STOP=1", "-c", sql], { encoding: "utf8" }).trim();
}

test("the card of a past open visit of a closed case says «Fall abgeschlossen am …»; «Einsatz starten» stays (390 px)", async ({ page }) => {
  const tag = Date.now().toString(36);
  const name = `Testfall PMF2 ${tag}`;
  const yesterday = zurichDay(Date.now(), -1);
  const today = zurichDay(Date.now(), 0);
  const caseId = psql(`insert into public.cases (organization_id, created_at, name, first_name, last_name, region, plz,
      status, urgency, bedarf, care_needs, next_step, assigned_team, assigned_team_id, needs_assessment_done_at)
    values ('${ORG_S}', private.now() - interval '30 days', '${name}', 'Testfall', 'PMF2 ${tag}', 'Basel-Stadt', '4051',
      'laufend', 'mittel', 'Grundpflege', array['Grundpflege'], 'Laufende Versorgung', 'Testteam Basel', '${TEAM_S}',
      private.now() - interval '29 days')
    returning id`);
  psql(`insert into public.care_visits (organization_id, created_at, case_id, team_id, visit_date, time_start, time_end,
      services_provided, billable, status, planned_minutes_a, responsible_user_id)
    values ('${ORG_S}', private.now() - interval '2 days', '${caseId}', '${TEAM_S}', '${yesterday}', '06:11', '06:17',
      array['Grundpflege'], false, 'planned', 6, '${NURSE_S}')`);

  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/login");
  await page.getByLabel("E-Mail").fill(NURSE);
  await page.getByLabel("Passwort").fill(PASSWORD);
  await page.getByRole("button", { name: "Anmelden" }).click();
  await page.waitForURL((url) => !url.pathname.startsWith("/login"));

  const card = page.getByRole("article", { name: new RegExp(`06:11 – 06:17, ${name}`) });
  await page.goto(`/field?datum=${yesterday}`);
  await expect(page.getByTestId("hydration-gate")).toHaveAttribute("data-hydrated", "true");
  await expect(card, "the fixture: her open visit of yesterday is on yesterday's list").toBeVisible();
  await expect(card.getByTestId("case-closed-line"), "an active case: no closing line").toHaveCount(0);

  // The team closes the case today (close_case as the nurse, with her own rights).
  const closed = psql(`begin;
    select set_config('request.jwt.claims', '{"sub":"${NURSE_S}","role":"authenticated"}', true);
    set local role authenticated;
    select public.close_case('${caseId}', 'died', null, gen_random_uuid());
    commit;`).split("\n").pop();
  expect(closed, "the fixture: the case is closed").toBe("ok");

  await page.goto(`/field?datum=${yesterday}`);
  await expect(page.getByTestId("hydration-gate")).toHaveAttribute("data-hydrated", "true");
  await expect(card.getByTestId("case-closed-line")).toHaveText(`Fall abgeschlossen am ${deDate(today)}`);
  const start = card.getByRole("button", { name: "Einsatz starten" });
  await expect(start, "starting stays possible").toBeEnabled();
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
  await start.click();
  await expect(card.getByTestId("visit-status"), "starting a visit of a closed case is not refused").toHaveText("Gestartet", { timeout: 20_000 });
  await expect(card.getByTestId("case-closed-line"), "the started visit still names the closing").toHaveText(`Fall abgeschlossen am ${deDate(today)}`);
});
