import { execFileSync } from "node:child_process";
import { expect, test, type Page } from "@playwright/test";

// HD-3c-0-S1 (founder decision 2026-12-01 ca. 14:10, #1994 7311856050; `cra` CGR-308 (b), CGR-309; migration 0200):
//   * the plain «Mindestbesetzung» form asks before it lowers («bisher → neu», nothing written), «Nicht senken» leaves;
//   * «Senken bestätigen» after another lead changed the cell (4 → 6) writes nothing (stale) and shows the box again with
//     the current 6; confirmed then, it lowers 6 → 2 and the audit row names previous 6;
//   * a raise is saved at once; the same stale protection holds for a note's «Senken bestätigen».
// Heimleitung of the synthetic example home, 390 px. The cell is restored afterwards. Fixed rule; no AI.
const PASSWORD = "navora-local-only";
const HOME = "kundebs.test@navora.test";
const INST = "00000000-0000-4000-a000-0000000004c1";
const DB_URL = process.env.E2E_DB_URL ?? "postgresql://postgres:postgres@127.0.0.1:54322/postgres";
const LOCAL_DB = /^postgres(ql)?:\/\/[^@]+@(127\.0\.0\.1|localhost):54322\//;
const MARK = `E2E HD-3c-0-S1 ${Date.now()}`;
const RULE4 = "4 Personen, davon mindestens 1 HF";

function psql(sql: string): string {
  if (!LOCAL_DB.test(DB_URL)) throw new Error("HD-3c-0-S1 fixture: only the local Supabase database (port 54322)");
  return execFileSync("psql", [DB_URL, "-X", "-q", "-At", "-v", "ON_ERROR_STOP=1", "-c", sql], { encoding: "utf8" }).trim();
}
const ruleOf = (st: string, sh: string) =>
  psql(`select concat_ws('|', required_total, coalesce(required_grade, ''), required_grade_count, example) from public.institution_staffing_rules
        where station_id = '${st}' and shift_type_id = '${sh}'`);
const setRule = (st: string, sh: string, total: number) =>
  psql(`insert into public.institution_staffing_rules (institution_id, station_id, shift_type_id, required_total, required_grade,
          required_grade_count, example) values ('${INST}', '${st}', '${sh}', ${total}, 'nurse_hf_fh', 1, false)
        on conflict (station_id, shift_type_id) do update set required_total = ${total}, required_grade = 'nurse_hf_fh',
          required_grade_count = 1, example = false`);

async function signIn(page: Page) {
  await page.goto("/login");
  await page.getByLabel("E-Mail").fill(HOME);
  await page.getByLabel("Passwort").fill(PASSWORD);
  await page.getByRole("button", { name: "Anmelden" }).click();
  await page.waitForURL((url) => !url.pathname.startsWith("/login"));
  await page.goto("/heim");
  await expect(page.getByRole("heading", { name: "Dienstplanung" })).toBeVisible();
  if (await page.getByTestId("heim-empty").isVisible()) {
    await page.getByTestId("heim-load-example").click();
    await expect(page.getByTestId("heim-message")).toHaveText("Beispieldaten geladen (synthetisch).");
  }
}
async function noSideScroll(page: Page) {
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
}

test.describe.configure({ mode: "serial" });
let restore: { st: string; sh: string; rule: string } | null = null;
test.afterAll(() => {
  psql(`delete from public.institution_rule_notes where institution_id = '${INST}' and body like 'E2E HD-3c-0-S1 %'`);
  if (!restore) return;
  const { st, sh, rule } = restore;
  if (!rule) {
    psql(`delete from public.institution_staffing_rules where station_id = '${st}' and shift_type_id = '${sh}'`);
    return;
  }
  const [total, grade, count, example] = rule.split("|");
  psql(`update public.institution_staffing_rules set required_total = ${total}, required_grade = ${grade ? `'${grade}'` : "null"},
        required_grade_count = ${count}, example = ${example === "t"} where station_id = '${st}' and shift_type_id = '${sh}'`);
});

async function firstCell(page: Page): Promise<{ st: string; sh: string }> {
  await page.goto("/heim?ansicht=einstellungen");
  const form = page.getByTestId("heim-rule-form").first();
  const st = await form.getAttribute("data-station-id");
  const sh = await form.getAttribute("data-shift-id");
  if (!st || !sh) throw new Error("example home has no rule form");
  if (!restore) restore = { st, sh, rule: ruleOf(st, sh) };
  return { st, sh };
}

test("HD-3c-0-S1: the plain form asks before it lowers, refuses a stale confirmation, then lowers what it shows (390 px)", async ({ page }) => {
  test.setTimeout(150_000);
  await page.setViewportSize({ width: 390, height: 900 });
  await signIn(page);
  const { st, sh } = await firstCell(page);
  setRule(st, sh, 4);
  await page.goto("/heim?ansicht=einstellungen");
  const form = () => page.locator(`[data-testid="heim-rule-form"][data-station-id="${st}"][data-shift-id="${sh}"]`);
  const lowerTo2 = async () => {
    await form().locator('input[name="total"]').fill("2");
    await form().locator('input[name="gradeCount"]').fill("1");
    await form().locator('select[name="grade"]').selectOption("nurse_hf_fh");
    await form().getByRole("button", { name: "Speichern" }).click();
  };

  // CGR-309: asked first, nothing written.
  await lowerTo2();
  await expect(page.getByTestId("heim-message")).toHaveText(/^Nichts wurde gespeichert: Diese Werte senken die Mindestbesetzung an jedem Tag\./);
  expect(ruleOf(st, sh)).toBe("4|nurse_hf_fh|1|f");
  const box = page.getByTestId("heim-rule-lower");
  await expect(box).toHaveAttribute("role", "alert");
  await expect(box.getByTestId("heim-rule-lower-values")).toContainText(`bisher ${RULE4} → neu 2 Personen, davon mindestens 1 HF.`);
  await noSideScroll(page);
  await box.getByTestId("heim-rule-lower-cancel").click();
  await expect(page.getByTestId("heim-rule-lower")).toHaveCount(0);
  expect(ruleOf(st, sh)).toBe("4|nurse_hf_fh|1|f");

  // CGR-308 (b): the box says 4 → 2; another lead raises the cell to 6 in between; the click writes nothing.
  await lowerTo2();
  await expect(page.getByTestId("heim-rule-lower")).toBeVisible();
  setRule(st, sh, 6);
  await page.getByTestId("heim-rule-confirm-lower").click();
  await expect(page.getByTestId("heim-message")).toHaveText(/^Nichts wurde gespeichert: Die Mindestbesetzung wurde inzwischen geändert\./);
  expect(ruleOf(st, sh)).toBe("6|nurse_hf_fh|1|f");
  await expect(page.getByTestId("heim-rule-lower-values")).toContainText("bisher 6 Personen, davon mindestens 1 HF → neu 2 Personen");

  // Confirmed with the value shown now: lowered, audited with previous 6.
  await page.getByTestId("heim-rule-confirm-lower").click();
  await expect(page.getByTestId("heim-message")).toHaveText("Vorgabe gespeichert. Die Mindestbesetzung ist gesenkt; ab dem nächsten Vorschlag gilt sie an jedem Tag.");
  expect(ruleOf(st, sh)).toBe("2|nurse_hf_fh|1|f");
  expect(psql(`select concat_ws('|', changed -> 'previous' ->> 'required_total', changed ->> 'lowered') from public.institution_audit_events
               where command = 'institution_set_staffing_rule' and institution_id = '${INST}' and entity_id = '${st}' order by id desc limit 1`)).toBe("6|true");

  // A raise is saved at once.
  await form().locator('input[name="total"]').fill("3");
  await form().getByRole("button", { name: "Speichern" }).click();
  await expect(page.getByTestId("heim-message")).toHaveText("Vorgabe gespeichert.");
  expect(ruleOf(st, sh)).toBe("3|nurse_hf_fh|1|f");
  await noSideScroll(page);
});

test("HD-3c-0-S1: a note's «Senken bestätigen» after the cell changed writes nothing and shows the current value (390 px)", async ({ page }) => {
  test.setTimeout(150_000);
  await page.setViewportSize({ width: 390, height: 900 });
  await signIn(page);
  const { st, sh } = await firstCell(page);
  setRule(st, sh, 4);
  await page.goto("/heim?ansicht=einstellungen");
  const add = page.getByTestId("heim-note-add");
  await add.getByTestId("heim-note-text").fill(`${MARK} zwei, davon eine HF`);
  await add.getByTestId("heim-note-save").click();
  const note = () => page.getByTestId("heim-note").filter({ hasText: `${MARK} zwei` });
  await expect(note()).toHaveAttribute("data-status", "draft");
  const f = note().getByTestId("heim-note-staffing-form");
  await f.getByTestId("heim-note-station").selectOption(st);
  await f.getByTestId("heim-note-shift").selectOption(sh);
  await f.getByTestId("heim-note-total").fill("2");
  await f.getByTestId("heim-note-grade-count").fill("1");
  await f.getByTestId("heim-note-grade").selectOption("nurse_hf_fh");
  await f.getByTestId("heim-note-confirm-staffing").click();
  await expect(note().getByTestId("heim-note-lower-values")).toContainText(`bisher ${RULE4} → neu 2 Personen`);

  setRule(st, sh, 6);
  await note().getByTestId("heim-note-confirm-lower").click();
  await expect(page.getByTestId("heim-message")).toHaveText(/^Nichts wurde bestätigt: Die Mindestbesetzung wurde inzwischen geändert\./);
  expect(ruleOf(st, sh)).toBe("6|nurse_hf_fh|1|f");
  await expect(note()).toHaveAttribute("data-status", "draft");
  await expect(note().getByTestId("heim-note-lower-values")).toContainText("bisher 6 Personen, davon mindestens 1 HF → neu 2 Personen");
  await note().getByTestId("heim-note-confirm-lower").click();
  await expect(page.getByTestId("heim-message")).toHaveText("Bestätigt. Die Mindestbesetzung ist gesenkt; ab dem nächsten Vorschlag gilt sie an jedem Tag.");
  expect(ruleOf(st, sh)).toBe("2|nurse_hf_fh|1|f");
  await noSideScroll(page);
});
