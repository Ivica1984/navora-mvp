import { execFileSync } from "node:child_process";
import { expect, test, type Page } from "@playwright/test";

// HD-3c-0 (brief docs/agents/briefs/HD-3c-0.md; migration 0196; ADR-239): a rule in the home's own words beside the
// existing form. At 390 × 900 px and 1440 × 900 px:
// - the lead writes a note; it is a draft and acts on nothing; the form beside it is empty («Keine KI»);
// - values outside the existing checks are refused with a visible text, nothing is written, the note stays draft;
// - «Als Mindestbesetzung bestätigen» writes exactly one rule (read back from the table) and the note says «Wirksam»;
//   a later change in the plain form makes it say «Nicht mehr wie bestätigt wirksam» with the current rule;
// - «Nicht als Regel abbildbar» puts a second note into the list «Der Plan beachtet diese Punkte nicht.» on the week view;
// - «Notiz löschen» removes both notes; the confirmed rule stays;
// - negatives: a planner sees the list but no settings, a viewer and a team nurse see neither.
// The test restores the rule and the lead role in `afterAll` (local database only). Fixed rules, no AI.
const PASSWORD = "navora-local-only";
const HOME = "kundebs.test@navora.test";
const NURSE = "pflegebs.test@navora.test";
const INST = "00000000-0000-4000-a000-0000000004c1";
const LEAD_USER = "00000000-0000-4000-a000-0000000009e8";
const DB_URL = process.env.E2E_DB_URL ?? "postgresql://postgres:postgres@127.0.0.1:54322/postgres";
const LOCAL_DB = /^postgres(ql)?:\/\/[^@]+@(127\.0\.0\.1|localhost):54322\//;
const MARK = `E2E HD-3c-0 ${Date.now()}`;

function psql(sql: string): string {
  if (!LOCAL_DB.test(DB_URL)) throw new Error("HD-3c-0 fixture: only the local Supabase database (port 54322)");
  return execFileSync("psql", [DB_URL, "-X", "-q", "-At", "-v", "ON_ERROR_STOP=1", "-c", sql], { encoding: "utf8" }).trim();
}
const setRole = (role: string) => psql(`update public.institution_members set role = '${role}' where institution_id = '${INST}' and user_id = '${LEAD_USER}'`);
const ruleOf = (st: string, sh: string) =>
  psql(`select concat_ws('|', required_total, coalesce(required_grade, ''), required_grade_count, example) from public.institution_staffing_rules
        where station_id = '${st}' and shift_type_id = '${sh}'`);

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
async function ensureExample(page: Page) {
  await page.goto("/heim");
  await expect(page.getByRole("heading", { name: "Dienstplanung" })).toBeVisible();
  if (await page.getByTestId("heim-empty").isVisible()) {
    await page.getByTestId("heim-load-example").click();
    await expect(page.getByTestId("heim-message")).toHaveText("Beispieldaten geladen (synthetisch).");
  }
}
async function addNote(page: Page, text: string) {
  await page.goto("/heim?ansicht=einstellungen");
  const add = page.getByTestId("heim-note-add");
  await add.getByTestId("heim-note-text").fill(text);
  await add.getByTestId("heim-note-save").click();
  await expect(page.getByTestId("heim-message")).toHaveText("Notiz gespeichert (Entwurf). Sie wirkt erst, wenn Sie sie als Regel bestätigen.");
  const note = page.getByTestId("heim-note").filter({ hasText: text });
  await expect(note).toHaveAttribute("data-status", "draft");
  return note;
}

test.describe.configure({ mode: "serial" });

let restore: { st: string; sh: string; rule: string } | null = null;
test.afterAll(() => {
  setRole("lead");
  psql(`delete from public.institution_rule_notes where institution_id = '${INST}' and body like 'E2E HD-3c-0 %'`);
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

for (const [w, h] of [[390, 900], [1440, 900]] as const) {
  test(`HD-3c-0: note → refused values → confirmed rule → not mappable → list → delete (${w} px)`, async ({ page }) => {
    test.setTimeout(150_000);
    await page.setViewportSize({ width: w, height: h });
    await signIn(page, HOME);
    await ensureExample(page);

    const ruleNote = await addNote(page, `${MARK} ${w} Am Wochenende im Frühdienst immer zwei, davon eine HF`);
    await expect(ruleNote).toContainText("Keine KI. Formular selbst ausfüllen.");
    const form = ruleNote.getByTestId("heim-note-staffing-form");
    // The form is empty: no number is guessed from the text.
    await expect(form.getByTestId("heim-note-total")).toHaveValue("");
    await expect(form.getByTestId("heim-note-grade-count")).toHaveValue("");
    await noSideScroll(page);

    const st = await form.getByTestId("heim-note-station").locator("option:not([disabled])").first().getAttribute("value");
    const sh = await form.getByTestId("heim-note-shift").locator("option:not([disabled])").first().getAttribute("value");
    if (!st || !sh) throw new Error("example home has no station or shift type");
    if (!restore) restore = { st, sh, rule: ruleOf(st, sh) };
    const before = ruleOf(st, sh);
    await form.getByTestId("heim-note-station").selectOption(st);
    await form.getByTestId("heim-note-shift").selectOption(sh);

    // Refused by the existing check: more «davon mindestens» than persons. Nothing written; the note stays draft.
    await form.getByTestId("heim-note-total").fill("1");
    await form.getByTestId("heim-note-grade-count").fill("2");
    await form.getByTestId("heim-note-grade").selectOption("nurse_hf_fh");
    await form.getByTestId("heim-note-confirm-staffing").click();
    await expect(page.getByTestId("heim-message")).toHaveText(/^Diese Werte passen nicht in die Mindestbesetzung.*die Notiz bleibt Entwurf\.$/);
    expect(ruleOf(st, sh)).toBe(before);
    const again = page.getByTestId("heim-note").filter({ hasText: `${MARK} ${w} Am Wochenende` });
    await expect(again).toHaveAttribute("data-status", "draft");

    // Confirmed: exactly the entered rule, read back from the table; the note says «Wirksam».
    const f2 = again.getByTestId("heim-note-staffing-form");
    await f2.getByTestId("heim-note-station").selectOption(st);
    await f2.getByTestId("heim-note-shift").selectOption(sh);
    await f2.getByTestId("heim-note-total").fill("2");
    await f2.getByTestId("heim-note-grade-count").fill("1");
    await f2.getByTestId("heim-note-grade").selectOption("nurse_hf_fh");
    await f2.getByTestId("heim-note-confirm-staffing").click();
    await expect(page.getByTestId("heim-message")).toHaveText("Bestätigt. Ab dem nächsten Vorschlag gilt die Formularregel.");
    expect(ruleOf(st, sh)).toBe("2|nurse_hf_fh|1|f");
    const confirmed = page.getByTestId("heim-note").filter({ hasText: `${MARK} ${w} Am Wochenende` });
    await expect(confirmed).toHaveAttribute("data-status", "confirmed");
    await expect(confirmed.getByTestId("heim-note-state")).toHaveAttribute("data-effective", "yes");
    await expect(confirmed.getByTestId("heim-note-state")).toContainText("2 Personen, davon mindestens 1 HF");

    // A later change in the plain form: the note no longer claims to act and names the current rule.
    psql(`update public.institution_staffing_rules set required_total = 3, required_grade = null, required_grade_count = 0
          where station_id = '${st}' and shift_type_id = '${sh}'`);
    await page.reload();
    const changed = page.getByTestId("heim-note").filter({ hasText: `${MARK} ${w} Am Wochenende` });
    await expect(changed.getByTestId("heim-note-state")).toHaveAttribute("data-effective", "no");
    await expect(changed.getByTestId("heim-note-state")).toContainText("Nicht mehr wie bestätigt wirksam");
    await expect(changed.getByTestId("heim-note-state")).toContainText("Aktuell gilt: 3 Personen.");

    // Not mappable: listed on the week view with «Der Plan beachtet diese Punkte nicht.»
    const other = await addNote(page, `${MARK} ${w} Frau Test möchte nicht neben Herrn Beispiel arbeiten`);
    await other.getByTestId("heim-note-mark").click();
    await expect(page.getByTestId("heim-message")).toHaveText("Als «nicht als Regel abbildbar» markiert. Der Plan beachtet diesen Punkt nicht.");
    await page.goto("/heim?ansicht=woche");
    const list = page.getByTestId("heim-not-considered");
    await expect(list).toContainText("Der Plan beachtet diese Punkte nicht.");
    await expect(list.getByTestId("heim-not-considered-item").filter({ hasText: `${MARK} ${w} Frau Test` })).toBeVisible();
    await noSideScroll(page);

    // Delete both notes; the confirmed rule stays as it is.
    await page.goto("/heim?ansicht=einstellungen");
    for (const t of [`${MARK} ${w} Am Wochenende`, `${MARK} ${w} Frau Test`]) {
      await page.getByTestId("heim-note").filter({ hasText: t }).getByTestId("heim-note-delete").click();
      await expect(page.getByTestId("heim-message")).toHaveText("Notiz gelöscht. Eine bestätigte Regel bleibt, wie sie ist.");
      await expect(page.getByTestId("heim-note").filter({ hasText: t })).toHaveCount(0);
    }
    expect(ruleOf(st, sh)).toBe("3||0|f");
  });
}

test("HD-3c-0 negatives: a planner sees the list but no settings; a viewer and a team nurse see neither (390 px)", async ({ page }) => {
  test.setTimeout(120_000);
  await page.setViewportSize({ width: 390, height: 900 });
  await signIn(page, HOME);
  await ensureExample(page);
  await addNote(page, `${MARK} neg Nachts nie allein auf der Station`);
  await page.getByTestId("heim-note").filter({ hasText: `${MARK} neg` }).getByTestId("heim-note-mark").click();
  await expect(page.getByTestId("heim-message")).toHaveText("Als «nicht als Regel abbildbar» markiert. Der Plan beachtet diesen Punkt nicht.");
  try {
    setRole("planner");
    await page.goto("/heim?ansicht=woche");
    await expect(page.getByTestId("heim-not-considered-item").filter({ hasText: `${MARK} neg` })).toBeVisible();
    await page.goto("/heim?ansicht=einstellungen");
    await expect(page.getByTestId("heim-rule-notes")).toHaveCount(0);
    await expect(page.getByTestId("heim-note-add")).toHaveCount(0);

    setRole("viewer");
    await page.goto("/heim?ansicht=woche");
    await expect(page.getByRole("heading", { name: "Dienstplanung" })).toBeVisible();
    await expect(page.getByTestId("heim-not-considered")).toHaveCount(0);
    await expect(page.getByText(`${MARK} neg`)).toHaveCount(0);
  } finally {
    setRole("lead");
  }
  await signIn(page, NURSE);
  await page.goto("/heim?ansicht=woche");
  await expect(page.getByText(`${MARK} neg`)).toHaveCount(0);
  await expect(page.getByTestId("heim-not-considered")).toHaveCount(0);
});
