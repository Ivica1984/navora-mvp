import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { expect, test, type Page } from "@playwright/test";
import { navItemsFor, type NavAccess } from "@/lib/auth/nav";
import {
  backdateEvaluation,
  backdateSchedulerRun,
  breakReaders,
  clearTodayDelay,
  evaluateNow,
  holdEvaluationLock,
  restoreReaders,
  restoreSchedulerRun,
  schedulerRunAt,
  untilDelayRecorded,
  type HeldLock,
} from "../e2e/support/sig-run-health";
import { installFault, letNextReadEvaluate, openFixtureSignal, restore as restoreF1 } from "../e2e/support/sig-run-isolate-f1";
import { cleanup as cleanupAbsence, COLLEAGUE, fixture as absenceFixture, teamOf, VISIT_FROM, VISIT_TO } from "../e2e/support/team-autoplan3";
import { zurichDay } from "../e2e/support/durchgang-time";
import {
  holdQualityTypesLock,
  NURSE_EMAIL as F1_CORR_NURSE,
  releaseQualityTypesLock,
  seedStartedVisit as seedF1CorrVisit,
  SHOT_VISITS as F1_CORR_VISITS,
} from "../e2e/support/f1-corr";
import {
  holdLock as holdF1GuardLock,
  NURSE_EMAIL as F1_GUARD_NURSE,
  releaseLock as releaseF1GuardLock,
  seedF1Guard,
  SHOT_FIXTURES as F1_GUARD_FIXTURES,
} from "../e2e/support/f1-guard";

// UX1-14 (ADR-103): every protected route on the synthetic seed, at 390 × 844 and 1440 × 900, signed in with each
// role that may open it. The routes per person come from the same table as the menu (src/lib/auth/nav.ts), plus the
// pages that are not menu items: /team for team members and the first-MVP pages /teams and /visits (every member,
// until UX2 decides them). Fails only on a render error (HTTP status >= 500, an uncaught page error, the Next.js error
// page); a visual difference is `uxa`'s review, not a test result. Synthetic local-only accounts from supabase/seed.sql.
//
// UX1-18 (ADR-106): on every captured page, axe-core's `color-contrast` rule runs on the whole document (page content,
// not only the shell); a violation of impact serious or critical fails the person's test, after all her routes are
// captured. Exceptions: none. The findings go to ui-screenshots/axe_<role>_<viewport>.json for `uxa`. axe-core is
// fetched by the CI step with an exact version (AXE_CORE_PATH) and injected with page.evaluate (not a <script>, so
// the CSP is not loosened). /partners is a demo page off in CI (404, ADR-006): its colours are checked by
// tests/unit/ux1-contrast.test.ts only.
const PASSWORD = "navora-local-only";
const OUT = "ui-screenshots";

const VIEWPORTS = [
  { name: "390x844", width: 390, height: 844 },
  { name: "1440x900", width: 1440, height: 900 },
] as const;

// The seed people and their memberships (supabase/seed.sql). The menu itself is checked against the database in
// tests/unit/nav-access.test.ts and per person in tests/e2e/ux1.spec.ts.
const PEOPLE: ReadonlyArray<{ role: string; email: string; access: NavAccess }> = [
  { role: "nurse", email: "pflege.test@navora.test", access: { roles: ["nurse"], inTeam: true } },
  { role: "coach", email: "coach.test@navora.test", access: { roles: ["coach"], inTeam: false } },
  { role: "operations", email: "ops.test@navora.test", access: { roles: ["operations"], inTeam: false } },
  { role: "admin", email: "admin.test@navora.test", access: { roles: ["admin"], inTeam: false } },
];

function routesFor(access: NavAccess): string[] {
  // UX2-1 (ADR-131): /team is a menu item now; the set keeps each route once.
  const menu = navItemsFor(access).map((item) => item.href);
  // BK-b1s (e): the team's reach screen at 390 and 1440 for a team member. TEAM-AUTOPLAN-1 R7 (contract input §4
  // `ui-screenshots`): the day-plan page with the week strip.
  return [...new Set([...menu, ...(access.inTeam ? ["/team", "/team/einsatzgebiet", "/team/tagesplan"] : []), "/teams", "/visits"])];
}

const AXE_CORE_PATH = process.env.AXE_CORE_PATH ?? "node_modules/axe-core/axe.min.js";
const AXE_SOURCE = existsSync(AXE_CORE_PATH) ? readFileSync(AXE_CORE_PATH, "utf8") : null;
const FAILING_IMPACT = new Set(["serious", "critical"]);

type ContrastFinding = { route: string; impact: string | null; target: string; summary: string };

async function contrastFindings(page: Page, route: string): Promise<ContrastFinding[]> {
  expect(AXE_SOURCE, `axe-core not found at ${AXE_CORE_PATH} (UX1-18)`).not.toBeNull();
  await page.evaluate(AXE_SOURCE!);
  const violations = await page.evaluate(async () => {
    type AxeNode = { target: unknown[]; failureSummary?: string };
    type AxeViolation = { impact: string | null; nodes: AxeNode[] };
    const axe = (window as unknown as { axe: { run: (ctx: Document, opts: object) => Promise<{ violations: AxeViolation[] }> } }).axe;
    const result = await axe.run(document, { runOnly: { type: "rule", values: ["color-contrast"] }, resultTypes: ["violations"] });
    return result.violations.flatMap((v) =>
      v.nodes.map((n) => ({ impact: v.impact, target: n.target.map(String).join(" "), summary: n.failureSummary ?? "" })),
    );
  });
  return violations.map((v) => ({ route, ...v }));
}

function reportContrast(role: string, viewport: string, findings: ContrastFinding[]) {
  writeFileSync(`${OUT}/axe_${role}_${viewport}.json`, JSON.stringify(findings, null, 2));
  const failing = findings.filter((f) => f.impact && FAILING_IMPACT.has(f.impact));
  expect(failing.map((f) => `${f.route} ${f.target}: ${f.summary.replace(/\s+/g, " ")}`), "axe color-contrast (UX1-18)").toEqual([]);
}

const fileName = (role: string, route: string, viewport: string, suffix = "") =>
  `${OUT}/${role}${route.replace(/\//g, "_")}${suffix}_${viewport}.png`;

async function signIn(page: Page, email: string) {
  await page.goto("/login");
  await page.getByLabel("E-Mail").fill(email);
  await page.getByLabel("Passwort").fill(PASSWORD);
  await page.getByRole("button", { name: "Anmelden" }).click();
  await page.waitForURL((url) => !url.pathname.startsWith("/login"));
}

async function capture(page: Page, route: string, file: string, errors: string[]) {
  const response = await page.goto(route);
  const status = response?.status() ?? 0;
  expect(status, `${route}: HTTP ${status}`).toBeLessThan(500);
  await page.waitForLoadState("networkidle");
  // The Next.js error page ("Application error" / "This page couldn't load") is a render error.
  await expect(page.getByText(/Application error|This page couldn.t load|Internal Server Error/), route).toHaveCount(0);
  await page.screenshot({ path: file, fullPage: true });
  expect(errors, `${route}: uncaught page errors`).toEqual([]);
  return contrastFindings(page, route);
}

test.beforeAll(() => {
  mkdirSync(OUT, { recursive: true });
});

for (const viewport of VIEWPORTS) {
  test(`login page at ${viewport.name}`, async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", (err) => errors.push(err.message));
    await page.setViewportSize({ width: viewport.width, height: viewport.height });
    const findings = await capture(page, "/login", fileName("public", "/login", viewport.name), errors);
    reportContrast("public", viewport.name, findings);
  });

  // SIGN-IN-WAIT: the page for somebody whose start page could not be loaded. It reads nothing, so it opens as it is.
  test(`start page not loaded at ${viewport.name}`, async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", (err) => errors.push(err.message));
    await page.setViewportSize({ width: viewport.width, height: viewport.height });
    await signIn(page, PEOPLE[0].email);
    const findings = await capture(page, "/start", fileName("signed-in", "/start", viewport.name), errors);
    reportContrast("signed-in", viewport.name, findings);
  });

  for (const person of PEOPLE) {
    test(`${person.role}: every route she may open at ${viewport.name}`, async ({ page }) => {
      test.setTimeout(120_000);
      const errors: string[] = [];
      page.on("pageerror", (err) => errors.push(err.message));
      await page.setViewportSize({ width: viewport.width, height: viewport.height });
      await signIn(page, person.email);
      const findings: ContrastFinding[] = [];
      for (const route of routesFor(person.access)) {
        findings.push(...(await capture(page, route, fileName(person.role, route, viewport.name), errors)));
      }
      reportContrast(person.role, viewport.name, findings);
    });
  }
}

// UX1-19 (ii), UXR-8 (ADR-105): one capture of /field with the browser in dark mode. :root declares
// `color-scheme: light` until a dark theme is designed, so the page must look like the light capture.
test.describe("dark browser setting", () => {
  test.use({ colorScheme: "dark" });

  test("nurse: /field at 390x844 with colorScheme dark", async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", (err) => errors.push(err.message));
    await page.setViewportSize({ width: 390, height: 844 });
    await signIn(page, "pflege.test@navora.test");
    reportContrast("nurse-dark", "390x844", await capture(page, "/field", fileName("nurse", "/field", "390x844", "_dark"), errors));
  });
});

// HD-2 slice 6 (brief HD.md §4 row HD-2, gate `uxa`): the home's planning views and the review screen of a prepared
// external order, at 390 and 1440, for the home lead `kundebs.test` (a client member, so not in PEOPLE above). The
// draft is prepared on a gap 12 weeks ahead (no e2e spec of this database uses that week; this job has its own stack)
// and left unsent. Same render-error and contrast rules as every other capture.
for (const viewport of VIEWPORTS) {
  test(`home lead: /heim week, month and the order review screen at ${viewport.name}`, async ({ page }) => {
    test.setTimeout(120_000);
    const errors: string[] = [];
    page.on("pageerror", (err) => errors.push(err.message));
    await page.setViewportSize({ width: viewport.width, height: viewport.height });
    await signIn(page, "kundebs.test@navora.test");
    await page.goto("/heim");
    if (await page.getByTestId("heim-empty").isVisible()) {
      await page.getByTestId("heim-load-example").click();
      await expect(page.getByTestId("heim-message")).toHaveText("Beispieldaten geladen (synthetisch).");
    }
    const day = new Date(Date.now() + (viewport.width === 390 ? 84 : 91) * 86_400_000).toISOString().slice(0, 10);
    const findings: ContrastFinding[] = [];
    // HEIM-VIEWS (canvas A1, A2, A3, P1, P2): overview, station week with an opened gap shift, day, month, personal plan
    // and its A4 print.
    findings.push(...(await capture(page, `/heim?ansicht=uebersicht&datum=${day}`, fileName("home", "/heim_uebersicht", viewport.name), errors)));
    const week = `/heim?ansicht=woche&datum=${day}`;
    findings.push(...(await capture(page, week, fileName("home", "/heim_woche", viewport.name), errors)));
    await page.goto(week);
    await page.locator('[data-testid="heim-week-cell"][data-status="gap"]').first().click();
    await expect(page.getByTestId("heim-shift-panel")).toBeVisible();
    const opened = page.url();
    findings.push(...(await capture(page, opened, fileName("home", "/heim_woche_dienst", viewport.name), errors)));
    findings.push(...(await capture(page, opened.replace("ansicht=woche", "ansicht=tag"), fileName("home", "/heim_tag", viewport.name), errors)));
    findings.push(...(await capture(page, `/heim?ansicht=monat&datum=${day}`, fileName("home", "/heim_monat", viewport.name), errors)));
    await page.goto(`/heim?ansicht=personal&datum=${day}`);
    await page.getByTestId("heim-staff-link").first().click();
    await expect(page.getByTestId("heim-person")).toBeVisible();
    findings.push(...(await capture(page, page.url(), fileName("home", "/heim_person", viewport.name), errors)));
    await page.getByTestId("heim-person-print").click();
    await expect(page.getByTestId("heim-print")).toBeVisible();
    findings.push(...(await capture(page, page.url(), fileName("home", "/heim_druck", viewport.name), errors)));
    await page.goto(opened);
    await page.getByTestId("heim-shift-panel").getByTestId("heim-prepare-order").click();
    await expect(page.getByTestId("heim-order-review")).toBeVisible();
    await page.waitForLoadState("networkidle");
    await page.screenshot({ path: fileName("home", "/heim_auftrag", viewport.name), fullPage: true });
    expect(errors, "/heim review: uncaught page errors").toEqual([]);
    findings.push(...(await contrastFindings(page, "/heim?ansicht=auftrag")));
    reportContrast("home", viewport.name, findings);
  });
}

// HEIM-ACL (brief docs/agents/briefs/HEIM-ACL.md criterion 9, gate `uxa`): every role of a home at 390 and 1440 — the
// lead's «Zugänge für Stationen», the station lead's and the staff member's own station (week and staff). The lead
// gives the two seed accounts access to «Rhein 2» on this job's own stack. Same render-error and contrast rules.
for (const viewport of VIEWPORTS) {
  test(`home roles: lead access settings, station lead and staff of Rhein 2 at ${viewport.name}`, async ({ page }) => {
    test.setTimeout(180_000);
    const errors: string[] = [];
    page.on("pageerror", (err) => errors.push(err.message));
    await page.setViewportSize({ width: viewport.width, height: viewport.height });
    await signIn(page, "kundebs.test@navora.test");
    await page.goto("/heim");
    if (await page.getByTestId("heim-empty").isVisible()) {
      await page.getByTestId("heim-load-example").click();
      await expect(page.getByTestId("heim-message")).toHaveText("Beispieldaten geladen (synthetisch).");
    }
    for (const [email, role] of [["stationsleitung.test@navora.test", "Stationsleitung"], ["mitarbeit.test@navora.test", "Mitarbeitende"]] as const) {
      await page.goto("/heim?ansicht=einstellungen");
      const form = page.getByTestId("heim-access-form");
      await form.getByTestId("heim-access-email").fill(email);
      await form.getByTestId("heim-access-role").selectOption({ label: role });
      await form.getByTestId("heim-access-station").selectOption({ label: "Rhein 2" });
      await form.getByTestId("heim-access-grant").click();
      await expect(page.getByTestId("heim-access-member").filter({ hasText: email })).toBeVisible();
    }
    const leadFindings: ContrastFinding[] = [];
    leadFindings.push(...(await capture(page, "/heim?ansicht=einstellungen", fileName("home", "/heim_zugaenge", viewport.name), errors)));
    reportContrast("home-access", viewport.name, leadFindings);

    const day = new Date(Date.now() + (viewport.width === 390 ? 98 : 105) * 86_400_000).toISOString().slice(0, 10);
    for (const [email, who] of [["stationsleitung.test@navora.test", "station-lead"], ["mitarbeit.test@navora.test", "staff"]] as const) {
      await page.context().clearCookies();
      await signIn(page, email);
      const findings: ContrastFinding[] = [];
      findings.push(...(await capture(page, `/heim?ansicht=woche&datum=${day}`, fileName(who, "/heim_woche", viewport.name), errors)));
      findings.push(...(await capture(page, `/heim?ansicht=personal&datum=${day}`, fileName(who, "/heim_personal", viewport.name), errors)));
      reportContrast(who, viewport.name, findings);
    }
  });
}

// SIG-RUN-HEALTH (brief A9; `uxa` 2026-12-04 18:01): the evaluator line in each state, on /team (nurse) and /operations
// (Operations), at 390 and 1440: «Status unbekannt», «verzögert», «heute verzögert», «läuft nicht». The states are
// brought about through the real chain (fixtures in tests/e2e/support/sig-run-health.ts; this job's own stack) and
// undone afterwards. Each capture waits for its state; «läuft nicht» is retried up to three times because the next cron
// minute restores the scheduler's run; the run time taken before is put back at the end. Same render-error and contrast rules as every other capture.
for (const viewport of VIEWPORTS) {
  test(`SIG-RUN-HEALTH: evaluator line states on /team and /operations at ${viewport.name}`, async ({ browser }) => {
    test.setTimeout(240_000);
    const errors: string[] = [];
    const contexts = await Promise.all([browser.newContext(), browser.newContext()]);
    const [team, ops] = await Promise.all(contexts.map((c) => c.newPage()));
    for (const page of [team, ops]) {
      page.on("pageerror", (err) => errors.push(err.message));
      await page.setViewportSize({ width: viewport.width, height: viewport.height });
    }
    await signIn(team, "pflege.test@navora.test");
    await signIn(ops, "ops.test@navora.test");
    const teamLine = team.getByTestId("signal-run-line");
    const findings: ContrastFinding[] = [];
    const shoot = async (state: string) => {
      findings.push(...(await capture(team, "/team", fileName("nurse", `/team_lauf_${state}`, viewport.name), errors)));
      findings.push(...(await capture(ops, "/operations", fileName("operations", `/operations_lauf_${state}`, viewport.name), errors)));
    };
    let lock: HeldLock | null = null;
    const ranAt = schedulerRunAt();
    try {
      clearTodayDelay();
      evaluateNow();

      breakReaders();
      try {
        await team.goto("/team");
        await expect(teamLine).toHaveAttribute("data-state", "unknown");
        await shoot("unbekannt");
      } finally {
        restoreReaders();
      }

      lock = await holdEvaluationLock();
      backdateEvaluation();
      await team.goto("/team");
      await expect(teamLine).toHaveAttribute("data-state", "late");
      await shoot("verzoegert");
      await lock.release();
      lock = null;

      expect(await untilDelayRecorded(), "today's delay recorded by the deferred trigger").toBeGreaterThan(0);
      await team.goto("/team");
      await expect(teamLine).toHaveAttribute("data-state", "late_today");
      await shoot("heute_verzoegert");

      for (let attempt = 1; attempt <= 3; attempt++) {
        backdateSchedulerRun();
        await team.goto("/team");
        await ops.goto("/operations");
        if ((await teamLine.getAttribute("data-state")) === "down") break;
      }
      await expect(teamLine).toHaveAttribute("data-state", "down");
      backdateSchedulerRun();
      await shoot("laeuft_nicht");
    } finally {
      await lock?.release();
      clearTodayDelay();
      // The next test (the other viewport) starts within the same minute: «läuft» again before it.
      restoreSchedulerRun(ranAt);
      await Promise.all(contexts.map((c) => c.close()));
    }
    reportContrast("sig-run-health", viewport.name, findings);
  });
}

// SIG-RUN-ISOLATE-F1 (brief F2; `uxa` gate): an organisation's evaluation fails during the page read. The nurse's open P1
// stays on /field and /team, marked «nicht aktuell», with the partial line first in the signal section. The fault is
// real (fixtures in tests/e2e/support/sig-run-isolate-f1.ts; this job's own stack), installed for this capture only and
// removed in `finally`. Same render-error and contrast rules as every other capture.
for (const viewport of VIEWPORTS) {
  test(`SIG-RUN-ISOLATE-F1: open signals marked not current on /field and /team at ${viewport.name}`, async ({ page }) => {
    test.setTimeout(120_000);
    const errors: string[] = [];
    page.on("pageerror", (err) => errors.push(err.message));
    await page.setViewportSize({ width: viewport.width, height: viewport.height });
    await signIn(page, "pflege.test@navora.test");
    const findings: ContrastFinding[] = [];
    installFault();
    try {
      openFixtureSignal();
      for (const route of ["/field", "/team"]) {
        letNextReadEvaluate();
        findings.push(...(await capture(page, route, fileName("nurse", `${route}_signale_nicht_aktuell`, viewport.name), errors)));
        await expect(page.getByTestId("safety-signals-not-current")).toBeVisible();
      }
    } finally {
      restoreF1();
    }
    reportContrast("sig-run-isolate-f1", viewport.name, findings);
  });
}

// TEAM-AUTOPLAN-3 R6 (brief; `uxa` gate): the two-state result of the «Ich kann nicht arbeiten» dialog on /field after
// an absence (proposal made; switch off: «Kein Vorschlag … bleiben im Team offen») and the week strip's state line
// «Vorschlag nach Abwesenheit». Real flow on this job's own stack (fixtures tests/e2e/support/team-autoplan3.ts, own
// team per viewport and state), cleaned up in `finally`. Same render-error and contrast rules as every other capture.
for (const viewport of VIEWPORTS) {
  test(`TEAM-AUTOPLAN-3: absence result in the /field dialog and the strip after an absence at ${viewport.name}`, async ({ page }) => {
    test.setTimeout(180_000);
    const errors: string[] = [];
    page.on("pageerror", (err) => errors.push(err.message));
    await page.setViewportSize({ width: viewport.width, height: viewport.height });
    await signIn(page, "pflegebs.test@navora.test");
    const day = zurichDay(Date.now(), 4);
    const findings: ContrastFinding[] = [];
    const states = [
      { key: viewport.width === 390 ? 3904 : 3905, on: true, state: "ok", file: "vorschlag" },
      { key: viewport.width === 390 ? 3906 : 3907, on: false, state: "team_off", file: "aus" },
    ] as const;
    try {
      for (const s of states) {
        absenceFixture(s.key, day, s.on);
        await page.goto(`/field?datum=${day}`);
        const absence = page.getByTestId("absence");
        await absence.getByTestId("absence-open").click();
        const form = absence.getByRole("form", { name: "Abwesenheit erfassen" });
        await form.locator("select[name=who]").selectOption(`${teamOf(s.key)}|${COLLEAGUE}`);
        await form.getByLabel("Von", { exact: true }).fill(day);
        await form.getByLabel("Bis", { exact: true }).fill(day);
        await form.getByLabel("ab Uhrzeit (optional)").fill(VISIT_FROM);
        await form.getByLabel("bis Uhrzeit (optional)").fill(VISIT_TO);
        await form.getByTestId("absence-save").click();
        await expect(absence.getByTestId("absence-proposal")).toHaveAttribute("data-state", s.state, { timeout: 30_000 });
        await page.screenshot({ path: fileName("nurse", `/field_abwesenheit_${s.file}`, viewport.name), fullPage: true });
        findings.push(...(await contrastFindings(page, `/field (absence result ${s.state})`)));
        await page.keyboard.press("Escape");
        // A second absence later today must not overlap this one: the next state uses its own team but the same person.
        cleanupAbsence(s.key);
      }
      findings.push(...(await capture(page, `/team/tagesplan?team=${teamOf(states[0].key)}`,
        fileName("nurse", "/team_tagesplan_nach_abwesenheit", viewport.name), errors)));
      await expect(page.getByTestId("week-strip-state")).toHaveText(/^Vorschlag nach Abwesenheit, \d{2}:\d{2}$/);
      expect(errors, "uncaught page errors").toEqual([]);
    } finally {
      for (const s of states) cleanupAbsence(s.key);
    }
    reportContrast("team-autoplan3", viewport.name, findings);
  });
}

// F1-CORR (PO 2026-12-09 15:39, `uxa` gate): the row guard line on the /field time line after an ok time correction
// whose carried render is late (locked read, fixture tests/e2e/support/f1-corr.ts). Captured in its waiting phase
// («Korrektur gespeichert. Die Anzeige wird aktualisiert …»). The stale phase uses the same CommittedLine as the F1 card
// guard; on this fixture the render arrives when the locked read hits the role's statement timeout, before the stale
// bound, so it is not captured here (named limit). Same render-error and contrast rules as every other capture.
for (const viewport of VIEWPORTS) {
  test(`F1-CORR: row guard after an ok time correction on /field at ${viewport.name}`, async ({ page }) => {
    test.setTimeout(120_000);
    const errors: string[] = [];
    page.on("pageerror", (err) => errors.push(err.message));
    await page.setViewportSize({ width: viewport.width, height: viewport.height });
    const visit = F1_CORR_VISITS[viewport.name];
    const { newTime } = seedF1CorrVisit(visit);
    await signIn(page, F1_CORR_NURSE);
    await page.goto("/field");
    const card = page.getByRole("article", { name: new RegExp(`${visit.start} – ${visit.end}`) });
    await card.getByText("Zeiten ansehen und korrigieren").click();
    const row = card.getByRole("list", { name: "Zeitverlauf" }).getByRole("listitem").filter({ hasText: "Gestartet" });
    await row.getByRole("button", { name: "Korrigieren" }).click();
    await row.getByLabel("Richtige Uhrzeit").fill(newTime);
    await row.getByLabel("Begründung").fill("Synthetische Korrektur F1-CORR Bild");
    const lock = await holdQualityTypesLock(20);
    const findings: ContrastFinding[] = [];
    try {
      await row.getByRole("button", { name: "Korrektur speichern" }).click();
      const line = row.getByTestId("correction-committed");
      await expect(line).toHaveAttribute("data-phase", "waiting", { timeout: 10_000 });
      await card.scrollIntoViewIfNeeded();
      await page.screenshot({ path: fileName("teamc-nurse", "/field_korrektur_gespeichert", viewport.name), fullPage: true });
      findings.push(...(await contrastFindings(page, "/field (F1-CORR row guard waiting)")));
    } finally {
      releaseQualityTypesLock();
      lock.kill();
    }
    await expect(row).toContainText("korrigiert", { timeout: 20_000 });
    expect(errors, "uncaught page errors").toEqual([]);
    reportContrast("f1-corr", viewport.name, findings);
  });
}

// F1-GUARD (PO 2026-12-09 19:39, gates `uxa` and `cra`): the committed-write line after an ok write whose carried render
// is late (locked read, fixture tests/e2e/support/f1-guard.ts), at the two sites of the red e2e: «Gegenzeichnen» on the
// /field report and «Pausieren» on the /team case card. Captured in the waiting phase («Gespeichert. Die Anzeige wird
// aktualisiert …»); the stale phase is the same component with the reload button (named limit: the locked read ends
// before the stale bound). Same render-error and contrast rules as every other capture.
for (const viewport of VIEWPORTS) {
  test(`F1-GUARD: committed-write line on /field and /team at ${viewport.name}`, async ({ page }) => {
    test.setTimeout(120_000);
    const errors: string[] = [];
    page.on("pageerror", (err) => errors.push(err.message));
    await page.setViewportSize({ width: viewport.width, height: viewport.height });
    const f = F1_GUARD_FIXTURES[viewport.name];
    seedF1Guard(f);
    await signIn(page, F1_GUARD_NURSE);
    const findings: ContrastFinding[] = [];

    await page.goto("/field");
    const report = page.getByRole("article", { name: new RegExp(`${f.visit.start} – ${f.visit.end}`) }).getByTestId("visit-report");
    await expect(report.getByTestId("report-status")).toHaveText("Unterschrieben – Gegenzeichnung offen");
    const fieldLock = await holdF1GuardLock("public.quality_event_types", 20);
    try {
      await report.getByRole("button", { name: "Gegenzeichnen" }).click();
      await expect(report.getByTestId("write-committed")).toHaveAttribute("data-phase", "waiting", { timeout: 10_000 });
      await report.scrollIntoViewIfNeeded();
      await page.screenshot({ path: fileName("teamc-nurse", "/field_gegengezeichnet_gespeichert", viewport.name), fullPage: true });
      findings.push(...(await contrastFindings(page, "/field (F1-GUARD countersign waiting)")));
    } finally {
      releaseF1GuardLock();
      fieldLock.kill();
    }
    await expect(report.getByTestId("report-status")).toHaveText("Bericht abgeschlossen", { timeout: 20_000 });

    await page.goto("/team");
    const lifecycle = page.getByRole("article", { name: new RegExp(`Fall ${f.caseName}`) }).getByTestId("case-lifecycle");
    await lifecycle.getByRole("button", { name: "Pausieren" }).click();
    const form = lifecycle.getByRole("form", { name: "Fall pausieren" });
    await form.locator("select[name=code]").selectOption("hospital_stay");
    const teamLock = await holdF1GuardLock("public.assessment_instruments", 5);
    try {
      await form.getByRole("button", { name: "Pausieren" }).click();
      await expect(lifecycle.getByTestId("write-committed")).toHaveAttribute("data-phase", "waiting", { timeout: 4_000 });
      await lifecycle.scrollIntoViewIfNeeded();
      await page.screenshot({ path: fileName("teamc-nurse", "/team_pausiert_gespeichert", viewport.name), fullPage: true });
      findings.push(...(await contrastFindings(page, "/team (F1-GUARD pause waiting)")));
    } finally {
      releaseF1GuardLock();
      teamLock.kill();
    }
    await expect(lifecycle.getByTestId("case-paused")).toBeVisible({ timeout: 20_000 });
    expect(errors, "uncaught page errors").toEqual([]);
    reportContrast("f1-guard", viewport.name, findings);
  });
}

// FIELD-NO-NET (brief docs/agents/briefs/FIELD-NO-NET.md; gates `uxa` and `cra`): /field while Yunelora cannot be
// reached, with unsent text: the card and the line above the cards, then the line above the tab bar after her tap. Not full page: the line stays
// in view while she scrolls, so the picture shows the screen she sees. Same render-error and contrast rules.
for (const viewport of VIEWPORTS) {
  test(`FIELD-NO-NET: Yunelora cannot be reached on /field at ${viewport.name}`, async ({ page, context }) => {
    test.setTimeout(120_000);
    const errors: string[] = [];
    page.on("pageerror", (err) => errors.push(err.message));
    await page.setViewportSize({ width: viewport.width, height: viewport.height });
    const visit = F1_CORR_VISITS[viewport.name];
    seedF1CorrVisit(visit);
    await signIn(page, F1_CORR_NURSE);
    await page.goto("/field");
    await expect(page.getByTestId("hydration-gate")).toHaveAttribute("data-hydrated", "true");
    const card = page.getByRole("article", { name: new RegExp(`${visit.start} – ${visit.end}`) });
    await card.getByLabel("Neue Beobachtung").fill("Synthetisch: Haut reizlos (Bild FIELD-NO-NET).");
    const findings: ContrastFinding[] = [];
    await context.setOffline(true);
    await card.getByRole("button", { name: "Beobachtung speichern" }).click();
    const alert = card.getByTestId("step-interrupted");
    await expect(alert).toHaveAttribute("data-phase", "old", { timeout: 10_000 });
    await alert.scrollIntoViewIfNeeded();
    await page.screenshot({ path: fileName("teamc-nurse", "/field_nicht_erreichbar", viewport.name) });
    findings.push(...(await contrastFindings(page, "/field (FIELD-NO-NET card)")));
    await page.getByTestId("page-old").scrollIntoViewIfNeeded();
    await page.getByTestId("page-old").getByRole("button", { name: "Erneut laden" }).click();
    await expect(page.getByTestId("reach-notice")).toHaveAttribute("data-phase", "unreachable", { timeout: 10_000 });
    await page.screenshot({ path: fileName("teamc-nurse", "/field_nicht_erreichbar_neu_laden", viewport.name) });
    findings.push(...(await contrastFindings(page, "/field (FIELD-NO-NET line)")));
    await context.setOffline(false);
    expect(errors, "uncaught page errors").toEqual([]);
    reportContrast("field-no-net", viewport.name, findings);
  });
}
