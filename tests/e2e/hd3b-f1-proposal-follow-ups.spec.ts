import { execFileSync } from "node:child_process";
import { expect, test, type Page } from "@playwright/test";
import { zurichDay } from "./support/durchgang-time";
import { addDays, dayLabel, weekStart } from "@/features/home-plan/rules";

// HD-3b-F1 (founder decision 2026-12-01 ca. 01:30, #1994 7296174841): the follow-ups of HD-3b on the stored proposal of
// /heim (Heimleitung, synthetic example home, 390 px):
//   * UXR-334 every select names day, station and shift; UXR-335 one item per row and «Vorschlag übernehmen» before the
//     list in the viewport; UXR-336 no count on the button; UXR-338 (a) no compute time; UXR-339 «Vorgeschlagen am …»;
//   * CGR-301 (b) a person without the grade the cell still needs is marked; (a) after «übernehmen» the line names the
//     class with more places without the required grade than the proposal (the database accepts the row today);
//   * UXR-337 / UXR-342 a row the database refuses (an absence entered after «Plan vorschlagen») gets its own alert line
//     with its day; UXR-343 no «Noch nicht eingeteilt» on the applied and replaced views;
//   * UXR-340 on a replaced proposal «Neuesten Vorschlag öffnen» is the only primary action; UXR-341 «übernehmen» of an
//     older proposal (another tab proposed in between) lands on the newest one, and nothing is assigned.
// Weeks 43, 45 and 47 ahead (no other e2e plans there). Fixed rules plus mathematical optimization; no AI.
const PASSWORD = "navora-local-only";
const HOME = "kundebs.test@navora.test";
const INST = "00000000-0000-4000-a000-0000000004c1";
const DB_URL = process.env.E2E_DB_URL ?? "postgresql://postgres:postgres@127.0.0.1:54322/postgres";
const LOCAL_DB = /^postgres(ql)?:\/\/[^@]+@(127\.0\.0\.1|localhost):54322\//;

function psql(sql: string): string {
  if (!LOCAL_DB.test(DB_URL)) throw new Error("HD-3b-F1 fixture: only the local Supabase database (port 54322)");
  return execFileSync("psql", [DB_URL, "-X", "-q", "-At", "-v", "ON_ERROR_STOP=1", "-c", sql], { encoding: "utf8" }).trim();
}
async function signIn(page: Page) {
  await page.goto("/login");
  await page.getByLabel("E-Mail").fill(HOME);
  await page.getByLabel("Passwort").fill(PASSWORD);
  await page.getByRole("button", { name: "Anmelden" }).click();
  await page.waitForURL((url) => !url.pathname.startsWith("/login"));
}
async function ensureExample(page: Page) {
  await page.goto("/heim");
  await expect(page.getByRole("heading", { name: "Dienstplanung" })).toBeVisible();
  if (await page.getByTestId("heim-empty").isVisible()) {
    await page.getByTestId("heim-load-example").click();
    await expect(page.getByTestId("heim-message")).toHaveText("Beispieldaten geladen (synthetisch).");
  }
}
async function propose(page: Page, monday: string): Promise<string> {
  await page.goto(`/heim?ansicht=woche&datum=${monday}`);
  await page.getByTestId("heim-draft-start").click();
  await expect(page).toHaveURL(/ansicht=vorschlag.*vorschlag=[0-9a-f-]{36}/);
  return /vorschlag=([0-9a-f-]{36})/.exec(page.url())![1];
}
async function noSideScroll(page: Page) {
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
}
const MADE = /^Vorgeschlagen am (Mo|Di|Mi|Do|Fr|Sa|So) \d{1,2}\.\d{1,2}\., \d{2}:\d{2}\. /;

const usedMondays = new Set<string>();
const absences: string[] = [];
// The example home is planned so tightly that almost nobody is free for another row (the selects mostly offer the row's
// own person). For CGR-301 the test adds one free synthetic FaGe AFTER «Plan vorschlagen», so the stored proposal does
// not use her and every select may offer her; removed again at the end.
const FREE = "Zora Frei HD-3b-F1";
const removeFree = () => {
  psql(`delete from public.institution_assignments a using public.institution_staff s
        where s.id = a.staff_id and s.institution_id = '${INST}' and s.display_name = '${FREE}'`);
  psql(`delete from public.institution_staff where institution_id = '${INST}' and display_name = '${FREE}'`);
};
test.describe.configure({ mode: "serial" });
test.afterAll(() => {
  removeFree();
  for (const id of absences) psql(`delete from public.institution_absences where id = '${id}'`);
  for (const monday of usedMondays) {
    psql(`delete from public.institution_assignments a using public.institution_staff s
          where s.id = a.staff_id and s.institution_id = '${INST}' and a.work_date between '${monday}' and '${addDays(monday, 6)}'`);
  }
});

test("HD-3b-F1: names per select, primary action first, time of the proposal, grade mark and grade line (390 px)", async ({ page }) => {
  test.setTimeout(180_000);
  await page.setViewportSize({ width: 390, height: 844 });
  const monday = weekStart(addDays(zurichDay(), 301));
  usedMondays.add(monday);
  await signIn(page);
  await ensureExample(page);
  const proposalId = await propose(page, monday);
  const draft = page.getByTestId("heim-draft");

  // UXR-339, UXR-343, UXR-338 (a)
  await expect(draft.getByTestId("heim-draft-mark")).toContainText("Noch nicht eingeteilt: erst «Übernehmen» teilt ein.");
  await expect(draft.getByTestId("heim-draft-made")).toHaveText(MADE);
  await expect(draft.getByTestId("heim-draft-summary")).toHaveText(/^\d+ Dienste? vorgeschlagen · \d+ (Lücke bleibt|Lücken bleiben)$/);
  // UXR-335 / UXR-336: the primary action before the list, in the first screen, without a count.
  await expect(draft.getByTestId("heim-draft-apply-top")).toBeInViewport();
  await expect(draft.getByTestId("heim-draft-apply-top")).toHaveText("Vorschlag übernehmen");
  await expect(draft.getByTestId("heim-draft-apply")).toHaveText("Vorschlag übernehmen");

  // UXR-334 / UXR-335: one item per row, the select is the row, and every select has its own name with the day.
  const rows = draft.getByTestId("heim-draft-row");
  const selects = draft.getByTestId("heim-draft-row-select");
  const n = await rows.count();
  expect(n).toBeGreaterThan(0);
  expect(await selects.count()).toBe(n);
  const names: string[] = [];
  for (const day of await draft.getByTestId("heim-draft-day").all()) {
    const date = (await day.getAttribute("data-date")) as string;
    for (const s of await day.getByTestId("heim-draft-row-select").all()) {
      const name = (await s.getAttribute("aria-label")) ?? "";
      expect(name.startsWith(`Person für ${dayLabel(date)} · `), name).toBe(true);
      names.push(name);
    }
  }
  for (const s of await draft.getByTestId("heim-draft-place-select").all()) {
    const name = (await s.getAttribute("aria-label")) ?? "";
    expect(name).toMatch(/^Person eintragen für (Mo|Di|Mi|Do|Fr|Sa|So) \d/);
    names.push(name);
  }
  // Two places of one cell are told apart by «Platz k von n» (rows and open places of the cell together).
  expect(new Set(names).size).toBe(names.length);
  await expect(draft.getByTestId("heim-draft-edit-note")).toContainText("Die Stufe prüft die Auswahl nicht");
  await noSideScroll(page);

  // CGR-301 (b): the example home asks for one HF per cell. With a free FaGe added after the proposal, a row holding the
  // cell's only HF offers her marked «ohne verlangte Stufe».
  psql(`insert into public.institution_staff (institution_id, display_name, grade, pensum_pct, shift_model)
        values ('${INST}', '${FREE}', 'fage_efz', 100, 'any')`);
  await page.reload();
  let marked: { index: number; value: string } | null = null;
  for (let i = 0; i < n && !marked; i++) {
    const opts = await selects.nth(i).locator("option").evaluateAll((os) => os.map((o) => ({ value: (o as HTMLOptionElement).value, text: o.textContent ?? "" })));
    const current = await selects.nth(i).inputValue();
    const isMarked = (t: string) => t.endsWith(" · ohne verlangte Stufe");
    // A row whose own person has the grade the cell needs (her own option is not marked), and another, marked person.
    const own = opts.find((o) => o.value === current);
    const m = opts.find((o) => o.value !== current && o.text.startsWith(`${FREE} (`) && isMarked(o.text));
    if (own && !isMarked(own.text) && m) marked = { index: i, value: m.value };
  }
  expect(marked, "no row offers a person marked «ohne verlangte Stufe»").not.toBeNull();
  await selects.nth(marked!.index).selectOption(marked!.value);
  await draft.getByTestId("heim-draft-apply-top").click();
  await expect(page).toHaveURL(/ansicht=woche/);
  await expect(page.getByTestId("heim-hand-changes")).toHaveText(/^1 Zeile von Hand geändert\.$/);
  const diff = JSON.parse(psql(`select diff::text from public.institution_draft_proposals where id = '${proposalId}'`)) as Record<string, number>;
  expect(diff.changed).toBe(1);
  // CGR-301 (a): accepted by the database today (pgTAP 197 §2), so the screen names the class that is now worse.
  // HD-TXT-F4 (CGR-314 (2)): the marked person is accepted (the cell total is not met), so the line must be there.
  expect(diff.refused_hand, "the database refused the marked person (pgTAP 197 §2 says it accepts her)").toBe(0);
  await expect(page.getByTestId("heim-grade-delta")).toHaveAttribute("role", "alert");
  await expect(page.getByTestId("heim-grade-delta")).toHaveText(/^Nach Ihren Änderungen sind mehr Plätze ohne verlangte Stufe als im Vorschlag: \S+ 1\. Die Dienste sind in der Woche markiert\.$/);
  // HD-TXT-F4 (UXR-365): the amber grade line comes before the neutral count in document order.
  const order = await page.evaluate(() => [...document.querySelectorAll('[data-testid="heim-grade-delta"], [data-testid="heim-hand-changes"]')].map((e) => e.getAttribute("data-testid")));
  expect(order).toEqual(["heim-grade-delta", "heim-hand-changes"]);
  await noSideScroll(page);
  removeFree();

  // UXR-343 on the applied view.
  await page.goto(`/heim?ansicht=vorschlag&bereich=woche&datum=${monday}&vorschlag=${proposalId}`);
  await expect(page.getByTestId("heim-draft-applied")).toBeVisible();
  await expect(page.getByTestId("heim-draft-mark")).not.toContainText("Noch nicht eingeteilt");
  await expect(page.getByTestId("heim-draft-made")).toHaveText(MADE);
});

test("HD-3b-F1: a row the database refuses after the proposal has its own alert line with its day (390 px)", async ({ page }) => {
  test.setTimeout(180_000);
  await page.setViewportSize({ width: 390, height: 844 });
  const monday = weekStart(addDays(zurichDay(), 315));
  usedMondays.add(monday);
  await signIn(page);
  await ensureExample(page);
  await propose(page, monday);
  const draft = page.getByTestId("heim-draft");
  const first = draft.getByTestId("heim-draft-row").first();
  const date = (await first.locator("xpath=ancestor::*[@data-testid='heim-draft-day']").getAttribute("data-date")) as string;
  const name = (await first.getAttribute("data-person")) as string;
  const staff = psql(`select id from public.institution_staff where institution_id = '${INST}' and display_name = '${name.replaceAll("'", "''")}' limit 1`);
  expect(staff).toMatch(/^[0-9a-f-]{36}$/);
  // After «Plan vorschlagen»: the person is absent that day (synthetic fixture, as the table owner).
  absences.push(psql(`insert into public.institution_absences (institution_id, staff_id, starts_on, ends_on, kind)
                      values ('${INST}', '${staff}', '${date}', '${date}', 'absent') returning id`));
  await draft.getByTestId("heim-draft-apply").click();
  await expect(page).toHaveURL(/ansicht=woche/);
  await expect(page.getByTestId("heim-hand-changes")).toHaveText("Keine Zeile von Hand geändert.");
  const refused = page.getByTestId("heim-hand-refused");
  await expect(refused).toHaveAttribute("role", "alert");
  await expect(refused.locator("p")).toHaveText(/^\d+ Zeilen? vom System abgelehnt \((bleibt|bleiben) offen\)\.$/);
  await expect(refused.locator(`[data-testid="heim-hand-refused-row"][data-date="${date}"]`).first()).toContainText(dayLabel(date));
  await noSideScroll(page);
});

test("HD-3b-F1: an older proposal taken over after a newer one lands on the newest; the replaced view's primary action is «Neuesten Vorschlag öffnen» (390 px)", async ({ page }) => {
  test.setTimeout(180_000);
  await page.setViewportSize({ width: 390, height: 844 });
  const monday = weekStart(addDays(zurichDay(), 329));
  usedMondays.add(monday);
  await signIn(page);
  await ensureExample(page);
  const older = await propose(page, monday);
  // A second tab of the same lead proposes again in between.
  const other = await page.context().newPage();
  await other.setViewportSize({ width: 390, height: 844 });
  const newer = await propose(other, monday);
  expect(newer).not.toBe(older);
  await other.close();

  // UXR-341: the first tab still shows the older proposal; «übernehmen» lands on the newest with the message.
  await page.getByTestId("heim-draft-apply").click();
  await expect(page).toHaveURL(new RegExp(`vorschlag=${newer}`));
  await expect(page.getByTestId("heim-draft")).toHaveAttribute("data-proposal", newer);
  await expect(page.getByTestId("heim-message")).toHaveAttribute("role", "alert");
  await expect(page.getByTestId("heim-message")).toContainText("Hier ist der neueste Vorschlag.");
  await expect(page.getByTestId("heim-draft-apply")).toBeVisible();
  expect(psql(`select count(*) from public.institution_draft_runs where id in ('${older}', '${newer}')`)).toBe("0");

  // UXR-340 / UXR-343 on the replaced view.
  await page.goto(`/heim?ansicht=vorschlag&bereich=woche&datum=${monday}&vorschlag=${older}`);
  await expect(page.getByTestId("heim-draft-superseded")).toBeVisible();
  await expect(page.getByTestId("heim-draft-mark")).not.toContainText("Noch nicht eingeteilt");
  await expect(page.getByTestId("heim-draft-newest")).toHaveClass(/bg-emerald-800/);
  await expect(page.getByTestId("heim-draft-start")).not.toHaveClass(/bg-emerald-800/);
  await noSideScroll(page);
});
