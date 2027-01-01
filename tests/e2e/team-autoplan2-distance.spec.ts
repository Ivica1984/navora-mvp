import { execFileSync } from "node:child_process";
import { expect, test, type Page } from "@playwright/test";
import { stickingOut } from "./support/text-fit";

// TEAM-AUTOPLAN-2 (FE-175; contract draft docs/engineering/contract-drafts/TEAM-AUTOPLAN-2.md §6 e2e). Synthetic
// local-only accounts from supabase/seed.sql, Testorganisation W (an organisation of its own). Tomorrow both colleagues
// hold one 30-minute visit at 08:00, «Pflegekraft W Nah» at 4052 and «Pflegekraft W Fern» at 4410; the open 10:00 visit
// (Testfall W3, 4052, no primary nurse) is a tie by today's rules, and the nearer previous visit decides. The line says so
// in words, never with a figure. teamw.test overlaps 10:00 and is no candidate. Fixed rules only, no AI.
//
// The organisation's switch of `plan3_day_proposal` is not seeded on for org W: the accepted BD record keeps it on for
// org H and org S only (G-b, pgTAP 126, unit GB-1; `po` on PR #3104, 2026-12-31 01:39). So this spec makes
// mitarbeit.test, an account without any membership (the CONTRACT-END-COVER precedent), the administrator of org W for
// the length of the test, in the local database only, and switches the agent on through the real, audited
// set_agent_state command as her (AIG1-8: a switch-on names an administrator, never a nurse; AUT-477 finding 2). After
// the test she switches it off through the same command and the membership is removed. Every step is idempotent, so a
// run killed before afterAll does not break the next one (`ci-repeat`). Workers = 1, so no other spec signs her in meanwhile.
const PASSWORD = "navora-local-only";
const BY_DISTANCE = "vorheriger Einsatz liegt näher";
const ORG_W = "00000000-0000-4000-b000-00000000001a";
const ADMIN_ID = "00000000-0000-4000-a000-000000000a02"; // mitarbeit.test, no membership in the seed
const DB_URL = process.env.E2E_DB_URL ?? "postgresql://postgres:postgres@127.0.0.1:54322/postgres";
const LOCAL_DB = /^postgres(ql)?:\/\/[^@]+@(127\.0\.0\.1|localhost):54322\//;

function psql(sql: string): string {
  if (!LOCAL_DB.test(DB_URL)) throw new Error("TEAM-AUTOPLAN-2 fixture: only the local Supabase database (port 54322)");
  return execFileSync("psql", [DB_URL, "-X", "-q", "-At", "-v", "ON_ERROR_STOP=1", "-c", sql], { encoding: "utf8" }).trim();
}

/** set_agent_state as the temporary administrator (claims + role authenticated, as PostgREST); returns its result. */
function setAgentAsAdmin(on: boolean): string {
  if (!LOCAL_DB.test(DB_URL)) throw new Error("TEAM-AUTOPLAN-2 fixture: only the local Supabase database (port 54322)");
  const out = execFileSync("psql", [DB_URL, "-X", "-q", "-At", "-v", "ON_ERROR_STOP=1",
    "-c", `select set_config('request.jwt.claims', json_build_object('sub', '${ADMIN_ID}', 'role', 'authenticated')::text, false),
                  set_config('request.jwt.claim.sub', '${ADMIN_ID}', false)`,
    "-c", "set role authenticated",
    "-c", `select public.set_agent_state('${ORG_W}', 'plan3_day_proposal', ${on}, 50, 10, 30, gen_random_uuid())->>'result'`],
    { encoding: "utf8" }).trim().split("\n");
  return out[out.length - 1];
}

test.beforeAll(() => {
  psql(`insert into public.organization_memberships (organization_id, user_id, role)
        values ('${ORG_W}', '${ADMIN_ID}', 'admin') on conflict do nothing`);
  const result = setAgentAsAdmin(true);
  if (!["ok", "unchanged"].includes(result)) throw new Error(`TEAM-AUTOPLAN-2 fixture: switch-on refused (${result})`);
});
test.afterAll(() => {
  try {
    setAgentAsAdmin(false);
  } finally {
    psql(`delete from public.organization_memberships where organization_id = '${ORG_W}' and user_id = '${ADMIN_ID}'`);
  }
});

async function signIn(page: Page, email: string) {
  await page.goto("/login");
  await page.getByLabel("E-Mail").fill(email);
  await page.getByLabel("Passwort").fill(PASSWORD);
  await page.getByRole("button", { name: "Anmelden" }).click();
  await page.waitForURL((url) => !url.pathname.startsWith("/login"));
}

/** Tomorrow in Europe/Zurich as yyyy-mm-dd. */
function zurichTomorrow(): string {
  const today = new Date().toLocaleDateString("sv-SE", { timeZone: "Europe/Zurich" });
  const d = new Date(`${today}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + 1);
  return d.toISOString().slice(0, 10);
}

test.describe.serial("TEAM-AUTOPLAN-2: the nearer previous visit orders equal colleagues (390 px, Testorganisation W)", () => {
  test.beforeEach(async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await signIn(page, "teamw.test@navora.test");
  });

  test("the proposal names the nearer colleague and says why in words, without a number", async ({ page }) => {
    const tomorrow = zurichTomorrow();
    await page.goto("/team/tagesplan");
    const state = page.getByTestId("day-plan-switch-state");
    await expect(state).toBeVisible();
    if ((await state.innerText()).includes("ausgeschaltet")) {
      await page.getByTestId("day-plan-switch").click();
      await expect(state).toContainText("Tagesvorschlag eingeschaltet am");
    }
    await page.getByLabel("Tag", { exact: true }).fill(tomorrow);
    await page.getByRole("button", { name: "Tag vorschlagen" }).click();
    await page.waitForURL(new RegExp(`datum=${tomorrow}`));

    const lines = page.getByTestId("day-plan-line");
    await expect(lines).toHaveCount(1);
    const near = page.getByRole("region", { name: "Einsätze Pflegekraft W Nah" });
    await expect(near.getByTestId("day-plan-reason")).toHaveText(`freie Kapazität · ${BY_DISTANCE}`);
    // The farther colleague gets no line, and nobody else's line carries the sentence.
    await expect(page.getByRole("region", { name: "Einsätze Pflegekraft W Fern" }).getByTestId("day-plan-line")).toHaveCount(0);
    await expect(page.getByText(BY_DISTANCE)).toHaveCount(1);

    // Never a figure: no kilometre value anywhere on the page (P-5: synthetic distances are not shown).
    await expect(page.locator("main")).not.toContainText(/\d\s*km\b/i);
    // 390 px: nothing sticks out of the screen.
    expect(await stickingOut(page)).toEqual([]);
  });
});
