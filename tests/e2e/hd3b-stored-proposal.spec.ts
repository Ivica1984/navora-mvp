import { execFileSync } from "node:child_process";
import { expect, test, type Page } from "@playwright/test";
import { zurichDay } from "./support/durchgang-time";
import { addDays, weekStart } from "@/features/home-plan/rules";

// HD-3b (brief docs/agents/briefs/HD-3b.md acceptance «Gleicher Vorschlag», «Hand-Änderung (e2e 390 und 1440 px)»):
// the home lead clicks «Plan vorschlagen» in the week, sees a STORED proposal (a reload shows the same rows), changes
// one row by hand (or removes it, if the rules allow nobody else there), takes it over, and the plan shows the change
// and the line «1 Zeile von Hand geändert.». The database recorded the proposal and the difference (counts only).
// Weeks 28 and 32 ahead of the synthetic example home (no other e2e plans there). Fixed rules plus mathematical
// optimization; no AI. Synthetic local-only data.
const PASSWORD = "navora-local-only";
const HOME = "kundebs.test@navora.test";
const INST = "00000000-0000-4000-a000-0000000004c1";
const DB_URL = process.env.E2E_DB_URL ?? "postgresql://postgres:postgres@127.0.0.1:54322/postgres";
const LOCAL_DB = /^postgres(ql)?:\/\/[^@]+@(127\.0\.0\.1|localhost):54322\//;

function psql(sql: string): string {
  if (!LOCAL_DB.test(DB_URL)) throw new Error("HD-3b fixture: only the local Supabase database (port 54322)");
  return execFileSync("psql", [DB_URL, "-X", "-q", "-At", "-v", "ON_ERROR_STOP=1", "-c", sql], { encoding: "utf8" }).trim();
}

async function signIn(page: Page, email: string) {
  await page.context().clearCookies();
  await page.goto("/login");
  await page.getByLabel("E-Mail").fill(email);
  await page.getByLabel("Passwort").fill(PASSWORD);
  await page.getByRole("button", { name: "Anmelden" }).click();
  await page.waitForURL((url) => !url.pathname.startsWith("/login"));
}
async function noSideScroll(page: Page) {
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
}
type Shown = { date: string; station: string; shift: string; person: string };
async function readRows(page: Page): Promise<Shown[]> {
  const out: Shown[] = [];
  const draft = page.getByTestId("heim-draft");
  for (const day of await draft.getByTestId("heim-draft-day").all()) {
    const date = (await day.getAttribute("data-date")) as string;
    for (const r of await day.getByTestId("heim-draft-row").all()) {
      const person = (await r.getAttribute("data-person")) as string;
      out.push({ date, station: (await r.getAttribute("data-station")) as string, shift: (await r.getAttribute("data-shift")) as string, person });
    }
  }
  return out;
}
const usedMondays = new Set<string>();
test.describe.configure({ mode: "serial" });
test.afterAll(() => {
  for (const monday of usedMondays) {
    psql(`delete from public.institution_assignments a using public.institution_staff s
          where s.id = a.staff_id and s.institution_id = '${INST}' and a.work_date between '${monday}' and '${addDays(monday, 6)}'`);
  }
});

for (const [width, days] of [[390, 196], [1440, 224]] as const) {
  test(`HD-3b: stored proposal, one row changed by hand, «übernehmen» (${width} px)`, async ({ page }) => {
    test.setTimeout(180_000);
    await page.setViewportSize({ width, height: 900 });
    const monday = weekStart(addDays(zurichDay(), days));
    usedMondays.add(monday);
    await signIn(page, HOME);
    await page.goto("/heim");
    await expect(page.getByRole("heading", { name: "Dienstplanung" })).toBeVisible();
    if (await page.getByTestId("heim-empty").isVisible()) {
      await page.getByTestId("heim-load-example").click();
      await expect(page.getByTestId("heim-message")).toHaveText("Beispieldaten geladen (synthetisch).");
    }
    await page.goto(`/heim?ansicht=woche&datum=${monday}`);
    await page.getByTestId("heim-draft-start").click();
    await expect(page).toHaveURL(/ansicht=vorschlag.*vorschlag=[0-9a-f-]{36}/);
    const proposalId = /vorschlag=([0-9a-f-]{36})/.exec(page.url())![1];
    const draft = page.getByTestId("heim-draft");
    await expect(draft).toHaveAttribute("data-proposal", proposalId);
    await expect(draft.getByTestId("heim-draft-mark")).toContainText("Vorschlag laut App");
    await expect(draft.getByTestId("heim-draft-summary")).toHaveText(/^\d+ Dienste? vorgeschlagen · \d+ (Lücke bleibt|Lücken bleiben)$/);
    // The database recorded it before the page showed it.
    expect(psql(`select count(*) from public.institution_draft_proposals where id = '${proposalId}' and institution_id = '${INST}'`)).toBe("1");

    // «Gleicher Vorschlag»: a reload shows exactly the same rows (read back, not computed again).
    const first = await readRows(page);
    expect(first.length).toBeGreaterThan(0);
    const summary = await draft.getByTestId("heim-draft-summary").textContent();
    await page.reload();
    expect(await readRows(page)).toEqual(first);
    await expect(page.getByTestId("heim-draft-summary")).toHaveText(summary ?? "");
    await noSideScroll(page);

    // One row by hand: another person the rules allow there, else remove it.
    const select = draft.getByTestId("heim-draft-row-select").first();
    const options = await select.locator("option").evaluateAll((os) => os.map((o) => ({ value: (o as HTMLOptionElement).value, text: o.textContent ?? "" })));
    const other = options.slice(1).find((o) => o.value !== "");
    const target = first[0];
    await select.selectOption(other ? other.value : "");
    await draft.getByTestId("heim-draft-apply").click();
    await expect(page).toHaveURL(/ansicht=woche/);
    await expect(page).not.toHaveURL(/vorschlag=/);
    await expect(page.getByTestId("heim-message")).toHaveText(/^Vorschlag (teilweise )?übernommen: \d+ Dienste? eingeteilt/);
    await expect(page.getByTestId("heim-hand-changes")).toHaveText(/^1 Zeile von Hand geändert\./);

    // The plan shows the change: the first proposed person is not in that shift; the chosen one is (unless refused).
    const cell = page.locator(`[data-testid="heim-day"][data-date="${target.date}"] [data-testid="heim-cell"][data-station="${target.station}"][data-shift="${target.shift}"]`);
    await expect(cell.getByTestId("heim-assigned").filter({ hasText: target.person })).toHaveCount(0);
    const diff = JSON.parse(psql(`select diff::text from public.institution_draft_proposals where id = '${proposalId}'`)) as Record<string, number>;
    expect(diff.changed + diff.removed + diff.added).toBe(1);
    if (other && diff.refused_hand === 0) {
      const name = other.text.replace(/\s*\([^)]*\)\s*$/, "").trim();
      await expect(cell.getByTestId("heim-assigned").filter({ hasText: name })).toHaveCount(1);
    }
    // AUT-270: the proposal audit event carries counts and cells, no free text and no name.
    const audit = psql(`select changed::text from public.institution_audit_events where command = 'institution_apply_proposal' and entity_id = '${proposalId}'`);
    expect(audit).not.toContain(target.person);
    await noSideScroll(page);

    // The applied proposal cannot be taken over twice: its view says so and offers a new proposal.
    await page.goto(`/heim?ansicht=vorschlag&bereich=woche&datum=${monday}&vorschlag=${proposalId}`);
    await expect(page.getByTestId("heim-draft-applied")).toBeVisible();
    await expect(page.getByTestId("heim-draft-apply")).toHaveCount(0);
  });
}

// Review 7267669143 (3): only the newest proposal of a week can be taken over. An older one opened again (browser
// history, another tab) says it was replaced, offers no «übernehmen» and links to the newest one. Week 38 ahead; nothing
// is taken over, so no assignment is written.
test("HD-3b: an older proposal of the week is shown as replaced, without «übernehmen» (390 px)", async ({ page }) => {
  test.setTimeout(120_000);
  await page.setViewportSize({ width: 390, height: 900 });
  const monday = weekStart(addDays(zurichDay(), 266));
  await signIn(page, HOME);
  const propose = async () => {
    await page.goto(`/heim?ansicht=woche&datum=${monday}`);
    await page.getByTestId("heim-draft-start").click();
    await expect(page).toHaveURL(/ansicht=vorschlag.*vorschlag=[0-9a-f-]{36}/);
    return /vorschlag=([0-9a-f-]{36})/.exec(page.url())![1];
  };
  const older = await propose();
  const newer = await propose();
  expect(newer).not.toBe(older);
  await expect(page.getByTestId("heim-draft-superseded")).toHaveCount(0);

  await page.goto(`/heim?ansicht=vorschlag&bereich=woche&datum=${monday}&vorschlag=${older}`);
  await expect(page.getByTestId("heim-draft-superseded")).toHaveText(/^Es gibt einen neueren Vorschlag für diesen Zeitraum oder einen Teil davon\. Der neuere Vorschlag gilt für KW \d+(\/\d{4})?\. Dieser hier kann nicht mehr übernommen werden\.$/);  // HD-TXT-F4 (UXR-368)
  await expect(page.getByTestId("heim-draft-apply")).toHaveCount(0);
  await noSideScroll(page);
  await page.getByTestId("heim-draft-newest").click();
  await expect(page).toHaveURL(new RegExp(`vorschlag=${newer}`));
  await expect(page.getByTestId("heim-draft")).toHaveAttribute("data-proposal", newer);
  await expect(page.getByTestId("heim-draft-superseded")).toHaveCount(0);
  expect(psql(`select count(*) from public.institution_draft_runs where id in ('${older}', '${newer}')`)).toBe("0");
});
