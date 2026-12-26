import { execFileSync } from "node:child_process";
import { expect, test, type Locator, type Page } from "@playwright/test";
import { zurichDay } from "./support/durchgang-time";
import { WARNING_RETURN_TEXT, addDays, messageText, monthLabel, weekStart, withWarning } from "@/features/home-plan/rules";
import { otherWeekText, otherWeekTitleStart } from "./support/week-text";
import { openShift, shiftCell } from "./support/heim-views";

// HD-PEN-HAND-F1-F1 (brief docs/agents/briefs/HD-PEN-HAND-F1-F1.md; CGR-293 (a)(b), AUT-251, UXR-321, UXR-322, PO
// amendment (a)-(c)). No new rule: the database decides `hours_unknown` (pgTAP 188). This spec pins, at 390 px:
// - CGR-293 (a): a future week reads «in KW n» in the gap line and the count line, never «in dieser Woche».
// - CGR-293 (b) / AUT-251: a refused value of each of the three forms (Pensum, Wochensoll; Monatssoll in the unit test)
//   keeps the pending assignment with one sentence; «Monatssoll entfernen» keeps it and says the check warns again.
// - UXR-321 / PO amendment (b): with two values missing (Pensum and Wochensoll), entering one names the other and
//   «Jetzt einteilen» shows the box again with the remaining gap; nothing is saved until the gap is closed.
// - UXR-322 / (c): the action-guiding sentences are 14 px; no side scroll.
// - Negative: no return carries a confirmation (the assignment is saved without override once the gap is closed); a
//   viewer with a carried `warnung` sees no box and no form link.
// Week 252 days ahead (other /heim specs: weeks at most 245 days ahead, months 120, 280 and 315 days ahead). The home's
// Wochensoll is emptied for this test and restored in afterAll (workers: 1, serial; as hd3a-f1-apply-checks.spec.ts).
// The person and her rows are deleted from the local test database (port 54322 only). Synthetic data only. Fixed rule,
// no AI.
const PASSWORD = "navora-local-only";
const HOME = "kundebs.test@navora.test";
const INST = "00000000-0000-4000-a000-0000000004c1";
const LEAD_USER = "00000000-0000-4000-a000-0000000009e8";
const DB_URL = process.env.E2E_DB_URL ?? "postgresql://postgres:postgres@127.0.0.1:54322/postgres";
const LOCAL_DB = /^postgres(ql)?:\/\/[^@]+@(127\.0\.0\.1|localhost):54322\//;

function psql(sql: string): string {
  if (!LOCAL_DB.test(DB_URL)) throw new Error("HD-PEN-HAND-F1-F1 fixture: only the local Supabase database (port 54322)");
  return execFileSync("psql", [DB_URL, "-X", "-q", "-At", "-v", "ON_ERROR_STOP=1", "-c", sql], { encoding: "utf8" }).trim();
}
const setRole = (role: string) => psql(`update public.institution_members set role = '${role}' where institution_id = '${INST}' and user_id = '${LEAD_USER}'`);
const setWeekly = (v: string) => psql(`set session_replication_role = replica; update public.institutions set weekly_target_hours = ${v || "null"} where id = '${INST}'`);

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
/** Clicks a submit button and waits for that server action's own response (LEARNINGS #1729). */
async function submitAndWait(page: Page, button: Locator) {
  const answered = page.waitForResponse((r) => r.request().method() === "POST" && !!r.request().headers()["next-action"]);
  await button.click();
  await answered;
}
// HEIM-VIEWS: the opened shift (`openShift` opens it; a write returns to it).
function cell(page: Page, date: string, station: string, shift: string): Locator {
  return shiftCell(page, date, station, shift);
}
const fontSize = (l: Locator) => l.evaluate((e) => getComputedStyle(e).fontSize);
const problem = (code: string) => messageText(code)!.text;

test.describe.configure({ mode: "serial" });

const people: string[] = [];
let origWeekly: string | null = null;

test.afterAll(() => {
  if (origWeekly !== null) setWeekly(origWeekly);
  setRole("lead");
  for (const id of people) {
    psql(`delete from public.institution_assignments where staff_id = '${id}'`);
    psql(`delete from public.institution_monthly_targets where staff_id = '${id}'`);
    psql(`delete from public.institution_staff where id = '${id}'`);
  }
});

test("HD-PEN-HAND-F1-F1: week named, pending assignment kept after a refused value and a removal, honest return (390 px)", async ({ page }) => {
  test.setTimeout(240_000);
  await page.setViewportSize({ width: 390, height: 900 });
  const monday = weekStart(addDays(zurichDay(), 252));
  const wed = addDays(monday, 2);
  await signIn(page, HOME);
  await page.goto("/heim");
  await expect(page.getByRole("heading", { name: "Dienstplanung" })).toBeVisible();
  if (await page.getByTestId("heim-empty").isVisible()) {
    await page.getByTestId("heim-load-example").click();
    await expect(page.getByTestId("heim-message")).toHaveText("Beispieldaten geladen (synthetisch).");
  }
  // A synthetic person without Pensum and without Monatssoll; the home without Wochensoll (two values missing).
  const name = `PenF1F1 Cleo (synthetisch)`;
  const id = psql(`insert into public.institution_staff (institution_id, display_name, grade)
                   values ('${INST}', '${name}', 'fage_efz') returning id`).split("\n")[0];
  people.push(id);
  origWeekly = psql(`select coalesce(weekly_target_hours::text, '') from public.institutions where id = '${INST}'`);
  setWeekly("");
  const saved = () => psql(`select count(*) from public.institution_assignments where staff_id = '${id}'`);
  const early = () => cell(page, wed, "Rhein 1", "F");
  const box = () => page.getByTestId("heim-rule-warning");

  // CGR-293 (a) and PO amendment (a): a future week is named by its KW in the gap line.
  await openShift(page, wed, "Rhein 1", "F");
  await expect(page.getByTestId("heim-week-gaps")).toContainText(`${otherWeekText(wed)}.`); // HD-PEN-HAND-F1-F2 UXR-326 (b): year when another ISO year
  await expect(page.getByTestId("heim-week-gaps")).not.toContainText("in dieser Woche");
  // HD-TXT-F1 (`uxa` UXR-328): the title names the same week as the count and gap lines, with the year when another ISO year.
  await expect(page.getByTestId("heim-period")).toContainText(otherWeekTitleStart(wed));

  // The box: two values missing.
  await early().getByTestId("heim-assign-select").selectOption({ label: `${name} (FaGe)` });
  await submitAndWait(page, early().getByTestId("heim-assign"));
  await expect(box().getByTestId("heim-rule-warning-state")).toHaveText("Noch nicht eingeteilt.");
  await expect(box().getByTestId("heim-rule-hours-unknown")).toContainText("kein Pensum und kein Wochensoll des Heims");
  // UXR-322: 14 px, not 12 px.
  expect(await fontSize(box().getByTestId("heim-rule-next-return"))).toBe("14px");
  expect(saved()).toBe("0");
  await noSideScroll(page);

  // Step 1, Pensum: a refused value keeps the assignment and says so (CGR-293 (b)).
  await box().getByTestId("heim-rule-next-pensum").click();
  await expect(page).toHaveURL(/ansicht=personal/);
  const form = page.getByTestId("heim-staff-planning-form");
  await form.getByTestId("heim-staff-pensum-value").check();
  await form.getByTestId("heim-staff-pensum").fill("8,5");
  await submitAndWait(page, form.getByTestId("heim-staff-planning-save"));
  await expect(page.getByTestId("heim-message")).toHaveText(problem("pensum_not_whole"));
  await expect(page).toHaveURL(/warnung=/);
  await expect(box().getByTestId("heim-rule-warning-state")).toHaveText("Noch nicht eingeteilt.");
  await expect(box().getByTestId("heim-rule-not-saved")).toHaveText(WARNING_RETURN_TEXT.not_saved);
  await expect(box().getByTestId("heim-rule-next-pensum")).toBeVisible();
  expect(saved()).toBe("0");
  await noSideScroll(page);
  // Corrected: saved; the box names the value still missing and that the warning can come again (UXR-321, (b)).
  await page.getByTestId("heim-staff-planning-form").getByTestId("heim-staff-pensum-value").check();
  await page.getByTestId("heim-staff-planning-form").getByTestId("heim-staff-pensum").fill("80");
  await submitAndWait(page, page.getByTestId("heim-staff-planning-form").getByTestId("heim-staff-planning-save"));
  await expect(page.getByTestId("heim-message")).toHaveText("Pensum und Schichtmodell gespeichert.");
  await expect(box().getByTestId("heim-rule-returned")).toHaveText(WARNING_RETURN_TEXT.saved);
  await expect(box().getByTestId("heim-rule-still-missing")).toHaveText(`Es fehlt noch: Wochensoll des Heims (oder ein Monatssoll ${monthLabel(wed)}).`);
  await expect(box().getByTestId("heim-rule-again")).toHaveText(WARNING_RETURN_TEXT.again);
  await expect(box().getByTestId("heim-rule-confirm")).toHaveCount(0);
  // «Jetzt einteilen»: the database checks again; one value still missing → the box again with the remaining gap.
  await submitAndWait(page, box().getByTestId("heim-rule-assign-again"));
  await expect(page.getByTestId("heim-message")).toHaveText(messageText("rule_warning")!.text);
  await expect(box().getByTestId("heim-rule-hours-unknown")).toContainText("kein Wochensoll des Heims");
  await expect(box().getByTestId("heim-rule-hours-unknown")).not.toContainText("kein Pensum");
  expect(saved()).toBe("0");

  // Step 2, Monatssoll: saved, then removed («Monatssoll entfernen»): the assignment stays open, the check warns again.
  await box().getByTestId("heim-rule-next-month_target").click();
  const mt = page.getByTestId("heim-person-month-target-box");
  await mt.getByTestId("heim-month-target-input").fill("40");
  await submitAndWait(page, mt.getByTestId("heim-month-target-save"));
  await expect(page.getByTestId("heim-message")).toHaveText("Monatssoll gespeichert. Für diesen Monat gilt es statt des Wochenbudgets.");
  await expect(box().getByTestId("heim-rule-returned")).toHaveText(WARNING_RETURN_TEXT.saved);
  await expect(box().getByTestId("heim-rule-still-missing")).toHaveCount(0); // the mirror sees the target: nothing named
  await page.getByTestId("heim-person-month-target-box").getByTestId("heim-month-target-input").fill("");
  await page.getByTestId("heim-person-month-target-box").getByTestId("heim-month-target-none-choice").check();
  await submitAndWait(page, page.getByTestId("heim-person-month-target-box").getByTestId("heim-month-target-save"));
  await expect(page.getByTestId("heim-message")).toHaveText("Monatssoll entfernt. Für diesen Monat gilt wieder das Wochenbudget (Pensum × Wochensoll).");
  await expect(page).toHaveURL(/warnung=/);
  await expect(box().getByTestId("heim-rule-returned")).toHaveText(WARNING_RETURN_TEXT.removed);
  // HD-PEN-HAND-F1-F2 UXR-325: page message plus box say «entfernt» once and «erneut» once.
  const shown = `${await page.getByTestId("heim-message").innerText()} ${await box().innerText()}`;
  expect(shown.match(/entfernt/g) ?? [], shown).toHaveLength(1);
  expect(shown.match(/erneut/g) ?? [], shown).toHaveLength(1);
  await expect(box().getByTestId("heim-rule-still-missing")).toHaveText(`Es fehlt noch: Wochensoll des Heims (oder ein Monatssoll ${monthLabel(wed)}).`);
  await expect(box().getByTestId("heim-rule-confirm")).toHaveCount(0);
  expect(saved()).toBe("0");
  // Negative: «Jetzt einteilen» after the removal carries no confirmation; the warning comes again, nothing saved.
  await submitAndWait(page, box().getByTestId("heim-rule-assign-again"));
  await expect(page.getByTestId("heim-message")).toHaveText(messageText("rule_warning")!.text);
  await expect(box().getByTestId("heim-rule-warning-rules")).toHaveText("Stunden nicht prüfbar");
  await expect(box().getByTestId("heim-rule-confirm")).toBeVisible();
  expect(saved()).toBe("0");

  // Step 3, Wochensoll: a refused value keeps it; the corrected one closes the gap; «Jetzt einteilen» saves without override.
  await box().getByTestId("heim-rule-next-weekly_target").click();
  await expect(page).toHaveURL(/ansicht=einstellungen/);
  const lf = page.getByTestId("heim-limits-form");
  await lf.getByTestId("heim-limits-weekly-value").check();
  await lf.getByTestId("heim-limits-weekly").fill("viel");
  await submitAndWait(page, lf.getByTestId("heim-limits-save"));
  await expect(page.getByTestId("heim-message")).toHaveText(problem("weekly_not_number"));
  await expect(box().getByTestId("heim-rule-not-saved")).toHaveText(WARNING_RETURN_TEXT.not_saved);
  expect(saved()).toBe("0");
  await page.getByTestId("heim-limits-form").getByTestId("heim-limits-weekly-value").check();
  await page.getByTestId("heim-limits-form").getByTestId("heim-limits-weekly").fill("42");
  await submitAndWait(page, page.getByTestId("heim-limits-form").getByTestId("heim-limits-save"));
  await expect(page.getByTestId("heim-message")).toHaveText("Planungsgrenzen des Heims gespeichert.");
  await expect(box().getByTestId("heim-rule-returned")).toHaveText(WARNING_RETURN_TEXT.saved);
  await expect(box().getByTestId("heim-rule-still-missing")).toHaveCount(0);
  await expect(box().getByTestId("heim-rule-again")).toHaveText(WARNING_RETURN_TEXT.again);
  await noSideScroll(page);
  await submitAndWait(page, box().getByTestId("heim-rule-assign-again"));
  await expect(page.getByTestId("heim-message")).toHaveText("Eingeteilt.");
  await expect(page.getByTestId("heim-rule-warning")).toHaveCount(0);
  await expect(early().getByTestId("heim-assigned").filter({ hasText: name })).toHaveCount(1);
  expect(saved()).toBe("1");
  expect(psql(`select coalesce(array_to_string(override_rules, ','), '') from public.institution_assignments where staff_id = '${id}'`)).toBe("");
});

test("HD-PEN-HAND-F1-F1 negative: a viewer with a carried `warnung` sees no box and no form link (390 px)", async ({ page }) => {
  test.setTimeout(90_000);
  await page.setViewportSize({ width: 390, height: 900 });
  const wed = addDays(weekStart(addDays(zurichDay(), 252)), 2);
  const staff = psql(`select id from public.institution_staff where institution_id = '${INST}' order by display_name limit 1`);
  const station = psql(`select id from public.institution_stations where institution_id = '${INST}' order by name limit 1`);
  const shift = psql(`select id from public.institution_shift_types where institution_id = '${INST}' order by code limit 1`);
  const url = withWarning(`/heim?ansicht=personal&datum=${wed}&person=${staff}&meldung=pensum_not_whole`,
    { staff, station, shift, date: wed, rules: ["hours_unknown"] });
  try {
    setRole("viewer");
    await signIn(page, HOME);
    await page.goto(url);
    await expect(page.getByTestId("heim-person")).toBeVisible();
    await expect(page.getByTestId("heim-rule-warning")).toHaveCount(0);
    for (const kind of ["pensum", "month_target", "weekly_target"]) await expect(page.getByTestId(`heim-rule-next-${kind}`)).toHaveCount(0);
    await expect(page.getByTestId("heim-staff-planning-form")).toHaveCount(0);
    await noSideScroll(page);
  } finally {
    setRole("lead");
  }
});
