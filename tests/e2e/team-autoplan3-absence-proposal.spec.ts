import { expect, test, type Page } from "@playwright/test";
import { zurichDay } from "./support/durchgang-time";
import { cleanup, COLLEAGUE, fixture, NURSE, psql, responsibleOf, teamName, teamOf } from "./support/team-autoplan3";

// TEAM-AUTOPLAN-3 R6/R7 e2e (brief docs/agents/briefs/TEAM-AUTOPLAN-3.md; contract input §4 `e2e`): a member records an
// absence for a colleague in the «Ich kann nicht arbeiten» dialog on /field at 390 px; the dialog says at once that one
// visit was released (state 1) and, from the second command (propose_after_absence), that a proposal names someone for
// it (state 2); the week strip names the run «nach Abwesenheit», no person; she opens the day and confirms the line; the
// visit has her as the responsible person only after that confirmation (FE-039). No horizontal scroll at 390 px.
// Fixture (local database only, tests/e2e/support/team-autoplan3.ts, key 3903): an own small team in Testorganisation S
// with pflegebs and kolleginbs and one visit of kolleginbs on day +3 at 05:50–06:20. The absence covers exactly that time,
// so it releases nothing in Testteam Basel; own team, so no other spec's switch, lines or counts change. The absence is
// withdrawn and the visit cancelled at the end (afterAll). Fixed, checkable rules (ABS1, PLAN2 R2, PLAN3); no model.
const PASSWORD = "navora-local-only";
const VIEWER = "pflegebs.test@navora.test";
const KEY = 3903;
const TEAM = teamOf(KEY);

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

test.describe.configure({ mode: "serial" });
test.afterAll(() => cleanup(KEY));

test("TEAM-AUTOPLAN-3 at 390 px: an absence releases the visit, the dialog names the proposal at once, a confirmation assigns it", async ({ page }) => {
  test.setTimeout(120_000);
  const day = zurichDay(Date.now(), 3);
  fixture(KEY, day);
  const responsible = () => responsibleOf(KEY);
  expect(responsible()).toBe(COLLEAGUE);

  await page.setViewportSize({ width: 390, height: 844 });
  await signIn(page, VIEWER);
  await page.goto(`/field?datum=${day}`);
  const absence = page.getByTestId("absence");
  await absence.getByTestId("absence-open").click();
  const form = absence.getByRole("form", { name: "Abwesenheit erfassen" });
  await form.locator("select[name=who]").selectOption(`${TEAM}|${COLLEAGUE}`);
  await form.getByLabel("Von", { exact: true }).fill(day);
  await form.getByLabel("Bis", { exact: true }).fill(day);
  await form.getByLabel("ab Uhrzeit (optional)").fill("05:50");
  await form.getByLabel("bis Uhrzeit (optional)").fill("06:20");
  await form.getByTestId("absence-save").click();

  // State 1 at once, state 2 from the second command; both in words, no person, no client.
  await expect(form).toHaveCount(0);
  await expect(absence.getByTestId("command-error")).toHaveCount(0);
  await expect(absence.getByTestId("absence-released")).toHaveText("1 Einsatz freigegeben: er ist jetzt im Team offen.");
  const proposal = absence.getByTestId("absence-proposal");
  await expect(proposal).toHaveAttribute("data-state", "ok", { timeout: 30_000 });
  await expect(proposal.getByRole("listitem")).toHaveText(["Vorschlag erstellt für 1 Einsatz, 0 ohne Vorschlag (nächste 7 Tage)."]);
  await expect(absence.getByTestId("absence-result")).not.toContainText("Pflegekraft");
  await expect(absence.getByRole("link", { name: "Zum Tagesplan" })).toHaveAttribute("href", "/team/tagesplan");
  await expect(page.getByRole("dialog", { name: "Ich kann nicht arbeiten" }).getByRole("button", { name: "Schliessen" })).toBeFocused();
  await noSideScroll(page);
  expect(responsible(), "R2/FE-039: released, and the proposal is not applied").toBe("-");

  // The week strip of the team names the absence run; the day's list has the named line; she confirms it.
  await page.goto(`/team/tagesplan?team=${TEAM}`);
  await expect(page.getByRole("heading", { name: teamName(KEY) })).toBeVisible();
  const strip = page.getByTestId("week-strip");
  await expect(strip.getByTestId("week-strip-state")).toHaveText(/^Vorschlag nach Abwesenheit, \d{2}:\d{2}$/);
  const target = strip.locator(`[data-testid="week-strip-day"][data-date="${day}"]`);
  await expect(target.getByTestId("week-strip-day-text")).toHaveText("1 offen");
  await target.click();
  await page.waitForURL(new RegExp(`datum=${day}`));
  const line = page.getByTestId("day-plan-line").filter({ hasText: "05:50" });
  await expect(line).toHaveCount(1);
  await expect(line.getByTestId("day-plan-qual-label")).toHaveText("Qualifikation geprüft nach Kategorie, nicht nach Tätigkeit");
  expect(responsible()).toBe("-");
  await line.getByRole("button", { name: "Bestätigen", exact: true }).click();
  await expect(line.getByTestId("day-plan-decision")).toHaveText("bestätigt");
  expect(responsible(), "the confirmation assigns the proposed colleague").toBe(NURSE);
  await noSideScroll(page);

  // Clean-up through the command: the absence is withdrawn (the visit is taken, so nothing returns and nothing closes).
  const group = psql(`select absence_group from public.member_absences where team_id = '${TEAM}' and user_id = '${COLLEAGUE}'
                        and withdrawn_at is null order by created_at desc limit 1`);
  expect(group).toMatch(/^[0-9a-f-]{36}$/);
  await page.goto("/field");
  const mine = page.getByTestId("absence-list").getByRole("listitem").filter({ hasText: "05:50" }).filter({ hasText: "von dir erfasst" });
  await mine.first().getByRole("button", { name: "Zurückziehen" }).click();
  await expect(mine).toHaveCount(0);
  expect(responsible(), "a taken visit stays with the person who has it").toBe(NURSE);
});
