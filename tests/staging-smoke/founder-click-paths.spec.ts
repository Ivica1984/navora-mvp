import { expect, test, type Locator, type Page, type Request, type Response } from "@playwright/test";
import { LostWriteTapError, isNotArgumentlessAction, tapWrite } from "../e2e/support/write-tap";
import { ASSESSMENT_MINUTES, CARE_MINUTES, CORRECTION_BACK, durchgangSlots, minutesBack, zurichDay, zurichMinuteOfDay, zurichWall } from "../e2e/support/durchgang-time";
import { OVERLAP_READ_PATH } from "@/features/visits/overlap-read";
import { MOVE_LEAVES_PATH } from "@/features/visits/move-leaves-read";
import { SIGNALS_READ_PATH, SIGNAL_RUN_STATE_PATH } from "@/features/signals/signal-reads";
import { TEAM_OFFERS_HEADING } from "@/features/field/todo";
import { formatDayLabel } from "@/features/field/rules";
import { DAY_PLAN_BY_DISTANCE } from "@/features/planning/day-plan-labels";
import { REFERENCE_NOT_VALIDATED } from "@/features/billing/rules";
import { TAKE_HEADING } from "@/features/field/heading";
import { INVOICE_LABEL, SEND_BUTTON } from "@/features/invoices/rules";
import { WARNING_RETURN_TEXT, addDays, dayLabel, isoWeek, isoWeekYear, messageText, monthStart, periodTitle, weekStart } from "@/features/home-plan/rules";
import { TAKE_ENDED_STATUS } from "@/features/field/take-end";
import { chooseStation, openPersonEdit, openShift as openShiftUntimed, openStationPeriod, openStationWeek, selectPerson, shiftCell, stationChoices, weekCell } from "../e2e/support/heim-views";
import { bodySettleBudget, settleBody, type HandChange, path18HandChange, path13UsableProposal, mondaysOverlapping, monthCellCodes, orderDaysQuery, parseOrderDays, orderListShown, orderListAtCap, orderRowBeyondCapError, orderStateQuery, parseOrderState, PATH18_MAX_MONTHS, path18FirstDayOffset, PATH5_MAX_WEEKS, smokeAccounts, smokeDayOffsets, smokePath3SlotSearch, smokeNearSlotSearch, path1Band, path1BandRead, path1DayRows, path1OrderBusy, orderRowsCoverUntil, path1Mode, untaggedOfferCardError, path2Night, path2NightRead, path2Mode, type OrderRowFacts, gapOrderAnchor, gapOrderTarget, type GapCell, PATH5_ANCHOR_RESIDUE, PATH9_ANCHOR_RESIDUE, NEAR_WINDOW_DAYS, PATH1_DAY_OFFSET, PATH2_NIGHT_OFFSET, nurseBusyFromFieldCards, overlapsBusyMinutes, stagingTarget, zurichDayWindow, stationSmokeAccounts, billableVisitCount, path23Names, path23Leftovers, PATH23_LEFTOVER_BUDGET_MS, PATH23_LIMIT_MS, path23Timeout, type TeamCaseCard, PATH23_WINDOW_REFUSAL, teamFlowAccounts, path23DelegatedSlot, DELEGATED_MINUTES, DELEGATED_BACK, path24Names, PATH24_WINDOW_REFUSAL, PATH24_SLOT, PATH24_MINUTES, path24Days, isPath24AbsenceText, path25Names, PATH25_WINDOW_REFUSAL, PATH25_SLOT, PATH25_MINUTES, WEEK_STATE_LINE, path26Names, PATH26_WINDOW_REFUSAL, PATH26_SLOT, PATH26_MINUTES, path26Days, isPath26AbsenceText, AFTER_ABSENCE_PROPOSED, type FlowPath, type OwnCases, flowLeftovers, flowDays, flowFreeDay, slotOpenVisits, residueNotCleaned, residueCounts, dayPlanReasonLine, ownCaseCleanUp, FLOW_LEFTOVER_BUDGET_MS, ACTION_BUDGET_MS, ACTION_START_GRACE_MS, GUARD_LOOK_MS, awaitGuardedStored, awaitOfferTaken, correctionShown, offerTakeState, GUARD_LINE_TEST_IDS, GUARD_POLL_MS, type GuardPhase, path23BusyFromFieldCards, teamFlowBusyFromFieldCards, isFieldTakeCardName, liveTakeOnDay, path2NightCards, path23CareBusyFromFieldCards, path23Slots, path23ResidueReading, path23SlotRefusal, assessmentSlot, type FieldCardFacts, type BusyMinutes, type Role, awaitNavigationSettled, hasRouteErrorBoundary, awaitLateCount, lateCountLine, path27SignOutScopeLine, tokenHeaderLine, SMOKE_CREATE_WINDOW_DAYS, assertCreateWithinWindow, path6Day, PATH6_FIRST_OFFSET, orderResidueLine, type KeptReason, r1Client, usesR1Client, r1AccountLine, ag1Clients, AG1_NOT_RUN, ag2SendNotRun, path29WishedOffset, path29Pass, PATH29_LIMIT_MS, path29Names, path29IntakeStartLine, path29OwnCardError, path29ResidueLine, path29RowDay, path29WithdrawLine, AG2_SELF_TITLE, AG2_SELF_OFFER_TITLE, AG2_SELF_SOURCE, AG2_SEND_POSTCODE } from "./target";
import { appendLedger, gate, pathLabel } from "./go-on";
import { ensureDayProposalRestarted } from "./agent-restart";
import { randomUUID } from "node:crypto";

// ADR-205 — staging smoke (founder decision 2026-11-18 ca. 23:00, «Variante b»). The founder's two click paths of
// `docs/product/FOUNDER_STAGING_UEBERSICHT.md`, in the real staging app, with the three demo accounts (FE-086b):
//   1. client orders a day shift → another team never sees it → the demo nurse of Testteam Basel sees the offer and
//      takes it naming herself → the client reads «Gedeckt» (the CI original is tests/e2e/bk-c2-take-status.spec.ts);
//   2. client orders a 22:00–07:00 night → the nurse takes it → her /field day shows one «Übernommene Schicht» card
//      22:00 – 07:00 (CI original tests/e2e/bk-e1b-take-card.spec.ts at 390 px).
// Only what a person sees is asserted, never a person's name or a count of orders (staging data grow with every run;
// the second Basel nurse of the CI seed does not exist on staging). FIELD-57014c-C3 (PO option A): paths 1 and 2 write
// at most one synthetic order and take per Zurich day (path 1: a free 10-minute slot on day +1; path 2: the night of
// day +1); every other run re-reads them. They are synthetic by construction (demo accounts, Testheim Rhein).
// Path 3 (BK-f) below. Not here: the colleague and absence paths, BK-e1c after midnight (needs a started visit at night).

const accounts = smokeAccounts(process.env);
// READ-COST-3 R1 (Q9 (b)): the fresh client for the order and plan paths, only when its secret is set.
const r1 = r1Client(process.env);
// AG-1 S6: the three client accounts per kind for path 28, only when their secret is set.
const ag1 = ag1Clients(process.env);
console.log(r1AccountLine(r1 !== null));
const offsets = smokeDayOffsets(Number(process.env.GITHUB_RUN_NUMBER ?? 0));
const deDate = (iso: string) => iso.split("-").reverse().join(".");
// R6: every server answer of this run with its duration; the slowest are summarised after each path.
const actionLog: { label: string; ms: number; status: number }[] = [];
/**
 * SMK-HOST-LAG (log only, `po` 2026-12-15 07:42): one line per opened shift with its duration, also when it fails (R6
 * window 11 left no time of the slow open in the log). Same helper, same result, same error; the time changes nothing.
 */
async function openShift(page: Page, date: string, station: string, shift: string): Promise<Locator> {
  const t0 = Date.now();
  let opened = false;
  try {
    const cell = await openShiftUntimed(page, date, station, shift);
    opened = true;
    return cell;
  } finally {
    console.log(`[smoke-action] ${test.info().title.slice(0, 7)} openShift ${date} ${station} ${shift}: ${opened ? "offen" : "nicht offen"} nach ${Date.now() - t0} ms`);
  }
}
test.afterEach(async ({}, info) => {
  const mine = actionLog.splice(0);
  if (mine.length === 0) return;
  const slow = [...mine].sort((a, b) => b.ms - a.ms).slice(0, 3).map((a) => `${a.label} ${a.ms} ms (HTTP ${a.status})`);
  console.log(`[smoke-action] ${info.title.slice(0, 7)}: ${mine.length} Server-Antworten, langsamste: ${slow.join("; ")}`);
});

/**
 * SMK-NAV-ROUTE-ERROR (PO 2026-12-14 16:39, #2563 comment 7704581838, point 3): every navigation of the smoke goes
 * through one of the three helpers below. After it the page is read until it is hydrated (`hydration-gate`
 * `data-hydrated="true"`) or shows `route-error` (the boundary of /field and /team), at most NAV_SETTLE_MS. A
 * `route-error` fails the step at once, named «Seite nach Navigation nicht geladen (route-error): <path> <address>»;
 * its «Erneut laden» is never pressed. Neither state within the bound changes nothing: one `[smoke-nav]` line, and the
 * step's own assertions decide as before. The rule is in `awaitNavigationSettled` (target.ts, unit tests
 * tests/unit/smk-nav-route-error.test.ts, which also checks that no raw navigation is left in this file).
 */
async function navSettled(page: Page, what: string) {
  const step = `${test.info().title.slice(0, 7)} ${what}`;
  const routeError = page.getByTestId("route-error");
  const hydrated = page.locator('[data-testid="hydration-gate"][data-hydrated="true"]');
  const boundary = hasRouteErrorBoundary(new URL(page.url()).pathname);
  const outcome = await awaitNavigationSettled(step, {
    now: () => Date.now(),
    sleep: (ms) => page.waitForTimeout(ms),
    state: async () => ((await routeError.isVisible()) ? "route-error" : !boundary || (await hydrated.count()) > 0 ? "hydrated" : "loading"),
  });
  if (outcome.state === "pending") console.log(`[smoke-nav] ${step}: nach ${outcome.ms} ms weder hydriert noch route-error; die Prüfungen des Schritts entscheiden`);
  // FIELD-DEGRADE-1a: a list that could not be loaded no longer takes the page away, so the step goes on. It is named here;
  // its `57014` stays in the log of the app and still counts against R6. Log only.
  const missing = await page.getByTestId("since-last-missing").count();
  if (missing > 0) console.log(`[smoke-not-loaded] ${step}: «Seit deinem letzten Einsatz» nicht geladen (${missing} Karten)`);
  // FIELD-DEGRADE-1b: the box on /field names every other list. Fixed words only, no name and no id.
  const box = page.getByTestId("field-not-loaded").getByRole("status");
  if ((await box.count()) > 0) console.log(`[smoke-not-loaded] ${step}: ${(await box.innerText()).replace(/\s+/g, " ")}`);
}

async function gotoChecked(page: Page, url: string) {
  await page.goto(url);
  await navSettled(page, url);
}

async function reloadChecked(page: Page) {
  await page.reload();
  await navSettled(page, `reload ${new URL(page.url()).pathname}`);
}

/**
 * FIELD-DRAFT-MISSING (`po` 2026-12-16 15:59, log only, changes no verdict): a visit card that names an unanswered step or
 * a missing report draft gets one log line, so the next case is seen directly. No name, no time, no id in the line.
 */
async function logDraftState(card: Locator, site: string) {
  const unconfirmed = await card.getByTestId("step-interrupted").count().catch(() => 0);
  const noDraft = await card.getByTestId("report-status").filter({ hasText: "Bericht nicht automatisch erstellt" }).count().catch(() => 0);
  if (unconfirmed === 0 && noDraft === 0) return;
  console.log(`[smoke-draft] ${site}: Schritt ohne Antwort ${unconfirmed > 0 ? "ja" : "nein"}, Berichtsentwurf fehlt ${noDraft > 0 ? "ja" : "nein"}`);
}

async function waitForURLChecked(page: Page, url: Parameters<Page["waitForURL"]>[0]) {
  await page.waitForURL(url);
  const at = new URL(page.url());
  await navSettled(page, `${at.pathname}${at.search}`);
}

async function signIn(page: Page, role: Role) {
  const who = role === "kunde" && r1 && usesR1Client(test.info().title, true) ? r1 : accounts[role];
  await page.context().clearCookies();
  await gotoChecked(page, "/login");
  await page.getByLabel("E-Mail").fill(who.email);
  await page.getByLabel("Passwort").fill(who.password);
  await page.getByRole("button", { name: "Anmelden" }).click();
  await waitForURLChecked(page, (url) => !url.pathname.startsWith("/login"));
}

/**
 * Clicks a button that submits a server action and waits for that action's own response (LEARNINGS 2026-11-25, #1729:
 * never wait only for the same message text the previous step already showed). Needed where one page submits the same
 * kind of action several times in a row: on `/heim` the message sits in the URL, so «Aus dem Dienst entfernt.» of the
 * previous removal satisfies the next wait at once, the next click lands on a page the previous redirect is replacing,
 * and the click is lost (path 7 on 89fe091e, job 139582842069: 20 of 28 removals reached `navora-staging`).
 * HEIM-DP-R R6 (founder 2026-12-01 ca. 21:40, «messen und bis 60 s warten»): the wait ends when the server's answer
 * is complete (body included), at most ACTION_BUDGET_MS, and every answer is written to the job log with its duration,
 * so a red path names «Server antwortete nach X s» or «keine Antwort» instead of only a missing text.
 */
async function submitAndWait(page: Page, button: Locator, label = "action") {
  const started = Date.now();
  const answered = page.waitForResponse((r) => isActionPost(r.request()), { timeout: ACTION_BUDGET_MS });
  await button.click();
  await finishAction(answered, started, label);
}

/**
 * R6: a click that may or may not submit a server action (a submit button, a link, a <details> summary). If a POST to
 * the app starts within ACTION_START_GRACE_MS, its complete answer is awaited (at most ACTION_BUDGET_MS) and logged;
 * otherwise the click was not an action and the step goes on at once. No assertion is changed or skipped.
 */
async function clickAndSettle(page: Page, target: Locator, label = "click") {
  const started = Date.now();
  const request = page.waitForRequest((r) => isActionPost(r), { timeout: ACTION_START_GRACE_MS }).catch(() => null);
  await target.click();
  const req = await request;
  if (!req) return;
  const answered = page.waitForResponse((r) => r.request() === req, { timeout: Math.max(1_000, ACTION_BUDGET_MS - (Date.now() - started)) });
  await finishAction(answered, started, label);
}

/**
 * TEAM-1-F3 F3-3 (PO decision #2269 7479443051): an `onClick` write button on /team or /field. The click must send its
 * POST within ACTION_START_GRACE_MS after the click has returned (the button is disabled until hydration, and
 * Playwright's click waits for it); otherwise the step fails at once with «Tipp verloren», never as a timeout of a later
 * text or row assertion (path 23 step 1 on 3a962413). Then the answer is awaited and logged as in clickAndSettle.
 */
async function tapWriteAndSettle(page: Page, target: Locator, label: string) {
  const started = Date.now();
  let req: Request;
  try {
    // F3-R1: the reads every 30 s are never taken for the write (QUESTION_PATHS; before QUEUE-READ: no arguments).
    req = await tapWrite<Request>(page, target, label, { withinMs: ACTION_START_GRACE_MS, isWrite: (r) => isActionPost(r) && isNotArgumentlessAction(r) });
  } catch (e) {
    if (!(e instanceof LostWriteTapError)) throw e;
    actionLog.push({ label, ms: Date.now() - started, status: 0 });
    throw new Error(`staging-smoke: ${label}: Tipp verloren, keine Anfrage innerhalb ${ACTION_START_GRACE_MS} ms nach dem Klick (TEAM-1-F3)`);
  }
  const budget = Math.max(1_000, ACTION_BUDGET_MS - (Date.now() - started));
  const answered = new Promise<Response>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error("budget")), budget);
    req.response().then(
      (res) => { clearTimeout(timer); if (res) resolve(res); else reject(new Error("no response")); },
      (err) => { clearTimeout(timer); reject(err); },
    );
  });
  await finishAction(answered, started, label);
}

/**
 * STG-SMK-GUARD (PO amendment 2026-12-10 04:39, brief FIELD-57014.md): after a write at a guarded site, wait at most
 * GUARD_WAIT_MS for the step's stored state (counted only while no guard line shows) or for the stale line; on the stale
 * line press its «Seite neu laden» exactly once and log it. The rule and its named failures are in `awaitGuardedStored`
 * (target.ts, unit tests tests/unit/stg-smk-guard.test.ts, tests/unit/smk-p23.test.ts).
 * SMK-P23 (a): every guard line of the app counts (GUARD_LINE_TEST_IDS: F1-GUARD `write-committed`, the /field card
 * guard `step-committed`, the time-line row guard `correction-committed`), not only F1-GUARD's.
 * SMK-P23 (b): `refusal` (optional) reads the step's visible `command-error`; a refusal fails the step at once, named.
 * The step's own assertions follow unchanged. `stored` and `refusal` read the state only (no wait, no write).
 */
/**
 * SMK-P24 (PO 2026-12-14 13:39, #2563): the take step after «Fall übernehmen» answered. Passes when the offer is gone or
 * shows «Fall übernommen. Gespeichert.» without the take button; fails on `offer-stale` and after the step budget. The
 * spec's own case-card assertion follows unchanged; `logTake` then writes one line with the state seen and when the
 * case card showed (both counted from the answered tap), so the render-after-take delay stays measured.
 */
type TakeRecord = { site: string; answeredAt: number; state: "gone" | "done"; ms: number };
async function offerTaken(page: Page, offer: Locator, site: string): Promise<TakeRecord> {
  const answeredAt = Date.now();
  const outcome = await awaitOfferTaken(site, {
    now: () => Date.now(),
    sleep: (ms) => page.waitForTimeout(ms),
    state: async () => {
      const count = await offer.count();
      if (count === 0) return offerTakeState({ count, stale: false, doneLine: null, takeButtons: 0 });
      // A card that re-renders between the reads is read again at the next poll (counted as still open).
      const read = await Promise.all([
        offer.getByTestId("offer-stale").count(),
        offer.getByTestId("offer-done-line").allTextContents(),
        offer.getByRole("button", { name: "Fall übernehmen" }).count(),
      ]).catch(() => null);
      if (!read) return "open";
      const [stale, doneLines, takeButtons] = read;
      return offerTakeState({ count, stale: stale > 0, doneLine: doneLines[0] ?? null, takeButtons });
    },
  });
  return { site, answeredAt, state: outcome.state, ms: outcome.ms };
}

/** SMK-P24 (c): one line per take, after the unchanged case-card assertion passed. */
async function logTake(take: TakeRecord, offer: Locator) {
  const offerGone = (await offer.count()) === 0;
  console.log(`[smoke-take] ${take.site}: ${take.state === "gone" ? "Angebot weg" : "«übernommen» ohne Knopf"} nach ${take.ms} ms; Fallkarte nach ${Date.now() - take.answeredAt} ms; Angebot dann ${offerGone ? "weg" : "noch als übernommen sichtbar"}`);
}

async function guardedStored(page: Page, site: string, stored: () => Promise<boolean>, refusal?: Locator) {
  const lines = page.locator(GUARD_LINE_TEST_IDS.map((id) => `[data-testid="${id}"]`).join(", "));
  const rank: Record<GuardPhase, number> = { none: 0, waiting: 1, reloaded: 2, stale: 3 };
  const outcome = await awaitGuardedStored(site, {
    now: () => Date.now(),
    sleep: (ms) => page.waitForTimeout(ms),
    phase: async () => {
      const phases = (await lines.evaluateAll((els) => els.map((e) => e.getAttribute("data-phase") ?? "waiting"))) as GuardPhase[];
      return phases.reduce<GuardPhase>((top, p) => (rank[p] > rank[top] ? p : top), "none");
    },
    stored: async () => stored().catch(() => false),
    reload: async () => {
      const staleLine = page.locator(GUARD_LINE_TEST_IDS.map((id) => `[data-testid="${id}"][data-phase="stale"]`).join(", ")).first();
      const id = await staleLine.getAttribute("data-testid");
      const button = staleLine.getByTestId(`${id}-reload`);
      const loaded = page.waitForEvent("load"); // a full page load (window.location.reload), not a server action
      await button.click();
      await loaded;
      await navSettled(page, `${site}: guard reload ${new URL(page.url()).pathname}`); // SMK-NAV-ROUTE-ERROR
    },
    refusal: refusal
      ? async () => ((await refusal.count()) > 0 ? (await refusal.first().textContent().catch(() => null)) : null)
      : undefined,
    routeError: async () => page.getByTestId("route-error").isVisible(),
  });
  if (outcome.kind === "reloaded") {
    console.log(`[smoke-action] ${test.info().title.slice(0, 7)} ${site}: guard reload («Seite neu laden») nach ${outcome.ms} ms`);
  } else if (outcome.lineSeen) {
    console.log(`[smoke-action] ${test.info().title.slice(0, 7)} ${site}: guard line shown, stored state after ${outcome.ms} ms without a press (poll ${GUARD_POLL_MS} ms)`);
  }
  return outcome;
}

/**
 * SMK-P23-REOPEN: the time line on a /field card is a <details> that renders closed on a fresh load (`Timeline`,
 * `open` default false), so after a guard reload its rows are not in the accessibility tree. Open it only when it is
 * not visible (a click on an open <details> would close it); no write. Then the line must really be visible.
 */
async function openTimeline(card: Locator, timeline: Locator) {
  if (!(await timeline.isVisible())) await card.getByText("Zeiten ansehen und korrigieren").click();
  await expect(timeline, "time line open").toBeVisible();
}

/** SMK-P3-REOPEN: whether the row shows the stored correction; a time line that closed meanwhile is opened again, no write. */
function correctionStored(card: Locator, timeline: Locator, row: Locator) {
  const summary = card.getByText("Zeiten ansehen und korrigieren");
  return () => correctionShown({
    lineVisible: () => timeline.isVisible(),
    canOpen: () => summary.isVisible(),
    open: () => summary.click({ timeout: GUARD_LOOK_MS }),
    saved: async () => (await row.getByLabel("Richtige Uhrzeit").count()) === 0
      && (await row.innerText({ timeout: GUARD_LOOK_MS })).includes("korrigiert"),
  });
}

/**
 * SMK-P23-REOPEN: the saved-check of one time correction after its row guard (`correction-committed`).
 * (1) If the guard pressed «Seite neu laden», the time line is opened again before any assertion on the row
 *     (staging-smoke 48912131222, path 23 «Losgefahren»: row not found after the reload).
 * (2) Non-vacuous: the row must be visible before «Richtige Uhrzeit» is counted 0 (on a hidden row the count is 0
 *     whether the correction was stored or not); then the row must say «korrigiert». No assertion is weakened.
 */
async function correctionSaved(card: Locator, timeline: Locator, row: Locator, outcome: { kind: string }, site: string) {
  if (outcome.kind === "reloaded") await openTimeline(card, timeline);
  await expect(row, `${site}: row visible`).toBeVisible();
  await expect(row.getByLabel("Richtige Uhrzeit"), `${site}: correction saved`).toHaveCount(0);
  await expect(row, `${site}: row marked corrected`).toContainText("korrigiert");
}

const escapeRegExp =(t: string) => t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** OVERLAP-READ, QUEUE-READ: what a page asks by itself. A POST too, but never the write of a tap. */
const QUESTION_PATHS: readonly string[] = [OVERLAP_READ_PATH, MOVE_LEAVES_PATH, SIGNALS_READ_PATH, SIGNAL_RUN_STATE_PATH];

/** A POST to the app that can be the write of a tap: a server action (header `next-action`) or the native form POST before hydration. */
function isActionPost(r: { method(): string; url(): string }): boolean {
  const url = new URL(r.url());
  return r.method() === "POST" && url.origin === new URL(stagingTarget(process.env)).origin && !QUESTION_PATHS.includes(url.pathname);
}

async function finishAction(answered: Promise<Response>, started: number, label: string) {
  let res: Response;
  try {
    res = await answered;
  } catch {
    const ms = Date.now() - started;
    actionLog.push({ label, ms, status: 0 });
    throw new Error(`staging-smoke: ${label}: keine Antwort des Servers nach ${ms} ms (Budget ${ACTION_BUDGET_MS} ms)`);
  }
  // R6 fix: the body's end is awaited only within bodySettleBudget (see settleBody); the step's own assertions decide.
  const headerMs = Date.now() - started;
  const body = await settleBody(res.finished(), bodySettleBudget(headerMs));
  const ms = Date.now() - started;
  actionLog.push({ label, ms, status: res.status() });
  console.log(`[smoke-action] ${test.info().title.slice(0, 7)} ${label}: HTTP ${res.status()} nach ${ms} ms`
    + (body === "open" ? ` (Kopf nach ${headerMs} ms, Inhalt nach ${ms - headerMs} ms nicht abgeschlossen; weiter mit der Prüfung)` : ""));
  if (res.status() >= 500) throw new Error(`staging-smoke: ${label}: Server antwortete HTTP ${res.status()} nach ${ms} ms`);
}

/**
 * #1642, ORDER-CAP OC6 path (C1): the days the client already has an order on, read in the real app with her session
 * before choosing a day, for one bounded window only (GET /api/order/days, `client_order_days()`; days only). The
 * whole /order list is no longer read to find days: at 1000 rows it stayed at the API row cap (STAB1-F4). The answer
 * is checked (`parseOrderDays`, which keeps the row-cap guard); any other answer fails the path, never «no days».
 */
async function clientOrderDaysBetween(page: Page, fromMs: number, toMs: number): Promise<Set<string>> {
  const res = await page.request.get(`/api/order/days?${orderDaysQuery(fromMs, toMs)}`, { failOnStatusCode: false });
  if (res.status() !== 200) {
    throw new Error(`staging-smoke: /api/order/days answered HTTP ${res.status()}; no day is chosen`);
  }
  return parseOrderDays(await res.json());
}

/**
 * SMK-NEAR-OWN: the client's /order rows (already open) with id, text and `order-cover-state` headline, and whether the
 * list is at the API row cap (R-SMK-CAP; `orderRowsCoverUntil` then says up to when it is whole). The heading must
 * name its count.
 */
async function readOrderRows(page: Page, site: string): Promise<{ facts: OrderRowFacts[]; atCap: boolean }> {
  const heading = page.getByRole("heading", { level: 2, name: /^Ihre Aufträge/ });
  await expect(heading, `${site}: /order list heading`).toHaveText(/^Ihre Aufträge \(\d+\)$/);
  const atCap = orderListAtCap(orderListShown((await heading.textContent()) ?? ""));
  const facts = await page.getByTestId("client-orders").locator(":scope > li").evaluateAll((lis) =>
    lis.map((li) => ({
      id: li.getAttribute("data-order-id"),
      text: li.textContent ?? "",
      state: li.querySelector('[data-testid="order-cover-state"]')?.textContent ?? null,
    })));
  return { facts, atCap };
}

/** The client's used days of the Zurich days [fromDay, toDay) (an `OrderDayReader` for `freeDayOffsetPaged`). */
function clientOrderDays(page: Page) {
  return (fromDay: string, toDay: string) => {
    const { fromMs, toMs } = zurichDayWindow(fromDay, toDay);
    return clientOrderDaysBetween(page, fromMs, toMs);
  };
}

/**
 * R-SMK-CAP (PO decisions 2026-12-10 18:39 on #2449 and 19:39 on #2453, R-SMK-CAP-A): asserts the cover state of a fresh
 * order on the /order page the browser shows now. The shown count is read from the heading first.
 * - Below the API row cap: the order's row is asserted on the page exactly as before (no assertion removed).
 * - At the cap: the OC4 line `client-orders-incomplete` must be visible (the cut stays proven, never silent); the fresh
 *   order ranks behind the cut, so its two cover lines are read through GET /api/order/state (the client's own session,
 *   `client_orders()` filtered by id, the same strings as the /order row) and asserted with the same patterns. Any
 *   answer other than 200 with exactly `{ headline, detail }` fails the path; without an order id it fails named.
 */
async function expectClientOrderCover(page: Page, site: string, orderId: string | null, row: (list: Locator) => Locator,
  headline: RegExp, detail?: RegExp) {
  const heading = page.getByRole("heading", { level: 2, name: /^Ihre Aufträge/ });
  await expect(heading, `${site}: /order list heading`).toHaveText(/^Ihre Aufträge \(\d+\)$/);
  const shown = orderListShown((await heading.textContent()) ?? "");
  if (orderListAtCap(shown)) {
    await expect(page.getByTestId("client-orders-incomplete"), `${site}: OC4 line at the row cap`).toBeVisible();
    if (!orderId) throw orderRowBeyondCapError(site);
    const res = await page.request.get(`/api/order/state?${orderStateQuery(orderId)}`, { failOnStatusCode: false });
    if (res.status() !== 200) {
      throw new Error(`staging-smoke: R-SMK-CAP: ${site}: /api/order/state answered HTTP ${res.status()} for the fresh order; no cover state is read`);
    }
    const state = parseOrderState(await res.json());
    console.log(`[smoke-action] ${site}: /order shows ${shown} rows (row cap), OC4 line visible; cover read through /api/order/state: «${state.headline}»`);
    expect(state.headline, `${site}: cover state (/api/order/state)`).toMatch(headline);
    if (detail) expect(state.detail ?? "", `${site}: cover detail (/api/order/state)`).toMatch(detail);
    return;
  }
  const r = row(page.getByTestId("client-orders"));
  await expect(r.getByTestId("order-cover-state")).toHaveText(headline);
  if (detail) await expect(r.getByTestId("order-cover-detail")).toHaveText(detail);
}

async function order(page: Page, day: string, start: string, end: string) {
  await gotoChecked(page, "/order");
  const form = page.getByRole("form", { name: "Auftrag" });
  await form.getByLabel(/^Datum/).fill(deDate(day));
  await form.getByLabel("Beginn", { exact: true }).fill(start);
  await form.getByLabel("Ende", { exact: true }).fill(end);
  await form.getByLabel("Einsatzort (Postleitzahl)").selectOption("4051");
  await form.getByRole("radio", { name: "HF", exact: true }).check();
  await form.getByRole("checkbox", { name: "Grundpflege", exact: true }).check();
  await clickAndSettle(page, form.getByRole("button", { name: "Weiter zur Zusammenfassung" }));
  await clickAndSettle(page, page.getByTestId("order-summary").getByRole("button", { name: "Bestätigen & Absenden" }));
  const done = page.getByTestId("order-done");
  await expect(done).toContainText("Auftrag bestätigt");
  // R-SMK-CAP-A: the confirmed order's id (null only for a duplicate confirm); read at the row cap through /api/order/state.
  return done.getAttribute("data-order-id");
}

/**
 * STG-SMK-RESIDUE: the Basel nurse's busy minutes of `day`, read as herself on /field (her cards «Verantwortlich: du»
 * that are not finished, `nurseBusyFromFieldCards`). Fails closed: if neither the day list nor the empty-day line
 * renders (an error page, a timeout), path 3 stops here instead of choosing a slot it cannot check.
 */
async function nurseBusyOn(page: Page, day: string, path = "path 3", busyOf: (cards: readonly FieldCardFacts[]) => BusyMinutes[] = nurseBusyFromFieldCards) {
  await signIn(page, "pflegeBs");
  await gotoChecked(page, `/field?datum=${day}`);
  const list = page.getByRole("list", { name: "Einsätze", exact: true });
  await expect(list.or(page.getByText("Keine Einsätze deiner Teams an diesem Tag.")), `${path}: her /field day is read before the slot is chosen`)
    .toBeVisible({ timeout: 30_000 });
  const cards = await list.locator(":scope > li > article").evaluateAll((articles) => articles.map((a) => ({
    name: a.getAttribute("aria-label") ?? "",
    status: a.querySelector('[data-testid="visit-status"]')?.textContent ?? "",
    responsible: Array.from(a.querySelectorAll("dt")).find((dt) => dt.textContent === "Verantwortlich")?.nextElementSibling?.textContent ?? "",
    // SMK-SPLIT-BUSY: the block line of a split take («Teil 1 von 2 · Geteilter Dienst …»), empty on every other card.
    blocks: a.querySelector('[data-testid="take-blocks"]')?.textContent ?? "",
  })));
  const busy = busyOf(cards);
  console.log(`[smoke-action] ${path}: ${cards.length} /field cards of ${day}, ${busy.length} busy for her`);
  return busy;
}

/**
 * SMK-GAP-DAYS step 1 (B′): the take cards on the /field day the page shows (every article with the heading
 * TAKE_HEADING, as the day loops of paths 24 and 26 counted before), with name and status for `liveTakeOnDay`. Fails
 * closed: a take card whose accessible name does not read as a take card stops the path, so a live take is never read
 * as free by a changed label.
 */
async function takeCardsOn(page: Page, day: string, path: string): Promise<FieldCardFacts[]> {
  const takes = page.getByRole("article").filter({ has: page.getByRole("heading", { level: 2, name: TAKE_HEADING }) });
  const cards = await takes.evaluateAll((articles) => articles.map((a) => ({
    name: a.getAttribute("aria-label") ?? "",
    status: a.querySelector('[data-testid="visit-status"]')?.textContent ?? "",
    responsible: "du",
  })));
  const unread = cards.find((c) => !isFieldTakeCardName(c.name));
  if (unread) throw new Error(`${path}: cannot read the take card «${unread.name}» on ${day}; no day for the released visit is chosen`);
  return cards;
}

async function takeAsHerself(page: Page, when: string) {
  await gotoChecked(page, "/team");
  const card = page.getByTestId("shift-offer-card").filter({ hasText: when }).last();
  await expect(card.getByTestId("shift-offer-tag")).toHaveText("Neues Angebot");
  await expect(card.getByRole("radio", { name: "Ich (Pflegekraft)" })).toBeChecked();
  await clickAndSettle(page, card.getByRole("button", { name: "Übernehmen mit Pflegekraft" }));
  await guardedStored(page, "shift offer take", async () => (await page.getByTestId("shift-offer-card").filter({ hasText: when }).last().getByTestId("shift-offer-tag").textContent())?.trim() === "Übernommen");
  const taken = page.getByTestId("shift-offer-card").filter({ hasText: when }).last();
  await expect(taken.getByTestId("shift-offer-tag")).toHaveText("Übernommen");
  await expect(taken.getByTestId("shift-offer-line")).toHaveText(/^Ihr habt diese Schicht übernommen\. Es geht: \S/);
}

/** FIELD-57014c-C3 (AUT-382): the Zurich wall time of a run's choice, logged with each `created` / `re-read` line. */
const zurichWallNow = () => `${zurichDay()} ${zurichWall(Date.now())}`;

/**
 * FIELD-57014c-C3 (C3-b) «re-read»: the nurse's offer card of an order an earlier run of the same Zurich day ordered.
 * Exactly one card for that start; a card an earlier run ordered but did not take (it stopped between the two steps) is
 * taken here and named; otherwise it must read «Übernommen» by her with the same line as right after a take.
 */
async function reReadOwnTake(page: Page, when: string, path: string) {
  await gotoChecked(page, "/team");
  const card = page.getByTestId("shift-offer-card").filter({ hasText: when });
  await expect(card, `${path} (re-read): the offer card of the nurse`).toHaveCount(1);
  // SMK-P1-BAND: a card without tag (a released card shows only its release line) fails named at once, no wait.
  if ((await card.getByTestId("shift-offer-tag").count()) === 0) {
    const release = card.getByTestId("shift-offer-release");
    throw untaggedOfferCardError(path, when, (await release.count()) > 0 ? await release.first().textContent() : null);
  }
  const tag = (await card.getByTestId("shift-offer-tag").textContent())?.trim();
  if (tag === "Neues Angebot") {
    console.log(`[smoke-action] ${path}: re-read ${when} not yet taken by an earlier run: taken now`);
    await takeAsHerself(page, when);
    return;
  }
  await expect(card.getByTestId("shift-offer-tag")).toHaveText("Übernommen");
  await expect(card.getByTestId("shift-offer-line")).toHaveText(/^Ihr habt diese Schicht übernommen\. Es geht: \S/);
}

// SMK-GO-ON (brief docs/agents/briefs/SMK-GO-ON.md): no serial mode any more. The paths still run one after the other
// in file order (one worker, fullyParallel false); a red path no longer stops the others. Before each path `gate`
// (go-on.ts) reads which earlier paths of this invocation failed or did not run; a path that needs one of them (its
// entry in PATH_NEEDS) fails at once with «not run, because path N failed», so it is not green and stays in the
// --last-failed set. The ledger lives in a file, because Playwright starts a new worker after each failed test.
test.describe.configure({ mode: "default" });

test.beforeEach(async ({}, info) => {
  const notRun = gate(info.title);
  if (notRun) {
    console.log(`[smoke-go-on] ${notRun}`);
    throw new Error(notRun);
  }
});

test.afterEach(async ({}, info) => {
  appendLedger({ label: pathLabel(info.title), event: "end", status: info.status ?? "unknown" });
});

// READ-COST-3 scope 1 (brief Q10 (i) to (iii), `po` 2026-12-26 06:39): what each order path created, logged in
// `afterEach` as one `[smoke-residue]` line whether the path passed or failed. Rows the product rules keep are named
// (no un-take, UXR-221; no withdrawal of a covered gap order, HD.md §3); path 6 withdraws a sent order it left live. The
// clean-up never changes the path's own verdict (as SMK-RESIDUE-2526 R3): it runs after the test and only logs.
type OrderResidue = { created: number; kept?: { count: number; reason: KeptReason }; withdrawn?: number; sent6?: { day: string } };
const orderResidue = new Map<number, OrderResidue>();


test("staging is up and each demo account can sign in", async ({ page }) => {
  // Wakes a sleeping Render instance (navigationTimeout 90 s in the config).
  await gotoChecked(page, "/login");
  await expect(page.getByRole("button", { name: "Anmelden" })).toBeVisible();
  // RN-1b (FE-155, FE-159): the sign-in page and the browser title name the product Yunelora (every run passes here).
  await expect(page.getByRole("heading", { name: "Bei Yunelora anmelden" })).toBeVisible();
  await expect(page).toHaveTitle("Yunelora");
  for (const role of ["kunde", "pflegeBs", "pflegeNord"] as const) {
    await signIn(page, role);
    expect(new URL(page.url()).pathname).not.toMatch(/^\/login/);
  }
  // READ-COST-3 R1: the fresh client signs in too when its secret is set (the order and plan paths depend on it).
  if (r1) {
    await signInAs(page, r1);
    expect(new URL(page.url()).pathname, "R1 client kunde2bs.test signs in").not.toMatch(/^\/login/);
  }
});

test("path 1: client orders → another team never sees it → Basel nurse takes it → client reads «Gedeckt»", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 900 });
  // FIELD-57014c-C3 (C3-a + C3-b, PO option A 2026-12-13 01:39): one 10-minute slot on day +1 per Zurich day. The first
  // run of a Zurich day orders it («created»); every later run that day finds that order in the band of day +1 (day
  // probe and its /order row) and re-reads the same states without ordering («re-read»; never proof of creation).
  // Zero or several rows fail named (path1Mode). Every assertion is kept.
  const now = Date.now();
  const band = path1Band(now);
  await signIn(page, "kunde");
  const bandDays = await clientOrderDaysBetween(page, band.fromMs, band.toMs);
  await gotoChecked(page, "/order");
  const rows = await readOrderRows(page, "path 1");
  // SMK-P1-BAND: only rows of one SLOT_MINUTES slot are path 1's; other orders in the band (a home's gap order of the
  // same client aged onto day +1) are named and never re-read as path 1's.
  const bandRead = path1BandRead(rows.facts, band.day);
  const choice = path1Mode(bandDays, bandRead.hits, bandRead.foreign);
  if (bandRead.foreign.length > 0) console.log(`[smoke-action] path 1: other orders in the band of ${band.day}, not path 1's: ${bandRead.foreign.join("; ")}`);
  const residue: OrderResidue = { created: 0 };
  orderResidue.set(1, residue);
  let when: string;
  let orderId: string | null;
  if (choice.mode === "created") {
    const nurseBusy = await nurseBusyOn(page, band.day, "path 1", path23BusyFromFieldCards);
    await signIn(page, "kunde");
    // SMK-NEAR-OWN (b′): a withdrawn foreign row (path 6's late shift aged onto day +1, 02.01.) does not hold a slot;
    // an active foreign row, a probe hit no shown row explains and a cut list do (`path1OrderBusy`).
    const dayRows = path1DayRows(rows.facts, band.day);
    const whole = orderRowsCoverUntil(rows.facts, rows.atCap, band.day, 24 * 60 - 1);
    const { day, from, to } = await smokeNearSlotSearch(now, PATH1_DAY_OFFSET, async (fromMs, toMs) =>
      overlapsBusyMinutes(band.day, nurseBusy, fromMs, toMs)
        || path1OrderBusy((await clientOrderDaysBetween(page, fromMs, toMs)).size > 0, zurichMinuteOfDay(fromMs), zurichMinuteOfDay(toMs) || 24 * 60, dayRows, whole));
    // The start followed by « –» names this order only: a contiguous slot's sentence ends at the same time.
    when = `${deDate(day)} ${from} –`;
    assertCreateWithinWindow(now, day, 1);
    residue.created = 1;
    residue.kept = { count: 1, reason: "open" };
    orderId = await order(page, day, from, to);
    console.log(`[smoke-action] path 1: created ${day} ${from}–${to} (order ${orderId ?? "id not shown"}; offset ${PATH1_DAY_OFFSET} of at most ${NEAR_WINDOW_DAYS}; run at ${zurichWallNow()} Zurich)`);
    await expectClientOrderCover(page, "path 1 (placed)", orderId, (list) => list.locator("li", { hasText: when }).last(), /^Noch nicht gedeckt/);
  } else {
    when = `${deDate(band.day)} ${choice.hit.start} –`;
    orderId = choice.hit.id;
    console.log(`[smoke-action] path 1: re-read ${band.day} ${choice.hit.start} (order ${orderId}; ordered by an earlier run today, nothing ordered; run at ${zurichWallNow()} Zurich)`);
  }

  await signIn(page, "pflegeNord");
  await gotoChecked(page, "/team");
  await expect(page.getByTestId("shift-offers")).toBeVisible();
  await expect(page.getByTestId("shift-offer-card").filter({ hasText: when })).toHaveCount(0);

  await signIn(page, "pflegeBs");
  if (choice.mode === "created") {
    await takeAsHerself(page, when);
    residue.kept = { count: 1, reason: "taken" };
  } else {
    await reReadOwnTake(page, when, "path 1");
  }

  await signIn(page, "kunde");
  await gotoChecked(page, "/order");
  const id = orderId;
  await expectClientOrderCover(page, "path 1 (taken)", orderId,
    (list) => (id ? list.locator(`li[data-order-id="${id}"]`) : list.locator("li", { hasText: when }).last()),
    /^Gedeckt · Person benannt, geprüft für HF$/, /^Team .+ · übernommen um \d\d:\d\d$/);
});

test("path 2: a 22:00–07:00 night taken by the nurse is one «Übernommene Schicht» card on her /field day (390 px)", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await signIn(page, "kunde");
  // FIELD-57014c-C3 (C3-b): the night 22:00–07:00 of day +1, at most one new order per Zurich night. The
  // first run of a Zurich day orders it («created»); every later run that day finds the client's order in the night's
  // window and re-reads the same states without ordering («re-read»; never proof of creation). The night shape is kept.
  const night = path2Night(Date.now());
  const day = night.day;
  const when = `${deDate(day)} 22:00 –`;
  // SMK-NEAR-OWN (a): the mode follows path 2's own night row in /order (22:00 on day +1 to 07:00 the next day), not
  // any order in the night's window; a foreign row there (path 6's withdrawn late shift 14:30–23:00, 02.01.) is named.
  const nightDays = await clientOrderDaysBetween(page, night.fromMs, night.toMs);
  await gotoChecked(page, "/order");
  const rows = await readOrderRows(page, "path 2");
  const whole = orderRowsCoverUntil(rows.facts, rows.atCap, zurichDay(Date.parse(`${day}T12:00:00Z`), 1), 7 * 60 - 1);
  const choice = path2Mode(nightDays, path2NightRead(rows.facts, day), whole);
  const mode = choice.mode;
  if (choice.mode === "created" && choice.besides) console.log(`[smoke-action] path 2: other orders in the night of ${day}, not path 2's: ${choice.besides.join("; ")}`);
  const residue: OrderResidue = { created: 0 };
  orderResidue.set(2, residue);
  if (mode === "created") {
    assertCreateWithinWindow(Date.now(), day, 2);
    residue.created = 1;
    residue.kept = { count: 1, reason: "open" };
    const orderId = await order(page, day, "22:00", "07:00");
    console.log(`[smoke-action] path 2: night ${day} 22:00–07:00 created (order ${orderId ?? "id not shown"}; offset ${PATH2_NIGHT_OFFSET} of at most ${NEAR_WINDOW_DAYS}; run at ${zurichWallNow()} Zurich)`);
  } else {
    console.log(`[smoke-action] path 2: night ${day} 22:00–07:00 re-read (order ${choice.mode === "re-read" ? choice.hit.id : "?"}; ordered by an earlier run today; nothing ordered; run at ${zurichWallNow()} Zurich)`);
  }

  await signIn(page, "pflegeBs");
  if (mode === "created") {
    await takeAsHerself(page, when);
    residue.kept = { count: 1, reason: "taken" };
  } else {
    await reReadOwnTake(page, when, "path 2");
  }

  await gotoChecked(page, `/field?datum=${day}`);
  // SMK-GAP-DAYS step 1b (AUT-466): an ended take card «Nicht mehr deine Schicht» (CGR-242, a released take kept on her
  // day) is not counted (`path2NightCards`); every other «22:00 – 07:00» article is. Still exactly one, and its level-2
  // heading must read TAKE_HEADING; polled like the former toHaveCount / toHaveText pair.
  const cards = page.getByRole("article", { name: /22:00 – 07:00/ });
  let endedLogged = false;
  const nightHeadings = async () => {
    const facts = await cards.evaluateAll((articles) => articles.map((a) => ({
      name: a.getAttribute("aria-label") ?? "",
      status: a.querySelector('[data-testid="visit-status"]')?.textContent ?? "",
      responsible: "du",
      heading: (a.querySelector('h2, [role="heading"][aria-level="2"]')?.textContent ?? "").replace(/\s+/g, " ").trim(),
    })));
    const counted = new Set(path2NightCards(facts));
    if (counted.size < facts.length && !endedLogged) {
      endedLogged = true;
      console.log(`[smoke-action] path 2: ${facts.length - counted.size} ended night take card(s) on ${day} not counted`);
    }
    return facts.filter((f) => counted.has(f)).map((f) => f.heading);
  };
  await expect.poll(nightHeadings, { message: "path 2: exactly one live «22:00 – 07:00» card, a take card" }).toEqual([TAKE_HEADING]);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
});

// Path 3 (BK-f, PO amendment 2026-11-20 09:30 (1)): the nurse works a short shift today and signs it → the database
// builds the invoice draft → the team sends it with one tap → the client reads it under «Rechnungen». On staging this
// needs the team's price (set here through /team if none, synthetic 68.00 «Beispielwert, kein Tarif») and the time
// tolerance row, which `lca` names at the BK-f gate and a reviewed migration ships; until that row is applied this path
// is red with «Kein Rechnungsentwurf: Der Zeitabgleich ist noch nicht eingerichtet.» — a known limit, never a skip.
test("path 3: nurse signs a worked shift → invoice draft → team sends it → client reads it under «Rechnungen» (390 px)", async ({ page }) => {
  test.setTimeout(240_000);
  await page.setViewportSize({ width: 390, height: 844 });
  // STAB1-F3: the slot must not overlap any order of today (an earlier run's take blocks the nurse, CGR-224), so the
  // client's own orders are read in the app first. ORDER-CAP OC6 path (C1): per 10-minute slot through
  // GET /api/order/days (any order of the client on the slot → busy), not through the whole /order list.
  // STG-SMK-RESIDUE: her own unfinished visits and takes of today count too (a red earlier path may leave one live).
  const now = Date.now();
  const nurseBusy = await nurseBusyOn(page, zurichDay(now));
  await signIn(page, "kunde");
  const { day, from, to } = await smokePath3SlotSearch(now, async (fromMs, toMs) =>
    overlapsBusyMinutes(zurichDay(now), nurseBusy, fromMs, toMs) || (await clientOrderDaysBetween(page, fromMs, toMs)).size > 0);
  const when = `${deDate(day)} ${from}`;

  assertCreateWithinWindow(now, day, 3);
  const residue: OrderResidue = { created: 1, kept: { count: 1, reason: "open" } };
  orderResidue.set(3, residue);
  await order(page, day, from, to);

  await signIn(page, "pflegeBs");
  await gotoChecked(page, "/team");
  const price = page.getByTestId("team-price").first(); // the demo nurse has one team; staging names may differ
  if ((await price.getByTestId("team-price-current").textContent())?.includes("noch keiner")) {
    await price.getByLabel("Neuer Preis pro Stunde (CHF)").fill("68.00");
    await clickAndSettle(page, price.getByTestId("team-price-save"));
    await expect(price.getByTestId("team-price-current")).toHaveText("CHF 68.00");
  }
  await takeAsHerself(page, when);
  residue.kept = { count: 1, reason: "taken" };

  await gotoChecked(page, `/field?datum=${day}`);
  const card = page.getByRole("article", { name: new RegExp(`${from} – ${to}`) });
  await expect(card).toHaveCount(1);
  for (const [button, status] of [["Losfahren", "Unterwegs"], ["Einsatz starten", "Gestartet"], ["Einsatz abschliessen", "Abgeschlossen"]] as const) {
    await tapWriteAndSettle(page, card.getByRole("button", { name: button }), button);
    // SMK-P23 (a): the card guard (`step-committed`) is read; on its stale line «Seite neu laden» is pressed once.
    await guardedStored(page, `path 3 ${button}`, async () => (await card.getByTestId("visit-status").textContent())?.trim() === status, card.getByTestId("command-error"));
    await expect(card).toContainText(status);
  }
  const worked = Date.now();
  await card.getByText("Zeiten ansehen und korrigieren").click();
  const timeline = card.getByRole("list", { name: "Zeitverlauf" });
  for (const [event, back] of [["Losgefahren", 14], ["Gestartet", 12], ["Abgeschlossen", 2]] as const) {
    // SMK-P23 (a): after a guard reload the time line is closed again (a <details>); it is opened once more, no write.
    await openTimeline(card, timeline);
    const row = timeline.getByRole("listitem").filter({ hasText: event });
    await clickAndSettle(page, row.getByRole("button", { name: "Korrigieren" }));
    await row.getByLabel("Richtige Uhrzeit").fill(minutesBack(worked, back));
    await row.getByLabel("Begründung").fill("Testlauf: simulierte Einsatzdauer");
    await clickAndSettle(page, row.getByRole("button", { name: "Korrektur speichern" }));
    // SMK-P23 (a): the row guard (`correction-committed`) is read; on its stale line «Seite neu laden» is pressed once.
    const saved = await guardedStored(page, `path 3 correction ${event}`,
      correctionStored(card, timeline, row),
      row.getByTestId("command-error"));
    // SMK-P23-REOPEN (1)+(2): re-open after a reload, then a non-vacuous saved-check.
    await correctionSaved(card, timeline, row, saved, `path 3 correction ${event}`);
  }
  await logDraftState(card, "path 3 before the reload");
  await reloadChecked(page);
  await logDraftState(card, "path 3 after the reload");
  const report = page.getByRole("article", { name: new RegExp(`${from} – ${to}`) }).getByTestId("visit-report");
  await clickAndSettle(page, report.getByRole("form", { name: "Bericht prüfen und unterschreiben" }).getByRole("button", { name: "Bericht unterschreiben" }));
  await guardedStored(page, "path 3 report sign", async () => (await report.getByTestId("report-status").textContent())?.trim() === "Bericht abgeschlossen");
  await expect(report.getByTestId("report-status")).toHaveText("Bericht abgeschlossen");
  await expect(report.getByTestId("report-invoice-line")).toHaveText("Rechnungsentwurf für das Team erstellt.");
  residue.kept = { count: 1, reason: "worked" };

  await gotoChecked(page, "/team");
  const drafts = page.getByTestId("invoice-drafts");
  await expect(drafts.getByTestId("invoice-label")).toHaveText(INVOICE_LABEL);
  const draft = drafts.locator('[data-testid="invoice-draft"][data-state="draft"]').filter({ hasText: deDate(day) }).first();
  await expect(draft.getByTestId("invoice-hours")).toHaveText("0.17 Std.");
  await clickAndSettle(page, draft.getByRole("button", { name: SEND_BUTTON }));
  await guardedStored(page, "path 3 invoice send", async () => drafts.locator('[data-testid="invoice-draft"][data-state="sent"]').filter({ hasText: deDate(day) }).first().isVisible());
  await expect(drafts.locator('[data-testid="invoice-draft"][data-state="sent"]').filter({ hasText: deDate(day) }).first()).toBeVisible();

  await signIn(page, "kunde");
  await gotoChecked(page, "/order");
  const invoices = page.getByTestId("client-invoices");
  await expect(invoices.getByTestId("invoice-label")).toHaveText(INVOICE_LABEL);
  await expect(invoices.getByTestId("client-invoice").filter({ hasText: deDate(day) }).first()).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
});

// Path 4 (HD-1 / HD-2, founder 2026-11-20): the home plans its own staff on staging. The demo client is the lead of
// «Testheim Rhein (synthetisch)» (migration 0159 backfill). If the home is still empty the run loads the synthetic
// example once; then it plans one shift in a week of its own (offset by the run number), records an absence, reads the
// gap in the week and in the month, and removes both again, so staging keeps no row of the run.
test("path 4: the home assigns a person, records an absence, sees the gap in week and month, then removes both (390 px)", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 900 });
  let day = addDays(weekStart(zurichDay(Date.now(), 120 + 7 * (offsets.day - 40))), 2);
  // HEIM-VIEWS: the opened shift (openShift opens it; a write returns to it).
  const cellOf = () => shiftCell(page, day, "Rhein 2", "S");

  await signIn(page, "kunde");
  await gotoChecked(page, "/heim");
  await expect(page.getByRole("heading", { name: "Dienstplanung" })).toBeVisible();
  if (await page.getByTestId("heim-empty").isVisible()) {
    await clickAndSettle(page, page.getByTestId("heim-load-example"));
    await expect(page.getByTestId("heim-message")).toHaveText("Beispieldaten geladen (synthetisch).");
  }

  // #1642: a run that failed before its clean-up (staging-smoke 44857264600: the Render deploy of d5107f3 went live
  // at 02:54:02 UTC, inside path 4) leaves Gina Simul assigned on its day; a later run whose week lands there moves on
  // by one week (at most 8) instead of failing on a person who is no longer free.
  for (let tries = 0; ; tries++) {
    await openShift(page, day, "Rhein 2", "S");
    await expect(cellOf()).toBeVisible();
    if ((await cellOf().getByTestId("heim-assigned").filter({ hasText: "Gina Simul" }).count()) === 0) break;
    expect(tries, "staging-smoke path 4: Gina Simul is already assigned in 8 weeks in a row").toBeLessThan(8);
    day = addDays(day, 7);
  }
  await expect(cellOf()).toHaveAttribute("data-status", "gap");
  await cellOf().getByTestId("heim-assign-select").selectOption({ label: "Gina Simul (HF)" });
  await clickAndSettle(page, cellOf().getByTestId("heim-assign"));
  await expect(page.getByTestId("heim-message")).toHaveText("Eingeteilt.");
  await expect(cellOf().getByTestId("heim-cell-status")).toHaveText("1 von 2 · Lücke: 1 fehlt");

  await gotoChecked(page, `/heim?ansicht=personal&datum=${day}`);
  await selectPerson(page, "Gina Simul");
  const absence = page.getByTestId("heim-absence-form");
  await absence.getByLabel("Abwesend von").fill(day);
  await absence.getByLabel("bis").fill(day);
  await clickAndSettle(page, absence.getByRole("button", { name: "Abwesenheit erfassen" }));
  await expect(page.getByTestId("heim-message")).toHaveText("Abwesenheit erfasst. Betroffene Dienste zeigen jetzt die Lücke.");

  await openShift(page, day, "Rhein 2", "S");
  await expect(cellOf().getByTestId("heim-cell-status")).toHaveText("0 von 2 · Lücke: 2 fehlt, 1 HF fehlt");
  await openStationPeriod(page, day, "Rhein 2", "monat");
  const row = page.getByTestId("heim-month-row").filter({ hasText: "Gina Simul" });
  await expect(row.locator("td").nth(Number(day.slice(8)) - 1)).toHaveText("A (S)");
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);

  // Clean up: absence and assignment removed; the cell is a gap of the example requirement again.
  await gotoChecked(page, `/heim?ansicht=personal&datum=${day}`);
  await selectPerson(page, "Gina Simul");
  // #1642: the absence of this run's day, not the first one listed (a failed earlier run may have left another).
  await clickAndSettle(page, page.getByTestId("heim-absences").locator("li").filter({ hasText: `Abwesend ${dayLabel(day)}` }).first()
    .getByRole("button", { name: "entfernen" }));
  await expect(page.getByTestId("heim-message")).toHaveText("Abwesenheit entfernt.");
  await openShift(page, day, "Rhein 2", "S");
  await clickAndSettle(page, cellOf().getByTestId("heim-assigned").filter({ hasText: "Gina Simul" }).getByRole("button", { name: /entfernen/ }));
  await expect(page.getByTestId("heim-message")).toHaveText("Aus dem Dienst entfernt.");
  await expect(cellOf().getByTestId("heim-cell-status")).toHaveText("0 von 2 · Lücke: 2 fehlt, 1 HF fehlt");
});

// HD-2 (brief HD.md §6 (2); founder FE-109 (C)): the home turns a gap into an external order with one tap, checks and
// sends it; the Basel nurse takes it in /team; the home's week and /order read «Gedeckt» for that cell (one source).
// A sent order stays on staging (no withdraw command yet, PR #1641), so the path picks the first Rhein 2 Früh gap of its
// week that has no order yet (weeks shared with path 4; path 4 uses Spät, never Früh) and on whose day the client has no
// order at all: path 1's /order orders 07:00–15:30 move forward into these weeks and the Basel nurse holds their takes
// (staging-smoke 45656894809, 45669102936: cell «K», no team eligible). No such day in the week → the next week.
test("path 5: the home orders a gap externally, the Basel nurse takes it, the home's week reads «Gedeckt» (390 px)", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 900 });
  await signIn(page, "kunde");
  await gotoChecked(page, "/heim");
  await expect(page.getByRole("heading", { name: "Dienstplanung" })).toBeVisible();
  if (await page.getByTestId("heim-empty").isVisible()) {
    await clickAndSettle(page, page.getByTestId("heim-load-example"));
    await expect(page.getByTestId("heim-message")).toHaveText("Beispieldaten geladen (synthetisch).");
  }
  // The nurse must be free that day: any client order (a path-1 /order order is no gap order) excludes the day.
  // ORDER-CAP OC6 path (C1): the used days of exactly the weeks the loop may search (PATH5_MAX_WEEKS weeks), never the
  // whole list. FIELD-57014c-C3 (C3-a + C3-b, PO option A; design note §7): one gap order per GAP_ORDER_CYCLE_DAYS, from
  // the anchor day + 7. The anchor's first run orders the first Rhein 2 Früh gap free of client orders («created»);
  // every later run finds that order's cell first and re-reads it («re-read»; never proof of creation).
  const readDays = clientOrderDays(page);
  const { anchor, fromOffset } = gapOrderAnchor(Date.now(), PATH5_ANCHOR_RESIDUE);
  const fromDay = zurichDay(Date.now(), fromOffset);
  let week = weekStart(fromDay);
  // READ-COST-3 scope 1 (Q10 (ii)): a new order only on a day up to +SMOKE_CREATE_WINDOW_DAYS; an order already there is re-read wherever it lies.
  const lastDay = zurichDay(Date.now(), SMOKE_CREATE_WINDOW_DAYS);
  const inWindow = (cells: GapCell[]) => cells.filter((c) => c.order || c.date <= lastDay);
  const used = await readDays(week, addDays(weekStart(lastDay), 7));
  const residue: OrderResidue = { created: 0 };
  orderResidue.set(5, residue);
  let target: ReturnType<typeof gapOrderTarget> = null;
  for (let tries = 0; ; tries++) {
    // HEIM-VIEWS: the Rhein 2 week; every Früh box (a gap, or a box with an order mark).
    await gotoChecked(page, `/heim?ansicht=woche&datum=${week}`);
    await openStationWeek(page, week, "Rhein 2");
    const cells: GapCell[] = await page.locator('[data-testid="heim-week-cell"][data-station="Rhein 2"][data-shift="F"]')
      .evaluateAll((els) => els.map((e) => ({ date: e.getAttribute("data-date") ?? "", status: e.getAttribute("data-status") ?? "", order: e.getAttribute("data-order") })));
    target = gapOrderTarget(inWindow(cells), used, fromDay);
    if (target) break;
    expect(tries, `staging-smoke path 5: no Rhein 2 Früh gap free of client orders in ${PATH5_MAX_WEEKS} weeks`).toBeLessThan(PATH5_MAX_WEEKS - 1);
    week = addDays(week, 7);
    if (week > lastDay) throw new Error(`staging-smoke path 5: READ-COST-3: no Rhein 2 Früh gap free of client orders up to +${SMOKE_CREATE_WINDOW_DAYS} (${lastDay}); nothing is ordered`);
  }
  const day = target.date;
  const cellOf = () => shiftCell(page, day, "Rhein 2", "F");
  console.log(`[smoke-action] path 5: ${target.mode} ${day} Rhein 2 F (anchor ${anchor}, from +${fromOffset}; run at ${zurichWallNow()} Zurich)`);
  let orderId: string | null;
  if (target.mode === "created") {
    assertCreateWithinWindow(Date.now(), day, 5);
    await openShift(page, day, "Rhein 2", "F");
    await clickAndSettle(page, cellOf().getByTestId("heim-prepare-order"));
    await expect(page.getByTestId("heim-message")).toHaveText("Auftrag vorbereitet, noch nicht gesendet. Bitte prüfen und senden.");
    const review = page.getByTestId("heim-order-review");
    const postcode = review.getByTestId("heim-order-postcode");
    if ((await postcode.inputValue()) === "") await postcode.selectOption("4051");
    for (const box of await review.getByTestId("heim-order-tag").all()) if (await box.isChecked()) await box.uncheck();
    await review.locator('[data-testid="heim-order-tag"][value="C1"]').check();
    // STG-SMK-P5-GRADE (staging-smoke 47023833435 on 15cebcfd, root cause #2120 7367383920): the picked gap can be a
    // headcount gap whose grade is already present; `institution_prepare_gap_order` (0183) then fixes no grade and the
    // review shows an empty «Stufe» select, so «Prüfen» runs no preview and no «Senden» appears. The home chooses HF
    // there, as paths 6 and 9 do; when the grade is fixed the review names it and it must be HF. Test code only.
    const grade = review.getByTestId("heim-order-grade");
    if ((await grade.count()) > 0) {
      console.log(`staging-smoke path 5: ${day} Rhein 2 F has no fixed grade (headcount gap); the home chooses HF`);
      await grade.selectOption("nurse_hf_fh");
    } else {
      await expect(review.getByTestId("heim-order-review-grade")).toHaveText(/^HF /);
    }
    await clickAndSettle(page, review.getByTestId("heim-order-check"));
    // UXR-269: wait for the checked screen (its summary names C1 only) before «Senden».
    await expect(review.getByTestId("heim-order-send-summary")).toHaveText(/Tätigkeiten: C1 · [^,]*$/);
    await expect(review.getByTestId("heim-order-sentence")).toContainText("Schichtauftrag · HF · ");
    residue.created = 1;
    residue.kept = { count: 1, reason: "sent" };
    await clickAndSettle(page, review.getByTestId("heim-order-send"));
    await expect(page.getByTestId("heim-message")).toHaveText("Auftrag gesendet: Angebot an alle passenden Teams gleichzeitig.");
    await openShift(page, day, "Rhein 2", "F");
    await expect(cellOf().getByTestId("heim-cell-order")).toHaveAttribute("data-code", "A");
    await expect(cellOf().getByTestId("heim-prepare-order")).toHaveCount(0);
    orderId = await cellOf().getByTestId("heim-cell-order").getAttribute("data-order-id");

    await signIn(page, "pflegeBs");
    await takeAsHerself(page, `${deDate(day)} 07:00`);
    residue.kept = { count: 1, reason: "covered" };
  } else {
    // Re-read: «A» (sent, not yet taken: an earlier run stopped before the take) is taken now and named; «G» is read with
    // the nurse's «Übernommen» card; any other state of the anchor's order fails named (never a second order).
    if (target.code !== "A" && target.code !== "G") {
      throw new Error(`staging-smoke path 5: C3-b: the anchor's order on ${day} reads «${target.code}», neither sent («A») nor covered («G»); nothing is ordered`);
    }
    await openShift(page, day, "Rhein 2", "F");
    orderId = await cellOf().getByTestId("heim-cell-order").getAttribute("data-order-id");
    await signIn(page, "pflegeBs");
    await reReadOwnTake(page, `${deDate(day)} 07:00`, "path 5");
  }

  await signIn(page, "kunde");
  await openShift(page, day, "Rhein 2", "F");
  await expect(cellOf().getByTestId("heim-cell-order")).toHaveAttribute("data-code", "G");
  await expect(cellOf().getByTestId("heim-cell-order-headline")).toHaveText("Externer Auftrag: Gedeckt · Person bestätigt, geprüft für HF");
  await expect(cellOf().getByTestId("heim-cell-status")).toContainText("+ 1 extern von");
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
  await gotoChecked(page, "/order");
  await expectClientOrderCover(page, "path 5", orderId, (list) => list.locator(`li[data-order-id="${orderId}"]`),
    /^Gedeckt · Person benannt, geprüft für HF$/);
});

test("path 6: the home orders a gap externally and withdraws it; the gap stays and /order reads «Zurückgezogen» (390 px)", async ({ page }) => {
  // HD-2 slice 5 (migration 0163). A late shift (14:30–23:00) of Rhein 2; the order is never taken (no nurse step).
  // READ-COST-3 scope 1 (Q10 (ii)): the day lies in +8..+14 (`path6Day`), no longer 120 to 330 days ahead, so the
  // withdrawn row leaves the client's 30-day order read at most 44 days after this run. A sent order this run leaves live
  // (a step after «Senden» failed) is withdrawn in `afterEach` (Q10 (i)).
  await page.setViewportSize({ width: 390, height: 900 });
  const now = Date.now();
  const residue: OrderResidue = { created: 0 };
  orderResidue.set(6, residue);
  await signIn(page, "kunde");
  let picked: string | null = null;
  for (let week = weekStart(zurichDay(now, PATH6_FIRST_OFFSET)); !picked && week <= zurichDay(now, SMOKE_CREATE_WINDOW_DAYS); week = addDays(week, 7)) {
    await gotoChecked(page, `/heim?ansicht=woche&datum=${week}`);
    await expect(page.getByRole("heading", { name: "Dienstplanung" })).toBeVisible();
    await openStationWeek(page, week, "Rhein 2");
    const cells: GapCell[] = await page.locator('[data-testid="heim-week-cell"][data-station="Rhein 2"][data-shift="S"]')
      .evaluateAll((els) => els.map((e) => ({ date: e.getAttribute("data-date") ?? "", status: e.getAttribute("data-status") ?? "", order: e.getAttribute("data-order") })));
    picked = path6Day(cells, now);
  }
  if (!picked) throw new Error(`staging-smoke path 6: READ-COST-3: no Rhein 2 Spät gap without an order in +${PATH6_FIRST_OFFSET}..+${SMOKE_CREATE_WINDOW_DAYS}; nothing is ordered`);
  const day: string = picked;
  assertCreateWithinWindow(now, day, 6);
  const cellOf = () => shiftCell(page, day, "Rhein 2", "S");
  await openShift(page, day, "Rhein 2", "S");
  await clickAndSettle(page, cellOf().getByTestId("heim-prepare-order"));
  const review = page.getByTestId("heim-order-review");
  const postcode = review.getByTestId("heim-order-postcode");
  if ((await postcode.inputValue()) === "") await postcode.selectOption("4051");
  for (const box of await review.getByTestId("heim-order-tag").all()) if (await box.isChecked()) await box.uncheck();
  await review.locator('[data-testid="heim-order-tag"][value="C1"]').check();
  const grade = review.getByTestId("heim-order-grade");
  if (await grade.count()) await grade.selectOption("nurse_hf_fh");
  await clickAndSettle(page, review.getByTestId("heim-order-check"));
  // SMK-P6-RACE (run 48012628959): with the tags prefilled C1 by path 5's order on Rhein 2, the review shows a «Senden»
  // summary «C1» already before «Prüfen». Wait for the checked screen itself (URL geprueft=1 with exactly C1, no prefill
  // hint), as e2e hd3s-f2 does; otherwise the box below is ticked on the old form, which the checked screen then
  // remounts (formKey) without it, and «Senden» rightly sends the shown C1.
  await waitForURLChecked(page, (u) => u.searchParams.get("geprueft") === "1" && u.searchParams.get("tags") === "C1");
  await expect(review.getByTestId("heim-order-prefill-hint")).toHaveCount(0);
  // UXR-269 (#1656): a box ticked after «Prüfen» is not sent; the screen asks to check again and nothing goes out.
  await expect(review.getByTestId("heim-order-send-summary")).toHaveText(/Tätigkeiten: C1 · [^,]*$/);
  const extraCode = (await review.locator('[data-testid="heim-order-tag"]:not([value="C1"])').first().getAttribute("value"))!;
  const extra = review.locator(`[data-testid="heim-order-tag"][value="${extraCode}"]`);
  await extra.check();
  await expect(extra).toBeChecked();
  await clickAndSettle(page, review.getByTestId("heim-order-send"));
  const refused = "Geändert nach dem Prüfen: Es wurde nichts gesendet. Bitte die Angaben unten erneut prüfen.";
  const sentText = "Auftrag gesendet: Angebot an alle passenden Teams gleichzeitig.";
  const first = page.getByTestId("heim-message");
  await expect(first).toHaveText(new RegExp(`^(${escapeRegExp(refused)}|${escapeRegExp(sentText)})$`));
  if ((await first.textContent())?.trim() === sentText) {
    residue.created = 1;
    residue.sent6 = { day };
    // Never leave a live synthetic order behind: withdraw what this step sent, then fail the path.
    await openShift(page, day, "Rhein 2", "S");
    await clickAndSettle(page, cellOf().getByTestId("heim-order-withdraw"));
    await expect(page.getByTestId("heim-message")).toHaveText("Auftrag zurückgezogen. Kein Team erhält das Angebot mehr; die Lücke bleibt.");
    residue.sent6 = undefined;
    residue.withdrawn = 1;
    throw new Error("staging-smoke: path 6: a box ticked after «Prüfen» was sent instead of refused (UXR-269); the order was withdrawn");
  }
  await expect(first).toHaveText(refused);
  await expect(extra).toBeChecked();
  await extra.uncheck();
  await clickAndSettle(page, review.getByTestId("heim-order-check"));
  await expect(review.getByTestId("heim-order-send-summary")).toHaveText(/Tätigkeiten: C1 · [^,]*$/);
  residue.created = 1;
  residue.sent6 = { day };
  await clickAndSettle(page, review.getByTestId("heim-order-send"));
  await expect(page.getByTestId("heim-message")).toHaveText("Auftrag gesendet: Angebot an alle passenden Teams gleichzeitig.");
  await openShift(page, day, "Rhein 2", "S");
  const orderId = await cellOf().getByTestId("heim-cell-order").getAttribute("data-order-id");
  await clickAndSettle(page, cellOf().getByTestId("heim-order-withdraw"));
  await expect(page.getByTestId("heim-message")).toHaveText("Auftrag zurückgezogen. Kein Team erhält das Angebot mehr; die Lücke bleibt.");
  residue.sent6 = undefined;
  residue.withdrawn = 1;
  await openShift(page, day, "Rhein 2", "S");
  await expect(cellOf().getByTestId("heim-cell-order")).toHaveCount(0);
  await expect(cellOf()).toHaveAttribute("data-status", "gap");
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
  await gotoChecked(page, "/order");
  await expectClientOrderCover(page, "path 6", orderId, (list) => list.locator(`li[data-order-id="${orderId}"]`),
    /^Zurückgezogen · Beginn /);
});

// FE-128 (brief HD.md §5b, PO amendment 2026-11-25 10:39): staging holds the home's planning inputs empty (0171/0172
// have no backfill). Path 7 fills only what is «nicht eingetragen», through the forms on /heim, with the example values
// of the synthetic test home (`institution_load_example`, «Beispielwert des Heims»: rest 11 h, 6 days in a row, 42 h,
// classes F/S/N, Pensum of the eight example persons). A value the home has entered is never changed; a person who is
// not one of the eight example persons keeps «nicht eingetragen» (the draft then names her). Synthetic data only.
const EXAMPLE_CLASS: Record<string, string> = { F: "early", S: "late", N: "night" };
const EXAMPLE_PENSUM: Record<string, string> = {
  "Anna Muster": "100", "Ben Beispiel": "80", "Carla Test": "100", "David Probe": "60",
  "Eva Fiktiv": "100", "Felix Demo": "80", "Gina Simul": "90", "Hugo Platz": "100",
};
async function fillMissingPlanningInputs(page: Page) {
  await gotoChecked(page, "/heim?ansicht=einstellungen");
  const limits = page.getByTestId("heim-limits-form");
  if (((await limits.getByTestId("heim-limits-now").textContent()) ?? "").includes("nicht eingetragen")) {
    if ((await limits.getByTestId("heim-limits-rest").inputValue()) === "") await limits.getByTestId("heim-limits-rest").fill("11");
    if ((await limits.getByTestId("heim-limits-days").inputValue()) === "") await limits.getByTestId("heim-limits-days").fill("6");
    if ((await limits.getByTestId("heim-limits-weekly").inputValue()) === "") {
      await limits.getByTestId("heim-limits-weekly-value").check();
      await limits.getByTestId("heim-limits-weekly").fill("42");
    }
    await clickAndSettle(page, limits.getByTestId("heim-limits-save"));
    await expect(page.getByTestId("heim-message")).toHaveText("Planungsgrenzen des Heims gespeichert.");
    await expect(page.getByTestId("heim-limits-now")).not.toContainText("nicht eingetragen");
  }
  for (const [code, cls] of Object.entries(EXAMPLE_CLASS)) {
    const type = page.locator(`[data-testid="heim-shift-type"][data-code="${code}"]`);
    if ((await type.count()) !== 1 || (await type.getByTestId("heim-shift-class-now").textContent()) !== "Klasse: keine Klasse") continue;
    await type.getByTestId("heim-shift-class").selectOption(cls);
    // Several types in a row on one page with the same message: wait for this save itself, then for its new state.
    await submitAndWait(page, type.getByTestId("heim-shift-class-save"));
    await expect(page.getByTestId("heim-message")).toHaveText(/^Schichtklasse gespeichert\./);
    await expect(type.getByTestId("heim-shift-class-now")).not.toHaveText("Klasse: keine Klasse");
  }
  await gotoChecked(page, "/heim?ansicht=personal");
  const missing: string[] = [];
  for (const li of await page.getByTestId("heim-staff-list").locator("li").all()) {
    const name = ((await li.getByTestId("heim-staff-link").textContent()) ?? "").trim();
    if (name in EXAMPLE_PENSUM && (await li.getByTestId("heim-staff-no-pensum").count()) === 1) missing.push(name);
  }
  for (const name of missing) {
    const pensum = EXAMPLE_PENSUM[name];
    await gotoChecked(page, "/heim?ansicht=personal");
    await selectPerson(page, name);
    const form = page.getByTestId("heim-staff-planning-form");
    await form.getByTestId("heim-staff-pensum-value").check();
    await form.getByTestId("heim-staff-pensum").fill(pensum);
    await clickAndSettle(page, form.getByTestId("heim-staff-planning-save"));
    await expect(page.getByTestId("heim-message")).toHaveText("Pensum und Schichtmodell gespeichert.");
    await expect(page.getByTestId("heim-staff-planning-now")).toHaveText(new RegExp(`^Pensum ${pensum} % · `));
  }
}

// Path 7 (HD-3a, brief HD.md §5b «staging-smoke Pfad automatisch generieren → übernehmen → Lücke als Auftrag»): the
// home asks for a plan of a week, takes it over, sees each shown person in her shown shift, prepares an external
// order for a remaining gap and discards it (path 5 already sends one), then removes every row the take-over saved, so
// staging keeps no row of the run. Weeks of its own, 400 days and more ahead (paths 4 to 6 use 120 to 330 days), offset
// by the run number; a week a failed earlier run left planned (nothing new to propose) is skipped, at most 8 times.
// Fixed, checkable rules, no AI.
test("path 7: the home asks for a plan, takes it over, prepares an order for a remaining gap, then removes the plan (390 px)", async ({ page }) => {
  // HEIM-VIEWS: each shift is opened before it is read or changed (one more page load per shift than before).
  test.setTimeout(600_000);
  await page.setViewportSize({ width: 390, height: 900 });
  let week = weekStart(zurichDay(Date.now(), 400 + 7 * (offsets.day - 40)));

  await signIn(page, "kunde");
  await gotoChecked(page, "/heim");
  await expect(page.getByRole("heading", { name: "Dienstplanung" })).toBeVisible();
  if (await page.getByTestId("heim-empty").isVisible()) {
    await clickAndSettle(page, page.getByTestId("heim-load-example"));
    await expect(page.getByTestId("heim-message")).toHaveText("Beispieldaten geladen (synthetisch).");
  }
  await fillMissingPlanningInputs(page);

  const draft = page.getByTestId("heim-draft");
  for (let tries = 0; ; tries++) {
    await gotoChecked(page, `/heim?ansicht=woche&datum=${week}`);
    await clickAndSettle(page, page.getByTestId("heim-draft-start"));
    await expect(draft.getByTestId("heim-draft-summary")).toHaveText(/^\d+ Dienste? vorgeschlagen · /);
    if ((await draft.getByTestId("heim-draft-row").count()) > 0) break;
    expect(tries, "staging-smoke path 7: nothing to propose in 8 weeks in a row").toBeLessThan(8);
    week = addDays(week, 7);
  }
  await expect(draft.getByTestId("heim-draft-mark")).toContainText("Optimierung (feste Regeln)");
  await expect(draft.getByTestId("heim-draft-mark")).toContainText("Arbeitszeitgesetz nicht abschliessend geprüft");
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);

  const shown: Array<{ date: string; station: string; shift: string; person: string }> = [];
  for (const day of await draft.getByTestId("heim-draft-day").all()) {
    const date = (await day.getAttribute("data-date")) as string;
    for (const r of await day.getByTestId("heim-draft-row").all()) {
      const person = (await r.getAttribute("data-person")) as string;
      shown.push({ date, station: (await r.getAttribute("data-station")) as string, shift: (await r.getAttribute("data-shift")) as string, person });
    }
  }
  const n = shown.length;
  await clickAndSettle(page, draft.getByTestId("heim-draft-apply"));
  await expect(page.getByTestId("heim-message")).toHaveText(`Vorschlag übernommen: ${n} ${n === 1 ? "Dienst" : "Dienste"} eingeteilt.`);
  const cellOf = (s: { date: string; station: string; shift: string }) => shiftCell(page, s.date, s.station, s.shift);
  // HEIM-VIEWS: one opened shift per cell, every shown person of that cell checked in it.
  const byCell = new Map<string, typeof shown>();
  for (const s of shown) byCell.set(`${s.date}|${s.station}|${s.shift}`, [...(byCell.get(`${s.date}|${s.station}|${s.shift}`) ?? []), s]);
  for (const rows of byCell.values()) {
    await openShift(page, rows[0].date, rows[0].station, rows[0].shift);
    for (const s of rows) await expect(cellOf(s).getByTestId("heim-assigned").filter({ hasText: s.person })).toHaveCount(1);
  }

  // A remaining gap as an external order: prepared, checked on its review screen, discarded (nothing is sent).
  await gotoChecked(page, `/heim?ansicht=woche&datum=${week}`);
  const gapBox = page.locator('[data-testid="heim-week-cell"][data-status="gap"]:not([data-order])').first();
  await expect(gapBox).toBeVisible();
  await clickAndSettle(page, gapBox);
  await expect(page.getByTestId("heim-shift-panel")).toBeVisible();
  await clickAndSettle(page, page.getByTestId("heim-shift-panel").getByTestId("heim-prepare-order"));
  await expect(page.getByTestId("heim-message")).toHaveText("Auftrag vorbereitet, noch nicht gesendet. Bitte prüfen und senden.");
  await clickAndSettle(page, page.getByTestId("heim-order-discard"));
  await expect(page.getByTestId("heim-message")).toHaveText("Entwurf verworfen. Die Lücke bleibt.");

  // Clean up: every row the take-over saved, removed in the week; then the same week proposes the same count again.
  // Each removal: its own server-action response, the message, and the person gone from exactly that cell, before the
  // next click (from the second removal on, the message alone is already on screen from the previous one).
  for (const rows of byCell.values()) {
    await openShift(page, rows[0].date, rows[0].station, rows[0].shift);
    for (const s of rows) {
      const chip = cellOf(s).getByTestId("heim-assigned").filter({ hasText: s.person });
      await submitAndWait(page, chip.getByRole("button", { name: `${s.person} entfernen` }));
      await expect(page.getByTestId("heim-message")).toHaveText("Aus dem Dienst entfernt.");
      await expect(chip).toHaveCount(0);
    }
  }
  await gotoChecked(page, `/heim?ansicht=woche&datum=${week}`);
  await clickAndSettle(page, page.getByTestId("heim-draft-start"));
  await expect(draft.getByTestId("heim-draft-summary")).toHaveText(new RegExp(`^${n} Dienste? vorgeschlagen · `));
});

// HD-3s path 8 / HD-3s-F2 path 9: the home's one synthetic split shift type «GS» 07:00–11:30 und 16:00–20:00 with the
// minimum staffing 1 on its first station («Beispielwert des Heims»), created once through the forms on /heim and never
// changed afterwards. Shared, so path 9 does not depend on path 8 having run first.
async function ensureSplitType(page: Page, CODE: string, TIMES: string) {
  await gotoChecked(page, "/heim?ansicht=einstellungen");
  const type = page.locator(`[data-testid="heim-shift-type"][data-code="${CODE}"]`);
  if ((await type.count()) === 0) {
    const f = page.getByTestId("heim-split-form");
    await f.getByTestId("heim-split-code").fill(CODE);
    await f.getByTestId("heim-split-label").fill("Geteilt");
    await f.getByTestId("heim-split-b1-starts").fill("07:00");
    await f.getByTestId("heim-split-b1-ends").fill("11:30");
    await f.getByTestId("heim-split-b2-starts").fill("16:00");
    await f.getByTestId("heim-split-b2-ends").fill("20:00");
    await submitAndWait(page, f.getByTestId("heim-split-save"));
    await expect(page.getByTestId("heim-message")).toHaveText("Geteilter Dienst gespeichert: ein Arbeitstag mit zwei Blöcken.");
  }
  await expect(type.getByTestId("heim-shift-times")).toHaveText(TIMES);
  await expect(type.getByTestId("heim-shift-class-now")).toHaveText("Klasse: Geteilt");
  const rule = page.locator(`[data-testid="heim-rule-form"][data-shift="${CODE}"]`).first();
  if ((await rule.textContent())?.includes("keine Vorgabe")) {
    await rule.locator('input[name="total"]').fill("1");
    await submitAndWait(page, rule.getByRole("button", { name: "Speichern" }));
    await expect(page.getByTestId("heim-message")).toHaveText("Vorgabe gespeichert.");
  }
}

// Path 8 (HD-3s, brief HD-3s.md acceptance «geteilte Dienstart anlegen → Plan vorschlagen → übernehmen → Woche zeigt
// einen Arbeitstag mit zwei Zeiten»): the home keeps one synthetic split shift type «GS» 07:00–11:30 und 16:00–20:00
// with the minimum staffing 1 on its first station («Beispielwert des Heims»); the run creates both once, through the
// forms on /heim, and never changes them afterwards (same times: the type stays usable while planned). Then it asks for
// a plan of a week of its own (600 days and more ahead, offset by the run number; paths 4 to 7 use 120 to 400+ days),
// takes it over, reads one working day with two times in the week, and removes every saved row again, so staging keeps no
// plan row of the run. Known limit (HD-3s ready report): the eight example persons are fully used by the example's early,
// late and night rules, and a split shift (07:00–20:00) overlaps early and late, so the draft may leave every split
// cell a gap with its reason (fail closed, correct); then the path checks that gap line with both times instead of a
// person. The e2e spec (tests/e2e/hd3s-split-shift.spec.ts) proves the take-over of a split row on a home with capacity.
// Fixed, checkable rules, no AI.
test("path 8: the home plans a split shift (two blocks), takes it over, the week shows two times, then removes the plan (390 px)", async ({ page }) => {
  // HEIM-VIEWS: each shift is opened before it is read or changed (one more page load per shift than before).
  test.setTimeout(600_000);
  await page.setViewportSize({ width: 390, height: 900 });
  const CODE = "GS";
  const TIMES = "07:00–11:30 und 16:00–20:00";
  let week = weekStart(zurichDay(Date.now(), 600 + 7 * (offsets.day - 40)));

  await signIn(page, "kunde");
  await gotoChecked(page, "/heim");
  await expect(page.getByRole("heading", { name: "Dienstplanung" })).toBeVisible();
  if (await page.getByTestId("heim-empty").isVisible()) {
    await clickAndSettle(page, page.getByTestId("heim-load-example"));
    await expect(page.getByTestId("heim-message")).toHaveText("Beispieldaten geladen (synthetisch).");
  }
  await fillMissingPlanningInputs(page);

  await ensureSplitType(page, CODE, TIMES);

  const draft = page.getByTestId("heim-draft");
  const splitLines = draft.locator(`[data-testid="heim-draft-row"][data-shift="${CODE}"], [data-testid="heim-draft-gap"][data-shift="${CODE}"]`);
  for (let tries = 0; ; tries++) {
    await gotoChecked(page, `/heim?ansicht=woche&datum=${week}`);
    await clickAndSettle(page, page.getByTestId("heim-draft-start"));
    await expect(draft.getByTestId("heim-draft-summary")).toHaveText(/^\d+ Dienste? vorgeschlagen · /);
    if ((await draft.getByTestId("heim-draft-row").count()) > 0) break;
    expect(tries, "staging-smoke path 8: nothing to propose in 8 weeks in a row").toBeLessThan(8);
    week = addDays(week, 7);
  }
  // Every day of the week has the split cell (minimum 1): as a new row or as a gap with its reason, both with two times.
  expect(await splitLines.count()).toBeGreaterThan(0);
  for (const line of await splitLines.all()) await expect(line).toContainText(TIMES);
  const shown: Array<{ date: string; station: string; shift: string; person: string }> = [];
  for (const day of await draft.getByTestId("heim-draft-day").all()) {
    const date = (await day.getAttribute("data-date")) as string;
    for (const r of await day.getByTestId("heim-draft-row").all()) {
      const person = (await r.getAttribute("data-person")) as string;
      shown.push({ date, station: (await r.getAttribute("data-station")) as string, shift: (await r.getAttribute("data-shift")) as string, person });
    }
  }
  const n = shown.length;
  await clickAndSettle(page, draft.getByTestId("heim-draft-apply"));
  await expect(page.getByTestId("heim-message")).toHaveText(`Vorschlag übernommen: ${n} ${n === 1 ? "Dienst" : "Dienste"} eingeteilt.`);
  const cellOf = (s: { date: string; station: string; shift: string }) => shiftCell(page, s.date, s.station, s.shift);
  const byCell = new Map<string, typeof shown>();
  for (const s of shown) byCell.set(`${s.date}|${s.station}|${s.shift}`, [...(byCell.get(`${s.date}|${s.station}|${s.shift}`) ?? []), s]);
  for (const rows of byCell.values()) {
    await openShift(page, rows[0].date, rows[0].station, rows[0].shift);
    for (const s of rows) await expect(cellOf(s).getByTestId("heim-assigned").filter({ hasText: s.person })).toHaveCount(1);
  }
  // HEIM-VIEWS: the week shows the split shift as one row with both blocks (one working day, two times), and an opened
  // split shift names both blocks.
  await gotoChecked(page, `/heim?ansicht=woche&datum=${week}`);
  const splitRow = page.locator(`[data-testid="heim-week-shift"][data-shift="${CODE}"]`);
  await expect(splitRow).toHaveCount(1);
  await expect(splitRow).toContainText("Geteilt");
  await expect(splitRow).toContainText(TIMES);
  const splitBox = page.locator(`[data-testid="heim-week-cell"][data-shift="${CODE}"]`).first();
  await clickAndSettle(page, splitBox);
  await expect(page.getByTestId("heim-shift-panel").getByTestId("heim-cell-times")).toHaveText(`Geteilt ${TIMES}`);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);

  // Clean up: every row the take-over saved (as path 7), one opened shift per cell.
  for (const rows of byCell.values()) {
    await openShift(page, rows[0].date, rows[0].station, rows[0].shift);
    for (const s of rows) {
      const chip = cellOf(s).getByTestId("heim-assigned").filter({ hasText: s.person });
      await submitAndWait(page, chip.getByRole("button", { name: `${s.person} entfernen` }));
      await expect(page.getByTestId("heim-message")).toHaveText("Aus dem Dienst entfernt.");
      await expect(chip).toHaveCount(0);
    }
  }
});

// Path 9 (HD-3s-F2, brief HD-3s-F2.md criterion «staging-smoke»): the home orders the gap of its split shift «GS» as ONE
// external order with both blocks → the Basel nurse's offer card names both blocks → she takes it for herself → her
// /field day shows two cards, each naming its block and both blocks → the home's week reads «Gedeckt» for the cell.
// A taken order stays on staging (no withdraw after a take), so the path uses weeks of its own, 900 days and more ahead
// (offset by the run number; paths 4 to 8 reach at most about 860 days), and a day on which the client has no order (the
// nurse must be free). Fixed, checkable rules, no AI. Synthetic demo accounts only.
test("path 9: the home orders a split gap as one order, the nurse takes it, /field shows two block cards (390 px)", async ({ page }) => {
  // HEIM-VIEWS: the gap is searched per station (one page per station and week).
  test.setTimeout(600_000);
  await page.setViewportSize({ width: 390, height: 900 });
  const CODE = "GS";
  const TIMES = "07:00–11:30 und 16:00–20:00";
  const BOTH = "07:00 – 11:30 und 16:00 – 20:00";
  await signIn(page, "kunde");
  await gotoChecked(page, "/heim");
  await expect(page.getByRole("heading", { name: "Dienstplanung" })).toBeVisible();
  if (await page.getByTestId("heim-empty").isVisible()) {
    await clickAndSettle(page, page.getByTestId("heim-load-example"));
    await expect(page.getByTestId("heim-message")).toHaveText("Beispieldaten geladen (synthetisch).");
  }
  await ensureSplitType(page, CODE, TIMES);
  // ORDER-CAP OC6 path (C1): the used days of exactly the weeks the loop may search (PATH5_MAX_WEEKS weeks), never the
  // whole list. FIELD-57014c-C3 (C3-a + C3-b, PO option A; design note §7): as path 5, one split-gap order per
  // GAP_ORDER_CYCLE_DAYS from the anchor day + 7, on anchor days two days apart from path 5's (any client order excludes
  // a day, so paths 5 and 9 never share one). «created» on the anchor's first run, «re-read» on every later run.
  const readDays = clientOrderDays(page);
  const { anchor, fromOffset } = gapOrderAnchor(Date.now(), PATH9_ANCHOR_RESIDUE);
  const fromDay = zurichDay(Date.now(), fromOffset);
  let week = weekStart(fromDay);
  // READ-COST-3 scope 1 (Q10 (ii)): a new order only on a day up to +SMOKE_CREATE_WINDOW_DAYS; an order already there is re-read wherever it lies.
  const lastDay = zurichDay(Date.now(), SMOKE_CREATE_WINDOW_DAYS);
  const inWindow = (cells: GapCell[]) => cells.filter((c) => c.order || c.date <= lastDay);
  const used = await readDays(week, addDays(weekStart(lastDay), 7));
  const residue: OrderResidue = { created: 0 };
  orderResidue.set(9, residue);
  let target: ReturnType<typeof gapOrderTarget> = null;
  let station: string | null = null;
  for (let tries = 0; ; tries++) {
    // HEIM-VIEWS: the station week of each station; every GS box (a gap, or a box with an order mark; only the rule's
    // station has the gap; e2e 140274278408).
    await gotoChecked(page, `/heim?ansicht=woche&datum=${week}`);
    const stations = await stationChoices(page);
    for (const name of stations) {
      await openStationWeek(page, week, name);
      const cells: GapCell[] = await page.locator(`[data-testid="heim-week-cell"][data-station="${name}"][data-shift="${CODE}"]`)
        .evaluateAll((els) => els.map((e) => ({ date: e.getAttribute("data-date") ?? "", status: e.getAttribute("data-status") ?? "", order: e.getAttribute("data-order") })));
      target = gapOrderTarget(inWindow(cells), used, fromDay);
      if (target) { station = name; break; }
    }
    if (target) break;
    expect(tries, `staging-smoke path 9: no ${CODE} gap free of client orders in ${PATH5_MAX_WEEKS} weeks`).toBeLessThan(PATH5_MAX_WEEKS - 1);
    week = addDays(week, 7);
    if (week > lastDay) throw new Error(`staging-smoke path 9: READ-COST-3: no ${CODE} gap free of client orders up to +${SMOKE_CREATE_WINDOW_DAYS} (${lastDay}); nothing is ordered`);
  }
  const day = target.date;
  const at = station!;
  const cellOf = () => shiftCell(page, day, at, CODE);
  const when = `${deDate(day)} 07:00`;
  console.log(`[smoke-action] path 9: ${target.mode} ${day} ${at} ${CODE} (anchor ${anchor}, from +${fromOffset}; run at ${zurichWallNow()} Zurich)`);
  if (target.mode === "created") {
    assertCreateWithinWindow(Date.now(), day, 9);
    await openShift(page, day, at, CODE);
    await expect(cellOf()).toHaveCount(1);
    await expect(cellOf().getByTestId("heim-split-no-order")).toHaveCount(0);
    await clickAndSettle(page, cellOf().getByTestId("heim-prepare-order"));
    await expect(page.getByTestId("heim-message")).toHaveText("Auftrag vorbereitet, noch nicht gesendet. Bitte prüfen und senden.");
    const review = page.getByTestId("heim-order-review");
    await expect(review.getByTestId("heim-order-review-shift")).toContainText(TIMES);
    const postcode = review.getByTestId("heim-order-postcode");
    if ((await postcode.inputValue()) === "") await postcode.selectOption("4051");
    const grade = review.getByTestId("heim-order-grade");
    if ((await grade.count()) > 0) await grade.selectOption("nurse_hf_fh");
    for (const box of await review.getByTestId("heim-order-tag").all()) if (await box.isChecked()) await box.uncheck();
    await review.locator('[data-testid="heim-order-tag"][value="C1"]').check();
    await clickAndSettle(page, review.getByTestId("heim-order-check"));
    // UXR-269: «Senden» only on the checked screen (redirect with geprueft=1); with the tags prefilled by an earlier
    // order a summary is already shown before «Prüfen» (e2e 140278327659: «Geändert nach dem Prüfen»).
    await waitForURLChecked(page, /[?&]geprueft=1/);
    await expect(review.getByTestId("heim-order-prefill-hint")).toHaveCount(0);
    await expect(review.getByTestId("heim-order-send-summary")).toHaveText(/Tätigkeiten: C1 · [^,]*$/);
    await expect(review.getByTestId("heim-order-sentence")).toContainText(`${BOTH} (8 Std. 30 Min.)`);
    residue.created = 1;
    residue.kept = { count: 1, reason: "sent" };
    await clickAndSettle(page, review.getByTestId("heim-order-send"));
    await expect(page.getByTestId("heim-message")).toHaveText("Auftrag gesendet: Angebot an alle passenden Teams gleichzeitig.");
    await openShift(page, day, at, CODE);
    await expect(cellOf().getByTestId("heim-cell-order")).toHaveAttribute("data-code", "A");

    await signIn(page, "pflegeBs");
    await gotoChecked(page, "/team");
    await expect(page.getByTestId("shift-offer-card").filter({ hasText: when }).last().getByTestId("shift-offer-sentence"))
      .toContainText(`${BOTH} (8 Std. 30 Min.)`);
    await takeAsHerself(page, when);
    residue.kept = { count: 1, reason: "covered" };
  } else {
    // Re-read (as path 5): «A» is taken now and named, «G» is read with her «Übernommen» card, anything else fails named.
    if (target.code !== "A" && target.code !== "G") {
      throw new Error(`staging-smoke path 9: C3-b: the anchor's order on ${day} reads «${target.code}», neither sent («A») nor covered («G»); nothing is ordered`);
    }
    await signIn(page, "pflegeBs");
    await gotoChecked(page, "/team");
    await expect(page.getByTestId("shift-offer-card").filter({ hasText: when }).last().getByTestId("shift-offer-sentence"))
      .toContainText(`${BOTH} (8 Std. 30 Min.)`);
    await reReadOwnTake(page, when, "path 9");
  }
  await gotoChecked(page, `/field?datum=${day}`);
  // R6 fix (staging-smoke 46780992723): a take of an earlier run on the same day, ended when the R6 maintenance withdrew
  // its order, still shows as «Nicht mehr deine Schicht» by design; only this run's active cards are counted (one each).
  const activeCard = (name: RegExp) => page.getByRole("article", { name })
    .filter({ hasNot: page.getByTestId("visit-status").filter({ hasText: TAKE_ENDED_STATUS }) });
  const block1 = activeCard(/07:00 – 11:30/);
  const block2 = activeCard(/16:00 – 20:00/);
  await expect(block1).toHaveCount(1);
  await expect(block2).toHaveCount(1);
  await expect(block1.getByTestId("take-blocks")).toHaveText(`Teil 1 von 2 · Geteilter Dienst ${BOTH}`);
  await expect(block2.getByTestId("take-blocks")).toHaveText(`Teil 2 von 2 · Geteilter Dienst ${BOTH}`);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);

  await signIn(page, "kunde");
  await openShift(page, day, at, CODE);
  await expect(cellOf().getByTestId("heim-cell-order")).toHaveAttribute("data-code", "G");
});

// HD-3a-F3 path 11 (brief docs/agents/briefs/HD-3a-F3.md, migration 0189; FE-099 (2)): the home lead enters a monthly
// target for one synthetic person of Testheim Rhein, reads Soll · geplant · Rest from the database, then removes it again
// with the explicit choice «kein Monatssoll». A month about 13 months ahead (no other path plans there); a run that failed
// before its clean-up left a target behind: the path removes it first. Nothing else is written.
test("path 11: the home enters a monthly target for a person, reads Soll, geplant and Rest, then removes it (390 px)", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 900 });
  const month = monthStart(zurichDay(Date.now(), 400));
  await signIn(page, "kunde");
  await gotoChecked(page, "/heim");
  await expect(page.getByRole("heading", { name: "Dienstplanung" })).toBeVisible();
  if (await page.getByTestId("heim-empty").isVisible()) {
    await clickAndSettle(page, page.getByTestId("heim-load-example"));
    await expect(page.getByTestId("heim-message")).toHaveText("Beispieldaten geladen (synthetisch).");
  }
  await gotoChecked(page, `/heim?ansicht=personal&datum=${month}`);
  await page.getByTestId("heim-staff-link").first().click();
  await openPersonEdit(page);
  const box = page.getByTestId("heim-person-month-target-box");
  await expect(box.getByTestId("heim-month-target-form"), "path 11 needs the home lead account (lead only)").toBeVisible();
  const remove = async () => {
    await box.getByTestId("heim-month-target-input").fill("");
    await box.getByTestId("heim-month-target-none-choice").check();
    await submitAndWait(page, box.getByTestId("heim-month-target-save"));
    await expect(page.getByTestId("heim-message")).toHaveText(
      "Monatssoll entfernt. Für diesen Monat gilt wieder das Wochenbudget (Pensum × Wochensoll).");
  };
  if (await box.getByTestId("heim-month-target-numbers").isVisible()) await remove();
  await expect(box.getByTestId("heim-month-target-none")).toContainText("kein Monatssoll: Wochenbudget gilt");

  await box.getByTestId("heim-month-target-value").check();
  await box.getByTestId("heim-month-target-input").fill("40");
  await submitAndWait(page, box.getByTestId("heim-month-target-save"));
  await expect(page.getByTestId("heim-message")).toHaveText("Monatssoll gespeichert. Für diesen Monat gilt es statt des Wochenbudgets.");
  await expect(box.getByTestId("heim-month-target-numbers")).toHaveText(/^Soll 40 h · geplant \d+(,\d{1,2})? h · Rest -?\d+(,\d{1,2})? h$/);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);

  await remove();
  await expect(box.getByTestId("heim-month-target-none")).toContainText("kein Monatssoll: Wochenbudget gilt");
});

// HD-PEN-HAND-F1-F1 path 12 (brief docs/agents/briefs/HD-PEN-HAND-F1-F1.md, staging choice A, PO amendment 2026-11-28
// 23:45; closes STG-PH-1 for the HD-PEN-HAND family): the home lead assigns a person without Pensum, follows «Pensum
// eintragen» from the warning box, saves a refused value (the assignment stays open), saves a valid one and assigns
// with «Jetzt einteilen». A dedicated synthetic person of Testheim Rhein, created once through the app, never one of the
// example persons; a week about 15 months ahead that no other path uses. It cleans up at both ends, so a crashed run
// leaves nothing that the next run or the proposer sees: at the start it reactivates her, resets her Pensum and removes
// her assignment of the test week; at the end it removes the assignment, resets the Pensum and sets her inactive.
// Needs the home's Wochensoll (path 7 fills it when «nicht eingetragen»). HD-PEN-HAND-F1-F2 extends it: the gap line
// names the week with its ISO year (UXR-326 (b)), and after the refused value she saves a Monatssoll from the box and
// removes it again; each statement appears once (UXR-325). Her Monatssoll of that month is removed at both ends too.
test("path 12: a person without Pensum: warning, «Pensum eintragen», refused value keeps it, valid value, «Jetzt einteilen» (390 px)", async ({ page }) => {
  test.setTimeout(240_000);
  await page.setViewportSize({ width: 390, height: 900 });
  const NAME = "Smoke Pensum (synthetisch)";
  const wed = addDays(weekStart(zurichDay(Date.now(), 470)), 2);
  // HEIM-VIEWS: the opened shift (openShift opens it; a write returns to it).
  const cellOf = () => shiftCell(page, wed, "Rhein 1", "F");
  const mine = () => cellOf().getByTestId("heim-assigned").filter({ hasText: NAME });
  const box = () => page.getByTestId("heim-rule-warning");
  const sideScroll = () => page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);

  await signIn(page, "kunde");
  await gotoChecked(page, "/heim");
  await expect(page.getByRole("heading", { name: "Dienstplanung" })).toBeVisible();
  if (await page.getByTestId("heim-empty").isVisible()) {
    await clickAndSettle(page, page.getByTestId("heim-load-example"));
    await expect(page.getByTestId("heim-message")).toHaveText("Beispieldaten geladen (synthetisch).");
  }
  const openPerson = async () => {
    await gotoChecked(page, `/heim?ansicht=personal&datum=${wed}`);
    await page.getByTestId("heim-staff-link").filter({ hasText: NAME }).first().click();
    await expect(page.getByTestId("heim-person")).toBeVisible();
    await openPersonEdit(page);
  };
  const resetPensum = async () => {
    const form = page.getByTestId("heim-staff-planning-form");
    if (await form.getByTestId("heim-staff-planning-now").textContent().then((t) => t?.includes("Pensum nicht eingetragen"))) return;
    await form.getByTestId("heim-staff-pensum").fill("");
    await form.getByTestId("heim-staff-pensum-none").check();
    await submitAndWait(page, form.getByTestId("heim-staff-planning-save"));
    await expect(page.getByTestId("heim-message")).toHaveText("Pensum und Schichtmodell gespeichert.");
  };
  // HD-PEN-HAND-F1-F2: the step «Monatssoll entfernen» saves a monthly target for her month; a crashed run may leave it.
  const resetMonthTarget = async () => {
    const mt = page.getByTestId("heim-person-month-target-box");
    if (!(await mt.getByTestId("heim-month-target-numbers").isVisible())) return;
    await mt.getByTestId("heim-month-target-input").fill("");
    await mt.getByTestId("heim-month-target-none-choice").check();
    await submitAndWait(page, mt.getByTestId("heim-month-target-save"));
    await expect(page.getByTestId("heim-message")).toHaveText(messageText("monthly_target_removed")!.text);
  };
  const removeMine = async () => {
    await openShift(page, wed, "Rhein 1", "F");
    await expect(cellOf()).toBeVisible();
    while ((await mine().count()) > 0) {
      await submitAndWait(page, mine().first().getByRole("button", { name: /entfernen/ }));
      await expect(page.getByTestId("heim-message")).toHaveText("Aus dem Dienst entfernt.");
    }
  };

  // Clean start: the person exists (created once through the app), is active, has no Pensum and no shift in the week.
  await gotoChecked(page, `/heim?ansicht=personal&datum=${wed}`);
  if ((await page.getByTestId("heim-staff-link").filter({ hasText: NAME }).count()) === 0) {
    const add = page.getByTestId("heim-add-staff");
    await add.getByLabel("Name (synthetisch)").fill(NAME);
    await add.getByLabel("Stufe").selectOption({ label: "FaGe" });
    await submitAndWait(page, add.getByRole("button", { name: "Hinzufügen" }));
  }
  await openPerson();
  const reactivate = page.getByRole("button", { name: "Wieder aktiv" });
  if (await reactivate.isVisible()) {
    await submitAndWait(page, reactivate);
    await openPerson();
  }
  await expect(page.getByRole("button", { name: "Nicht mehr aktiv" }), "path 12: the person must be active").toBeVisible();
  await resetPensum();
  await openPerson();
  await resetMonthTarget();
  await removeMine();

  // CGR-293 (a): the week is named by its KW (never «in dieser Woche» for a future week). HD-PEN-HAND-F1-F2 UXR-326 (b):
  // the week is about 15 months ahead, so always in another ISO year: «in KW n/JJJJ».
  expect(isoWeekYear(wed)).not.toBe(isoWeekYear(zurichDay()));
  await expect(page.getByTestId("heim-week-gaps")).toContainText(`in KW ${isoWeek(wed)}/${isoWeekYear(wed)}.`);
  await expect(page.getByTestId("heim-week-gaps")).not.toContainText("in dieser Woche");
  // HD-TXT-F1 (`uxa` UXR-328): the week title carries the same ISO year («KW n/JJJJ · …»).
  await expect(page.getByTestId("heim-period")).toContainText(`KW ${isoWeek(wed)}/${isoWeekYear(wed)} · `);

  // The warning: nothing saved, the cause is the missing Pensum only.
  await cellOf().getByTestId("heim-assign-select").selectOption({ label: `${NAME} (FaGe)` });
  await submitAndWait(page, cellOf().getByTestId("heim-assign"));
  await expect(box().getByTestId("heim-rule-warning-state")).toHaveText("Noch nicht eingeteilt.");
  await expect(box().getByTestId("heim-rule-hours-unknown"), "path 12 needs the home's Wochensoll (path 7)").toContainText("kein Monatssoll und kein Pensum eingetragen");
  await expect(mine()).toHaveCount(0);
  expect(await sideScroll()).toBeLessThanOrEqual(0);

  // «Pensum eintragen» → a refused value: the message, and the assignment stays open (CGR-293 (b)).
  await clickAndSettle(page, box().getByTestId("heim-rule-next-pensum"));
  await expect(page).toHaveURL(/ansicht=personal/);
  const form = () => page.getByTestId("heim-staff-planning-form");
  await form().getByTestId("heim-staff-pensum-value").check();
  await form().getByTestId("heim-staff-pensum").fill("8,5");
  await submitAndWait(page, form().getByTestId("heim-staff-planning-save"));
  await expect(page.getByTestId("heim-message")).toHaveText(messageText("pensum_not_whole")!.text);
  await expect(page).toHaveURL(/warnung=/);
  await expect(box().getByTestId("heim-rule-not-saved")).toHaveText(WARNING_RETURN_TEXT.not_saved);

  // HD-PEN-HAND-F1-F2 UXR-325: «Monatssoll eintragen» from the box, save 40 h, then «Monatssoll entfernen»: the
  // assignment stays open, and page message plus box say «entfernt» once and «erneut» once.
  await clickAndSettle(page, box().getByTestId("heim-rule-next-month_target"));
  const mt = () => page.getByTestId("heim-person-month-target-box");
  await mt().getByTestId("heim-month-target-value").check();
  await mt().getByTestId("heim-month-target-input").fill("40");
  await submitAndWait(page, mt().getByTestId("heim-month-target-save"));
  await expect(page.getByTestId("heim-message")).toHaveText(messageText("monthly_target_saved")!.text);
  await expect(box().getByTestId("heim-rule-returned")).toHaveText(WARNING_RETURN_TEXT.saved);
  await mt().getByTestId("heim-month-target-input").fill("");
  await mt().getByTestId("heim-month-target-none-choice").check();
  await submitAndWait(page, mt().getByTestId("heim-month-target-save"));
  await expect(page.getByTestId("heim-message")).toHaveText(messageText("monthly_target_removed")!.text);
  await expect(page).toHaveURL(/warnung=/);
  await expect(box().getByTestId("heim-rule-returned")).toHaveText(WARNING_RETURN_TEXT.removed);
  await expect(box().getByTestId("heim-rule-confirm")).toHaveCount(0);
  const shown = `${await page.getByTestId("heim-message").innerText()} ${await box().innerText()}`;
  expect(shown.match(/entfernt/g) ?? [], shown).toHaveLength(1);
  expect(shown.match(/erneut/g) ?? [], shown).toHaveLength(1);

  // A valid value → saved; the box says the warning can come again and offers «Jetzt einteilen» (no confirmation).
  await form().getByTestId("heim-staff-pensum-value").check();
  await form().getByTestId("heim-staff-pensum").fill("80");
  await submitAndWait(page, form().getByTestId("heim-staff-planning-save"));
  await expect(page.getByTestId("heim-message")).toHaveText("Pensum und Schichtmodell gespeichert.");
  await expect(box().getByTestId("heim-rule-returned")).toHaveText(WARNING_RETURN_TEXT.saved);
  await expect(box().getByTestId("heim-rule-again")).toHaveText(WARNING_RETURN_TEXT.again);
  await expect(box().getByTestId("heim-rule-confirm")).toHaveCount(0);
  expect(await sideScroll()).toBeLessThanOrEqual(0);
  await submitAndWait(page, box().getByTestId("heim-rule-assign-again"));
  await expect(page.getByTestId("heim-message")).toHaveText("Eingeteilt.");
  await expect(page.getByTestId("heim-rule-warning")).toHaveCount(0);
  await expect(mine()).toHaveCount(1);
  await expect(mine().getByTestId("heim-assigned-warning")).toHaveCount(0);

  // Clean end: assignment removed, Pensum reset, person inactive (the proposer and the count lines never see her).
  await removeMine();
  await openPerson();
  await resetPensum();
  await openPerson();
  await resetMonthTarget();
  await openPerson();
  await submitAndWait(page, page.getByRole("button", { name: "Nicht mehr aktiv" }));
  await openPerson();
  await expect(page.getByRole("button", { name: "Wieder aktiv" })).toBeVisible();
});

// Path 13 (HD-3b, brief HD-3b.md acceptance «Staging»; STAGING 3a): on the home of path 7, «Plan vorschlagen» stores the
// proposal (the URL carries only its id), a reload shows the same proposal, the home changes one row by hand (another
// person the rules allow there, else removes it), takes it over and reads «1 Zeile von Hand geändert.»; then it removes
// every row the take-over saved (as path 7), so staging keeps no plan row of the run. Weeks of its own, 900 days and more
// ahead, offset by the run number (paths 7 and 8 use 400 to about 860 days). Fixed, checkable rules plus mathematical
// optimization; no AI. Synthetic data only.
test("path 13: the home changes one row of a stored proposal by hand, takes it over, then removes the plan (390 px)", async ({ page }) => {
  // HEIM-VIEWS: each shift is opened before it is read or changed (one more page load per shift than before).
  test.setTimeout(600_000);
  await page.setViewportSize({ width: 390, height: 900 });
  let week = weekStart(zurichDay(Date.now(), 900 + 7 * (offsets.day - 40)));

  await signIn(page, "kunde");
  await gotoChecked(page, "/heim");
  await expect(page.getByRole("heading", { name: "Dienstplanung" })).toBeVisible();
  if (await page.getByTestId("heim-empty").isVisible()) {
    await clickAndSettle(page, page.getByTestId("heim-load-example"));
    await expect(page.getByTestId("heim-message")).toHaveText("Beispieldaten geladen (synthetisch).");
  }
  await fillMissingPlanningInputs(page);

  const draft = page.getByTestId("heim-draft");
  for (let tries = 0; ; tries++) {
    await gotoChecked(page, `/heim?ansicht=woche&datum=${week}`);
    await clickAndSettle(page, page.getByTestId("heim-draft-start"));
    await expect(page).toHaveURL(/vorschlag=[0-9a-f-]{36}/);
    await expect(draft.getByTestId("heim-draft-summary")).toHaveText(/^\d+ Dienste? vorgeschlagen · /);
    // STG-SMK-P13: a week counts only if the hand change of row 0 leaves a row to take over (fails closed after 8 weeks).
    const rowCount = await draft.getByTestId("heim-draft-row").count();
    const firstOptions = rowCount === 0 ? [] : await draft.getByTestId("heim-draft-row-select").first().locator("option")
      .evaluateAll((os) => os.map((o) => ({ value: (o as HTMLOptionElement).value, text: o.textContent ?? "" })));
    if (path13UsableProposal(rowCount, firstOptions)) break;
    if (rowCount > 0) console.log(`staging-smoke path 13: week ${week} skipped (${rowCount} row, row 0 offers no other person)`);
    expect(tries, "staging-smoke path 13: no proposal with a row left to take over after the hand change in 8 weeks in a row").toBeLessThan(8);
    week = addDays(week, 7);
  }
  await expect(draft.getByTestId("heim-draft-mark")).toContainText("Vorschlag laut App");
  // HD-3b-F1 (UXR-339, UXR-335, UXR-334): the time of the proposal, the primary action before the list, and a select
  // name with the day.
  await expect(draft.getByTestId("heim-draft-made")).toHaveText(/^Vorgeschlagen am (Mo|Di|Mi|Do|Fr|Sa|So) \d{1,2}\.\d{1,2}\., \d{2}:\d{2}\. /);
  await expect(draft.getByTestId("heim-draft-apply-top")).toBeVisible();
  await expect(draft.getByTestId("heim-draft-row-select").first()).toHaveAttribute("aria-label", /^Person für (Mo|Di|Mi|Do|Fr|Sa|So) \d/);
  const read = async () => {
    const out: Array<{ date: string; station: string; shift: string; person: string }> = [];
    for (const day of await draft.getByTestId("heim-draft-day").all()) {
      const date = (await day.getAttribute("data-date")) as string;
      for (const r of await day.getByTestId("heim-draft-row").all()) {
        const person = (await r.getAttribute("data-person")) as string;
        out.push({ date, station: (await r.getAttribute("data-station")) as string, shift: (await r.getAttribute("data-shift")) as string, person });
      }
    }
    return out;
  };
  const shown = await read();
  // Stored, not computed again: the reload shows the same rows.
  await reloadChecked(page);
  expect(await read()).toEqual(shown);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);

  const select = draft.getByTestId("heim-draft-row-select").first();
  const options = await select.locator("option").evaluateAll((os) => os.map((o) => ({ value: (o as HTMLOptionElement).value, text: o.textContent ?? "" })));
  const other = options.slice(1).find((o) => o.value !== "");
  await select.selectOption(other ? other.value : "");
  await submitAndWait(page, draft.getByTestId("heim-draft-apply"));
  await expect(page.getByTestId("heim-message")).toHaveText(/^Vorschlag (teilweise )?übernommen: \d+ Dienste? eingeteilt/);
  await expect(page.getByTestId("heim-hand-changes")).toHaveText(/^1 Zeile von Hand geändert\./);

  // Clean up: every row now in the plan that the take-over saved (the changed first row with its new person, if saved).
  const cellOf = (s: { date: string; station: string; shift: string }) => shiftCell(page, s.date, s.station, s.shift);
  const saved = [...shown.slice(1)];
  if (other) saved.push({ ...shown[0], person: other.text.replace(/\s*\([^)]*\)\s*$/, "").trim() });
  await openShift(page, shown[0].date, shown[0].station, shown[0].shift);
  await expect(cellOf(shown[0]).getByTestId("heim-assigned").filter({ hasText: shown[0].person })).toHaveCount(0);
  // HEIM-VIEWS: one opened shift per cell, every saved person of that cell removed in it.
  const byCell = new Map<string, typeof saved>();
  for (const s of saved) byCell.set(`${s.date}|${s.station}|${s.shift}`, [...(byCell.get(`${s.date}|${s.station}|${s.shift}`) ?? []), s]);
  for (const rows of byCell.values()) {
    await openShift(page, rows[0].date, rows[0].station, rows[0].shift);
    for (const s of rows) {
      const chip = cellOf(s).getByTestId("heim-assigned").filter({ hasText: s.person });
      if ((await chip.count()) === 0) continue; // refused by the database (stays a gap): nothing to remove
      await submitAndWait(page, chip.getByRole("button", { name: `${s.person} entfernen` }));
      await expect(page.getByTestId("heim-message")).toHaveText("Aus dem Dienst entfernt.");
      await expect(chip).toHaveCount(0);
    }
  }
});

// Path 14 (HD-3c-0, brief docs/agents/briefs/HD-3c-0.md; ADR-239): the home writes a rule in its own words, confirms it in
// the existing form, marks a second note «nicht als Regel abbildbar», reads it in the week view's list «Der Plan beachtet
// diese Punkte nicht.» and deletes both notes. The confirmation re-writes a cell rule with exactly the values it already
// has, so the staffing of Testheim Rhein does not change. Named limit: the existing command clears the cell's example
// mark (`example = false`, values unchanged); the path prefers a cell that has no example mark, so at most one cell of
// staging ever loses it. Only what a person sees is asserted; no row of the run stays.
test("path 14: the home writes a rule in its own words, confirms it in the form, marks one not mappable, deletes both (390 px)", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 900 });
  const mark = `Smoke ${process.env.GITHUB_RUN_ID ?? Date.now()}`;
  await signIn(page, "kunde");
  await gotoChecked(page, "/heim");
  await expect(page.getByRole("heading", { name: "Dienstplanung" })).toBeVisible();
  if (await page.getByTestId("heim-empty").isVisible()) {
    await clickAndSettle(page, page.getByTestId("heim-load-example"));
    await expect(page.getByTestId("heim-message")).toHaveText("Beispieldaten geladen (synthetisch).");
  }
  await gotoChecked(page, "/heim?ansicht=einstellungen");
  // A cell that has a rule, without the example mark if there is one.
  const ruled = page.locator('[data-testid="heim-rule-form"][data-rule="yes"]');
  const plain = ruled.and(page.locator('[data-example="no"]'));
  const cell = (await plain.count()) > 0 ? plain.first() : ruled.first();
  await expect(cell).toBeVisible();
  const st = (await cell.getAttribute("data-station-id")) ?? "";
  const sh = (await cell.getAttribute("data-shift-id")) ?? "";
  const total = await cell.locator('input[name="total"]').inputValue();
  const count = await cell.locator('input[name="gradeCount"]').inputValue();
  const grade = await cell.locator('select[name="grade"]').inputValue();

  const add = async (text: string) => {
    const form = page.getByTestId("heim-note-add");
    await form.getByTestId("heim-note-text").fill(text);
    await submitAndWait(page, form.getByTestId("heim-note-save"));
    await expect(page.getByTestId("heim-message")).toHaveText(messageText("note_added")?.text ?? "");
    return page.getByTestId("heim-note").filter({ hasText: text });
  };
  const ruleNote = await add(`${mark} Regel wie im Formular`);
  await expect(ruleNote).toHaveAttribute("data-status", "draft");
  await expect(ruleNote).toContainText("Keine KI. Formular selbst ausfüllen.");
  const f = ruleNote.getByTestId("heim-note-staffing-form");
  await f.getByTestId("heim-note-station").selectOption(st);
  await f.getByTestId("heim-note-shift").selectOption(sh);
  await f.getByTestId("heim-note-total").fill(total);
  await f.getByTestId("heim-note-grade-count").fill(count);
  await f.getByTestId("heim-note-grade").selectOption(grade);
  await submitAndWait(page, f.getByTestId("heim-note-confirm-staffing"));
  await expect(page.getByTestId("heim-message")).toHaveText(messageText("note_confirmed")?.text ?? "");
  const confirmed = page.getByTestId("heim-note").filter({ hasText: `${mark} Regel wie im Formular` });
  await expect(confirmed).toHaveAttribute("data-status", "confirmed");
  await expect(confirmed.getByTestId("heim-note-state")).toHaveAttribute("data-effective", "yes");
  // The cell rule is unchanged.
  const after = page.locator(`[data-testid="heim-rule-form"][data-station-id="${st}"][data-shift-id="${sh}"]`);
  await expect(after.locator('input[name="total"]')).toHaveValue(total);

  const other = await add(`${mark} nicht abbildbar`);
  await submitAndWait(page, other.getByTestId("heim-note-mark"));
  await expect(page.getByTestId("heim-message")).toHaveText(messageText("note_marked")?.text ?? "");
  await gotoChecked(page, "/heim?ansicht=woche");
  const list = page.getByTestId("heim-not-considered");
  await expect(list).toContainText("Der Plan beachtet diese Punkte nicht.");
  await expect(list.getByTestId("heim-not-considered-item").filter({ hasText: `${mark} nicht abbildbar` })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);

  await gotoChecked(page, "/heim?ansicht=einstellungen");
  for (const t of [`${mark} Regel wie im Formular`, `${mark} nicht abbildbar`]) {
    await submitAndWait(page, page.getByTestId("heim-note").filter({ hasText: t }).getByTestId("heim-note-delete"));
    await expect(page.getByTestId("heim-message")).toHaveText(messageText("note_deleted")?.text ?? "");
    await expect(page.getByTestId("heim-note").filter({ hasText: t })).toHaveCount(0);
  }
});

// Path 15 (HD-3d-0, founder decision 2026-11-30, #1994 7278483686; ADR-240): the home records an absence, opens «Ersatz
// suchen» on the absent shift, picks the first checked option and the week shows the replacement instead of the absent
// person. Rhein 1 Spät in weeks of its own (offset 1200 days plus the run number; no other path plans there). Clean up:
// the absence and the replacement's shift are removed again, so staging keeps no plan row of the run (the audit events
// stay, append-only, as in every path).
test("path 15: the home records an absence, picks a checked replacement, the week shows it, then removes both (390 px)", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 900 });
  let day = addDays(weekStart(zurichDay(Date.now(), 1200 + 7 * (offsets.day - 40))), 2);
  // HEIM-VIEWS: the opened shift (openShift opens it; a write returns to it).
  const cellOf = () => shiftCell(page, day, "Rhein 1", "S");

  await signIn(page, "kunde");
  await gotoChecked(page, "/heim");
  await expect(page.getByRole("heading", { name: "Dienstplanung" })).toBeVisible();
  if (await page.getByTestId("heim-empty").isVisible()) {
    await clickAndSettle(page, page.getByTestId("heim-load-example"));
    await expect(page.getByTestId("heim-message")).toHaveText("Beispieldaten geladen (synthetisch).");
  }
  // A failed earlier run may have left a row in this cell: move on by one week (at most 8), as path 4.
  for (let tries = 0; ; tries++) {
    await openShift(page, day, "Rhein 1", "S");
    await expect(cellOf()).toBeVisible();
    if ((await cellOf().getByTestId("heim-assigned").count()) === 0) break;
    expect(tries, "staging-smoke path 15: Rhein 1 Spät is not empty in 8 weeks in a row").toBeLessThan(8);
    day = addDays(day, 7);
  }
  await cellOf().getByTestId("heim-assign-select").selectOption({ label: "Eva Fiktiv (HF)" });
  await submitAndWait(page, cellOf().getByTestId("heim-assign"));
  await expect(page.getByTestId("heim-message")).toHaveText("Eingeteilt.");

  await gotoChecked(page, `/heim?ansicht=personal&datum=${day}`);
  await selectPerson(page, "Eva Fiktiv");
  const absence = page.getByTestId("heim-absence-form");
  await absence.getByLabel("Abwesend von").fill(day);
  await absence.getByLabel("bis").fill(day);
  await submitAndWait(page, absence.getByRole("button", { name: "Abwesenheit erfassen" }));
  await expect(page.getByTestId("heim-message")).toHaveText("Abwesenheit erfasst. Betroffene Dienste zeigen jetzt die Lücke.");

  await openShift(page, day, "Rhein 1", "S");
  await clickAndSettle(page, cellOf().getByTestId("heim-assigned").filter({ hasText: "Eva Fiktiv" }).getByTestId("heim-find-replacement"));
  const view = page.getByTestId("heim-replacement");
  await expect(view.getByTestId("heim-replacement-head")).toContainText("Ersatz für Eva Fiktiv · Spät");
  await expect(view).toContainText("Feste Regeln, keine KI.");
  const first = view.getByTestId("heim-replacement-option").first();
  await expect(first.getByTestId("heim-replacement-reason")).toContainText("Std. in dieser Woche geplant");
  const name = ((await first.locator("p").first().textContent()) ?? "").replace(/^Option 1: /, "").trim();
  expect(name, "staging-smoke path 15: no in-house option").not.toBe("");
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
  await submitAndWait(page, first.getByTestId("heim-replacement-apply"));
  await expect(page.getByTestId("heim-message")).toHaveText(messageText("replaced")?.text ?? "");
  await expect(cellOf().getByTestId("heim-assigned").filter({ hasText: "Eva Fiktiv" })).toHaveCount(0);
  await expect(cellOf().getByTestId("heim-assigned").filter({ hasText: name })).toHaveCount(1);

  // Clean up: the replacement's shift and Eva's absence of this run's day.
  await submitAndWait(page, cellOf().getByTestId("heim-assigned").filter({ hasText: name }).getByRole("button", { name: /entfernen/ }));
  await expect(page.getByTestId("heim-message")).toHaveText("Aus dem Dienst entfernt.");
  await expect(cellOf().getByTestId("heim-assigned")).toHaveCount(0);
  await gotoChecked(page, `/heim?ansicht=personal&datum=${day}`);
  await selectPerson(page, "Eva Fiktiv");
  await submitAndWait(page, page.getByTestId("heim-absences").locator("li").filter({ hasText: `Abwesend ${dayLabel(day)}` }).first()
    .getByRole("button", { name: "entfernen" }));
  await expect(page.getByTestId("heim-message")).toHaveText("Abwesenheit entfernt.");
});

// HD-3b-F-MONAT path 16: the home proposes a whole month from the month view; the proposal is stored (reload shows the
// same rows), grouped by day (days with a gap open), and the home goes back without taking it over (no assignment is
// written on staging; one stored proposal row stays, as in paths 7 and 13).
test("path 16: the home proposes a month, sees it stored and grouped by day, goes back without taking it over (390 px)", async ({ page }) => {
  test.setTimeout(300_000);
  await page.setViewportSize({ width: 390, height: 900 });
  const month = monthStart(zurichDay(Date.now(), 1300 + 7 * (offsets.day - 40)));

  await signIn(page, "kunde");
  await gotoChecked(page, "/heim");
  await expect(page.getByRole("heading", { name: "Dienstplanung" })).toBeVisible();
  if (await page.getByTestId("heim-empty").isVisible()) {
    await clickAndSettle(page, page.getByTestId("heim-load-example"));
    await expect(page.getByTestId("heim-message")).toHaveText("Beispieldaten geladen (synthetisch).");
  }
  await fillMissingPlanningInputs(page);

  await gotoChecked(page, `/heim?ansicht=monat&datum=${month}`);
  await clickAndSettle(page, page.getByTestId("heim-draft-start"));
  await expect(page).toHaveURL(/bereich=monat/);
  await expect(page).toHaveURL(/vorschlag=[0-9a-f-]{36}/);
  const draft = page.getByTestId("heim-draft");
  await expect(draft.getByTestId("heim-draft-summary")).toHaveText(/^\d+ Dienste? vorgeschlagen · /);
  await expect(draft.getByTestId("heim-draft-mark")).toContainText("Vorschlag laut App");
  const days = draft.getByTestId("heim-draft-day");
  expect(await days.count()).toBeGreaterThan(0);
  for (const day of await days.all()) {
    const hasGap = (await day.getByTestId("heim-draft-gap").count()) > 0;
    expect(await day.evaluate((d) => (d as HTMLDetailsElement).open)).toBe(hasGap);
  }
  const before = await draft.getByTestId("heim-draft-row").evaluateAll((rs) => rs.map((r) => `${r.getAttribute("data-station")}|${r.getAttribute("data-shift")}|${r.getAttribute("data-person")}`));
  await reloadChecked(page);
  expect(await draft.getByTestId("heim-draft-row").evaluateAll((rs) => rs.map((r) => `${r.getAttribute("data-station")}|${r.getAttribute("data-shift")}|${r.getAttribute("data-person")}`))).toEqual(before);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
  await clickAndSettle(page, draft.getByTestId("heim-draft-cancel"));
  await expect(page).toHaveURL(/ansicht=monat/);
});

// HD-3c-0-S1 path 17 (CGR-309): the plain «Mindestbesetzung» form asks before it lowers. The home enters one person less
// in a cell that has a rule, sees «bisher → neu» with nothing saved, and leaves with «Nicht senken». Nothing is written
// on staging (the cell keeps its rule).
test("path 17: the home lowers a minimum staffing in the form, is asked first, leaves without saving (390 px)", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 900 });
  await signIn(page, "kunde");
  await gotoChecked(page, "/heim");
  await expect(page.getByRole("heading", { name: "Dienstplanung" })).toBeVisible();
  if (await page.getByTestId("heim-empty").isVisible()) {
    await clickAndSettle(page, page.getByTestId("heim-load-example"));
    await expect(page.getByTestId("heim-message")).toHaveText("Beispieldaten geladen (synthetisch).");
  }
  await gotoChecked(page, "/heim?ansicht=einstellungen");
  // A cell with a rule of at least one person more than its grade count (one less stays a valid rule).
  let form: Locator | null = null;
  let before = { total: 0, count: 0 };
  for (const f of await page.locator('[data-testid="heim-rule-form"][data-rule="yes"]').all()) {
    const total = Number(await f.locator('input[name="total"]').inputValue());
    const count = Number(await f.locator('input[name="gradeCount"]').inputValue());
    if (total >= 1 && count <= total - 1) { form = f; before = { total, count }; break; }
  }
  expect(form, "staging-smoke path 17: no rule cell that can be lowered by one").not.toBeNull();
  const st = (await form!.getAttribute("data-station-id")) as string;
  const sh = (await form!.getAttribute("data-shift-id")) as string;
  await form!.locator('input[name="total"]').fill(String(before.total - 1));
  await submitAndWait(page, form!.getByRole("button", { name: "Speichern" }));
  await expect(page.getByTestId("heim-message")).toHaveText(/^Nichts wurde gespeichert: Diese Werte senken die Mindestbesetzung an jedem Tag\./);
  const box = page.getByTestId("heim-rule-lower");
  await expect(box.getByTestId("heim-rule-lower-values")).toContainText(`bisher ${before.total} `);
  await expect(box.getByTestId("heim-rule-lower-values")).toContainText(`→ neu ${before.total - 1} `);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
  await clickAndSettle(page, box.getByTestId("heim-rule-lower-cancel"));
  await expect(page.getByTestId("heim-rule-lower")).toHaveCount(0);
  const after = page.locator(`[data-testid="heim-rule-form"][data-station-id="${st}"][data-shift-id="${sh}"]`);
  await expect(after.locator('input[name="total"]')).toHaveValue(String(before.total));
});

// SMK-ORDER (`po` 2026-12-15 17:39, #2623; brief docs/agents/briefs/SMK-ORDER.md): the care paths 23 to 26 run here, before
// the home month path 18. Order only. They share no written data with 18, 22 and 19–21 (tests/unit/smk-order.test.ts).
// ── Path 23 (TEAM-1, brief docs/agents/briefs/TEAM-1.md C2–C4, C7; block TEAM, FE-153) ──────────────────────────────
// The outpatient chain of a self-organised team, built from the CI run tests/e2e/durchgang-ambulant.spec.ts (BD-2):
// Operations of Testorganisation S records a care referral and opens the case → a nurse of another organisation does
// not see it, the client account cannot open /intake → the Basel nurse takes the case on /team → plans and runs the
// needs-assessment visit on /field (390 px) → records the assessment (ASM1) and one care-plan item → plans the care
// visit for the team, asks for the day proposal and confirms her line (AIG1, per value) → runs and signs it → creates
// the billable facts. C5 (F7): before her care visit she plans a category-C visit for the team's care assistant
// (`assistbs.test`), who runs and signs it; the nurse countersigns it from the request at the top of her day. Then she retires the care-plan item and closes the case, so the nightly series job (PLAN2) plans
// nothing from this run and the case leaves her active list.
// Staging differences to BD-2, all because staging data grow with every run (C3): names and title are the run's own
// (path23Names); counts other runs can change are read as «at least» or as a difference, never as an absolute; the
// team's day-proposal switch is set only if it is off. Q-BD-1 (A): the visits' times are set back with the reason
// «Testlauf: simulierte Einsatzdauer» (F3), as in CI. AI label: none; the /field report draft stays the rule-based test
// substitute («regelbasiert, keine KI», AI1) and is not asserted as AI. Synthetic data only; D-35 rule A unchanged.
const teamFlow = () => teamFlowAccounts(process.env);

/**
 * TEAM-AUTOPLAN-2, FE-177 (c) option (B): after migration 0251 the day proposal of org S is stopped with
 * `version_changed` at its next check, so paths 23 to 26 would refuse with `agent_stopped`. Before each of them the
 * step in agent-restart.ts reads `agent_health` as the Operations account and, only after a version stop, switches it
 * on again as the organisation's administrator with its own thresholds (audited `set_agent_state`). Once per worker
 * (Playwright starts a new worker after a failed path, so a later path reads again; the read is idempotent).
 */
let dayProposalChecked = false;
async function dayProposalReady(path: string): Promise<void> {
  if (dayProposalChecked) return;
  const line = await ensureDayProposalRestarted(teamFlow().ops, process.env, (url, init) => fetch(url, init), randomUUID);
  console.log(`${line} (before ${path})`);
  dayProposalChecked = true;
}
const F3_REASON = "Testlauf: simulierte Einsatzdauer";
const NURSE_ID_S = "00000000-0000-4000-a000-0000000009e6"; //    pflegebs.test (seed id; read on navora-staging 2026-12-05)
const INSTRUMENT_S = "00000000-0000-4000-a000-000000000974"; // «Testinstrument Bedarf 1.0» of org S (same)
const ASSISTANT_NAME_S = "Pflegekraft Assistenz Basel S"; //       assistbs.test display name (seed; read on navora-staging 2026-12-06)

/**
 * LOOK-BACK-UNSEEN (ADR-283, brief docs/agents/briefs/LOOK-BACK-UNSEEN.md «Staging»): after «Einsatz starten» the section
 * «Seit deinem letzten Einsatz» is closed; a line under its title names the entries that were not on her screen before.
 * Limit (named in the ready report): staging has no second writer while her page stands, so this step checks the closed
 * section, the line if there is one (logged), and that her tap opens it and leaves no line; the two-person case runs in CI.
 * A card without the section (no case history) or with the «nicht geladen» box is logged and passed over.
 */
async function lookBackAfterStart(page: Page, card: Locator, label: string) {
  const look = card.getByTestId("since-last");
  if ((await look.count()) === 0) {
    console.log(`[smoke-look-back] ${label}: no section on the card (${(await card.getByTestId("since-last-missing").count()) > 0 ? "nicht geladen" : "none"})`);
    return;
  }
  await expect(look, `${label}: the section is closed after the start`).not.toHaveAttribute("open", "");
  const line = look.getByTestId("since-last-unseen");
  console.log(`[smoke-look-back] ${label}: ${(await line.count()) > 0 ? `line «${(await line.textContent())?.trim()}»` : "no line (everything was on her screen)"}`);
  // Her tap reports the opening (POST /api/visits/look-back); R6: its answer is awaited.
  await clickAndSettle(page, look.locator("summary"), `${label} look-back`);
  await expect(look, `${label}: her tap opens the section`).toHaveAttribute("open", "");
  await expect(line, `${label}: after her tap no line`).toHaveCount(0);
}

/** One visit on /field at 390 px: depart, start, finish; F3 corrections (Q-BD-1 (A)); then the report is signed (path 23; path 24's assessment). */
async function path23Visit(page: Page, slot: { from: string; to: string }, client: string, back: { departed: number; started: number; completed?: number }, label: string, signed = "Bericht abgeschlossen", path = 23) {
  await gotoChecked(page, "/field");
  const cardName = new RegExp(`${slot.from} – ${slot.to}, ${client}`);
  const card = page.getByRole("article", { name: cardName });
  await expect(card, `path ${path} ${label}: the planned visit is in her day`).toContainText("Geplant");
  for (const [button, status] of [["Losfahren", "Unterwegs"], ["Einsatz starten", "Gestartet"], ["Einsatz abschliessen", "Abgeschlossen"]] as const) {
    await tapWriteAndSettle(page, card.getByRole("button", { name: button }), `${label} ${button}`);
    // SMK-P23 (a): the card guard (`step-committed`) is read; on its stale line «Seite neu laden» is pressed once.
    await guardedStored(page, `path ${path} ${label} ${button}`, async () => (await card.getByTestId("visit-status").textContent())?.trim() === status, card.getByTestId("command-error"));
    await expect(card, `path ${path} ${label}: ${button}`).toContainText(status);
    await expect(card.getByTestId("command-error")).toHaveCount(0);
    if (button === "Einsatz starten") await lookBackAfterStart(page, card, `path ${path} ${label}`);
  }
  const now = Date.now();
  await card.getByText("Zeiten ansehen und korrigieren").click();
  const timeline = card.getByRole("list", { name: "Zeitverlauf" });
  const steps: [string, number][] = [["Losgefahren", back.departed], ["Gestartet", back.started]];
  if (back.completed !== undefined) steps.push(["Abgeschlossen", back.completed]);
  for (const [event, minutes] of steps) {
    // SMK-P23 (a): after a guard reload the time line is closed again (a <details>); it is opened once more, no write.
    await openTimeline(card, timeline);
    const row = timeline.getByRole("listitem").filter({ hasText: event });
    await clickAndSettle(page, row.getByRole("button", { name: "Korrigieren" }));
    await row.getByLabel("Richtige Uhrzeit").fill(minutesBack(now, minutes));
    await row.getByLabel("Begründung").fill(F3_REASON);
    // SMK-P23 (i) (eng 08:31): a write tap counts only its own write request, never a poll; then the row guard.
    await tapWriteAndSettle(page, row.getByRole("button", { name: "Korrektur speichern" }), `${label} correction ${event}`);
    const saved = await guardedStored(page, `path ${path} ${label} correction ${event}`,
      correctionStored(card, timeline, row),
      row.getByTestId("command-error"));
    // SMK-P23-REOPEN (1)+(2): re-open after a reload, then a non-vacuous saved-check.
    await correctionSaved(card, timeline, row, saved, `path ${path} ${label}: ${event}`);
  }
  await logDraftState(card, `path ${path} ${label} before the reload`);
  await reloadChecked(page);
  await logDraftState(card, `path ${path} ${label} after the reload`);
  const report = page.getByRole("article", { name: cardName }).getByTestId("visit-report");
  const review = report.getByRole("form", { name: "Bericht prüfen und unterschreiben" });
  await expect(review.getByTestId("report-facts")).toContainText("Leistungen");
  await review.getByLabel("Zusammenfassung (optional)").fill(`Synthetischer Bericht (${label}), staging-smoke Pfad ${path}.`);
  await clickAndSettle(page, review.getByRole("button", { name: "Bericht unterschreiben" }), `${label} sign`);
  await guardedStored(page, `path ${path} ${label} sign`, async () => (await report.getByTestId("report-status").textContent())?.trim() === signed);
  await expect(report.getByTestId("report-status"), `path ${path} ${label}: ${signed}`).toHaveText(signed);
  await expect(report.getByTestId("command-error")).toHaveCount(0);
}

/**
 * SMK-P23-LEFTOVER: before path 23 plans anything, the Basel nurse closes cases its own stopped runs left open, in the app
 * with «Fall abschliessen» (audited like every closure; `path23Leftovers` chooses). Every closed case and the number left
 * are in the log. A failure never turns the path red and is never silent: the log names it, and the window does not count
 * for R6. The path's own steps and assertions follow unchanged.
 */
async function closePath23Leftovers(page: Page, own: { last: string }) {
  const started = Date.now();
  let closed = 0;
  let closedToday = 0;
  let current = "reading the cases";
  // A missing button must not use up the whole path: here every action ends after 20 s (the config sets no action limit).
  page.setDefaultTimeout(20_000);
  try {
    await signIn(page, "pflegeBs");
    await gotoChecked(page, "/team");
    await expect(page.getByRole("region", { name: "Abrechnungsvorschau" }), "path 23 leftovers: her /team page is read").toBeVisible();
    const cards: TeamCaseCard[] = await page.locator('article[aria-label^="Fall "]').evaluateAll((articles) => articles.map((a) => ({
      name: a.getAttribute("aria-label") ?? "",
      visits: Array.from(a.querySelectorAll('ul[aria-label="Geplante Einsätze"] > li')).map((li) => li.querySelector("p")?.textContent ?? ""),
    })));
    const { close, found, foundToday } = path23Leftovers(cards, own, formatDayLabel(zurichDay()));
    for (const { client, run, today } of close) {
      if (Date.now() - started > PATH23_LEFTOVER_BUDGET_MS) {
        console.log(`[smoke-residue] path 23: ${PATH23_LEFTOVER_BUDGET_MS / 1_000} s used, the rest waits for the next run`);
        break;
      }
      current = `closing «${client}»`;
      const card = page.getByRole("article", { name: `Fall ${client}`, exact: true });
      const lifecycle = card.getByTestId("case-lifecycle");
      await clickAndSettle(page, lifecycle.getByRole("button", { name: "Fall abschliessen" }));
      const form = lifecycle.getByRole("form", { name: "Fall abschliessen" });
      await form.locator("select[name=code]").selectOption("other");
      await form.locator("input[name=note]").fill("Rest eines abgebrochenen Testlaufs (staging-smoke Pfad 23)");
      await clickAndSettle(page, form.getByRole("button", { name: "Abschliessen" }), "close leftover case");
      await guardedStored(page, "path 23 close leftover case", async () => (await card.count()) === 0, lifecycle.getByTestId("command-error"));
      await expect(card, `path 23 leftovers: ${client} left her active list`).toHaveCount(0);
      closed += 1;
      if (today) closedToday += 1;
      console.log(`[smoke-residue] path 23: «${client}» of run ${run} closed${today ? " (open visit today)" : ""}`);
    }
    console.log(`[smoke-residue] path 23: ${closed} of ${found} leftover case(s) closed in ${Date.now() - started} ms, ${found - closed} left, ${foundToday - closedToday} of them with an open visit today`);
  } catch (failed) {
    const reason = (failed instanceof Error ? failed.message : String(failed)).split("\n")[0];
    console.log(`[smoke-residue] path 23: ${current} FAILED after ${closed} closed: ${reason}. This window does not count for R6.`);
  } finally {
    page.setDefaultTimeout(0); // the config's value again
  }
}

test("path 23: referral → case → the Basel team takes it → assessment → care plan → day proposal → care visit → report → billable facts, then the case is closed (390 px)", async ({ page }) => {
  test.setTimeout(PATH23_LIMIT_MS);
  if (durchgangSlots() === null) throw new Error(PATH23_WINDOW_REFUSAL);
  await dayProposalReady("path 23");
  const names = path23Names(Number(process.env.GITHUB_RUN_NUMBER ?? 0), Number(process.env.GITHUB_RUN_ATTEMPT ?? 1), Date.now());
  // SMK-P3-REOPEN: the clean-up has its own time; the path keeps its 10 minutes for its own steps.
  const cleanUp = Date.now();
  await closePath23Leftovers(page, names);
  test.setTimeout(path23Timeout(Date.now() - cleanUp));
  // SMK-P23 (b): the slots come after the Basel nurse's live takes and open visits of today, read as herself on /field
  // (path 3 of the same run leaves a live take; plan_visit refuses a visit inside it, CGR-289 (c)).
  // SMK-P23-FINISHED: the same read also gives what the day proposal counts as busy (her finished visits too).
  let careBusy: BusyMinutes[] = [];
  let dayCards: readonly FieldCardFacts[] = [];
  const busy = await nurseBusyOn(page, zurichDay(), "path 23", (cards) => {
    dayCards = cards;
    careBusy = path23CareBusyFromFieldCards(cards);
    return teamFlowBusyFromFieldCards(cards); // SMK-SPLIT-BUSY: the pause of a live split take is busy too
  });
  // PATH23-RESIDUE (FE-175 package 4, option (A)): a full day left by an earlier smoke run of today is named as such.
  let slots: ReturnType<typeof path23Slots>;
  try {
    slots = path23Slots(Date.now(), busy, careBusy);
  } catch (failed) {
    const refusal = path23SlotRefusal(failed, path23ResidueReading(dayCards, names));
    if (refusal !== failed) console.log(`[smoke-residue] ${refusal.message}`);
    throw refusal;
  }
  if (slots === null) throw new Error(PATH23_WINDOW_REFUSAL);
  console.log(`[smoke-action] path 23: assessment ${slots.assessment.from}–${slots.assessment.to}, care ${slots.care.from}–${slots.care.to}`);
  const { assessment, care } = slots;
  const delegated = path23DelegatedSlot(slots);
  if (delegated === null) throw new Error("path 23 C5: no 15-minute gap between the assessment and the care visit");
  const today = zurichDay();
  const { ops, assist } = teamFlow();
  const { title, first, last } = names;
  const client = `${first} ${last}`;
  const offerTitle = `Teamsuche: ${title}`;

  // ── Step 1 (J1): Operations of org S records the referral and opens the case (desktop). ──────────────────────────
  await page.setViewportSize({ width: 1280, height: 900 });
  await signInAs(page, ops);
  await gotoChecked(page, "/intake");
  const form = page.getByRole("form", { name: "Neue Anfrage" });
  await form.getByLabel("Zuweisende Stelle").fill("Testspital Teamablauf");
  await form.getByLabel(/^Dringlichkeit/).selectOption("mittel");
  await form.getByLabel("Quelle der Dringlichkeit").selectOption({ label: "vom Zuweiser angegeben" });
  await expect(form.getByLabel("Region").locator("option:not([disabled])")).toHaveText(["Basel-Stadt", "Basel-Landschaft"]);
  await form.getByLabel("Region").selectOption("Basel-Stadt");
  await form.getByLabel("Titel").fill(title);
  await form.getByLabel("Bedarf (Zusammenfassung)").fill("Synthetischer Bedarf, staging-smoke Pfad 23.");
  await form.getByLabel("Leistungen (mit Komma getrennt)").fill("Grundpflege");
  await clickAndSettle(page, form.getByRole("button", { name: "Anfrage speichern" }), "referral");
  const request = page.getByRole("article", { name: `Anfrage ${title}` });
  await expect(request, "path 23: the referral is listed").toBeVisible();
  await clickAndSettle(page, request.getByRole("button", { name: "Prüfen und in Fall überführen" }));
  await request.getByLabel("Vorname").fill(first);
  await request.getByLabel("Nachname").fill(last);
  await request.getByLabel("Wohngemeinde").fill("Basel");
  await request.getByLabel("Kanton").selectOption("BS");
  await request.getByLabel("Krankenversicherer").fill("Testkasse");
  await request.getByLabel("Versicherungsart").selectOption("KVG");
  // A and C minutes only: no category-B minutes, so no medical order as of the visit date is needed (0051).
  await request.getByLabel("Ärztliche Verordnung").selectOption("present");
  await request.getByLabel("Verordnung gültig bis").fill(zurichDay(Date.now(), 90));
  await request.getByLabel("Gewünschter Beginn").fill(today);
  await request.getByLabel("Erwartete Stunden pro Woche").fill("4");
  await request.getByRole("checkbox").check();
  await clickAndSettle(page, request.getByRole("button", { name: "Fall eröffnen" }), "open case");
  await expect(request, "path 23: the referral became a case").toHaveCount(0);

  // ── C7 (negative, while the team search is open): the client account cannot open /intake; a nurse of another
  // organisation (Testorganisation A) sees neither the offer nor the client, on /team and on /field. ───────────────
  await signIn(page, "kunde");
  await gotoChecked(page, "/intake");
  await expect(page.getByRole("form", { name: "Neue Anfrage" }), "path 23 C7: no intake form for the client account").toHaveCount(0);
  await expect(page.locator("body")).not.toContainText(title);
  await page.setViewportSize({ width: 390, height: 844 });
  await signIn(page, "pflegeNord");
  await gotoChecked(page, "/team");
  // The page has loaded for her (her own team's preview), so the absence below is read on a finished page.
  await expect(page.getByRole("region", { name: "Abrechnungsvorschau" })).toBeVisible();
  await expect(page.getByRole("article", { name: `Anfrage ${offerTitle}` }), "path 23 C7: no offer for another organisation").toHaveCount(0);
  await expect(page.locator("body")).not.toContainText(last);
  await gotoChecked(page, "/field");
  await expect(page.getByTestId("tab-bar")).toBeVisible();
  await expect(page.locator("body")).not.toContainText(title);
  await expect(page.locator("body")).not.toContainText(last);

  // ── Step 1 (J2): the Basel nurse sees the team offer first on /field, without the client's name, and takes it. ───
  await signIn(page, "pflegeBs");
  await gotoChecked(page, "/field");
  const cue = page.getByTestId("todo-links").getByTestId("todo-team-offers");
  await expect(cue, "path 23: what she sees first is the team offer").toHaveText(new RegExp(`^${TEAM_OFFERS_HEADING} \\(\\d+\\)$`));
  await expect(page.getByTestId("todo-links")).not.toContainText(last);
  await clickAndSettle(page, cue);
  await expect(page).toHaveURL(/\/team#anfragen$/);
  const offer = page.getByRole("article", { name: `Anfrage ${offerTitle}` });
  await expect(offer).toContainText("für Testteam Basel");
  await tapWriteAndSettle(page, offer.getByRole("button", { name: "Fall übernehmen" }), "take case");
  const take = await offerTaken(page, offer, "path 23 take case");

  // ── Step 1b: the first visit is the needs assessment (B and C closed before it). ─────────────────────────────────
  const teamCase = page.getByRole("article", { name: `Fall ${client}` });
  await expect(teamCase).toContainText("Testteam Basel");
  await expect(teamCase).toContainText("Bedarfsabklärung ausstehend");
  await logTake(take, offer);
  await clickAndSettle(page, teamCase.getByRole("button", { name: "Abklärungsbesuch planen" }));
  let plan = teamCase.getByRole("form", { name: "Einsatz planen" });
  await expect(plan.getByLabel("B", { exact: true }), "path 23: no care visit before the assessment").toBeDisabled();
  await plan.getByLabel("Datum").fill(today);
  await plan.getByLabel("Von").fill(assessment.from);
  await plan.getByLabel("Bis").fill(assessment.to);
  await plan.getByLabel("A", { exact: true }).fill(String(ASSESSMENT_MINUTES));
  await tapWriteAndSettle(page, plan.getByRole("button", { name: "Einsatz speichern" }), "plan assessment");
  const plannedAssessment = await guardedStored(page, "path 23 plan assessment", async () => (await plan.count()) === 0, plan.getByTestId("command-error"));
  await expect(plan, "path 23: the assessment visit is saved (no QUAL1 refusal)").toHaveCount(0);
  await expect(teamCase.getByRole("list", { name: "Geplante Einsätze" })).toContainText(`${assessment.from}–${assessment.to}`);
  // SAVED-SAID (UXR-475, ADR-282; STAGING 3a): where the form was she reads that her visit is saved, with day and time, after
  // the new render. A guard reload («Seite neu laden») empties the page by design; then the sentence cannot be read and the
  // log says so (never counted as seen).
  if (plannedAssessment.kind === "reloaded") {
    console.log("[smoke-note] path 23: saved sentence not read (guard reload emptied the page)");
  } else {
    await expect(teamCase.getByTestId("saved-sentence"), "path 23: the saved sentence names day and time (SAVED-SAID)")
      .toHaveText(`Einsatz gespeichert: heute ${assessment.from}–${assessment.to}.`);
    console.log("[smoke-note] path 23: saved sentence read (SAVED-SAID)");
  }

  await path23Visit(page, assessment, client, CORRECTION_BACK.assessment, "Abklärungsbesuch");

  // ── ASM1 record and one care-plan item (synthetic values; no care rule asserted). ────────────────────────────────
  await gotoChecked(page, "/team");
  await expect(teamCase).toContainText("Bedarfsabklärung erfolgt");
  const assessmentSection = teamCase.getByRole("region", { name: "Bedarfsabklärung", exact: true });
  await expect(assessmentSection).toContainText("Noch keine Bedarfsabklärung erfasst.");
  await clickAndSettle(page, assessmentSection.getByRole("button", { name: "Bedarfsabklärung erfassen" }));
  const asm1 = assessmentSection.getByRole("form", { name: "Bedarfsabklärung erfassen" });
  await asm1.getByLabel("Datum der Abklärung").fill(today);
  await asm1.getByLabel("Instrument").selectOption(INSTRUMENT_S);
  await asm1.getByLabel("Abklärende Pflegefachperson").selectOption(NURSE_ID_S);
  await asm1.getByLabel("Referenz der vollständigen Abklärung").fill("TEAM1-PFAD-23");
  await asm1.getByLabel("Minuten C", { exact: true }).fill(String(CARE_MINUTES));
  await asm1.getByLabel("Zeitraum C", { exact: true }).fill("pro Tag");
  await clickAndSettle(page, asm1.getByRole("button", { name: "Bedarfsabklärung speichern" }), "assessment record");
  await guardedStored(page, "path 23 assessment record", async () => assessmentSection.getByTestId("assessment-current").filter({ hasText: `Bedarfsabklärung vom ${deDate(today)}` }).isVisible());
  const current = assessmentSection.getByTestId("assessment-current");
  await expect(current, "path 23: the ASM1 record is saved").toContainText(`Bedarfsabklärung vom ${deDate(today)}`);
  await expect(current.getByTestId("assessment-state")).toHaveText("Status: bestätigt");
  await expect(assessmentSection.getByTestId("assessment-error")).toHaveCount(0);

  const carePlan = teamCase.getByRole("region", { name: "Pflegeplan" });
  await clickAndSettle(page, carePlan.getByRole("button", { name: "Leistung hinzufügen" }));
  const item = carePlan.getByRole("form", { name: "Leistung hinzufügen" });
  await item.getByLabel("Leistung", { exact: true }).fill("Grundpflege");
  await item.getByLabel("Kategorie").selectOption("C");
  await item.getByLabel("Minuten pro Einsatz").fill(String(CARE_MINUTES));
  await item.getByLabel("Häufigkeit").fill("1x täglich");
  await item.getByLabel("Überprüfung am").fill(zurichDay(Date.now(), 60));
  await item.getByLabel(/Pflegeziel/).fill("Selbständig waschen am Lavabo");
  await clickAndSettle(page, item.getByRole("button", { name: "Leistung speichern" }), "care-plan item");
  await guardedStored(page, "path 23 care-plan item", async () => (await carePlan.innerText()).includes("Ziel: Selbständig waschen am Lavabo"));
  await expect(carePlan).toContainText("Ziel: Selbständig waschen am Lavabo");
  await expect(carePlan.getByTestId("plan-assessment").getByTestId("plan-basis")).toContainText("Bedarfsabklärung vom");

  // ── C5: a category-C visit for the care assistant of the team (the registered nurse plans it, picking her by name). ─
  await clickAndSettle(page, teamCase.getByRole("button", { name: "Einsatz planen" }));
  plan = teamCase.getByRole("form", { name: "Einsatz planen" });
  await plan.getByLabel("Datum").fill(today);
  await plan.getByLabel("Von").fill(delegated.from);
  await plan.getByLabel("Bis").fill(delegated.to);
  await plan.getByLabel("C", { exact: true }).fill(String(DELEGATED_MINUTES));
  const assistOption = plan.getByLabel(/^Verantwortlich/).locator("option", { hasText: ASSISTANT_NAME_S });
  await expect(assistOption, "path 23 C5: the care assistant is offered as responsible").toHaveCount(1);
  await plan.getByLabel(/^Verantwortlich/).selectOption((await assistOption.getAttribute("value")) ?? "");
  await tapWriteAndSettle(page, plan.getByRole("button", { name: "Einsatz speichern" }), "plan care-assistant visit");
  await guardedStored(page, "path 23 plan care-assistant visit", async () => (await plan.count()) === 0, plan.getByTestId("command-error"));
  await expect(plan, "path 23 C5: the care assistant's C visit is saved (no QUAL1 refusal)").toHaveCount(0);
  await expect(teamCase.getByRole("list", { name: "Geplante Einsätze" })).toContainText(`${delegated.from}–${delegated.to}`);

  // ── Steps 3–4 (PLAN3, AIG1): the care visit for the team, nobody responsible; the day proposal; she confirms. ────
  await clickAndSettle(page, teamCase.getByRole("button", { name: "Einsatz planen" }));
  plan = teamCase.getByRole("form", { name: "Einsatz planen" });
  await expect(plan.getByLabel("C", { exact: true })).toBeEnabled();
  await plan.getByLabel("Datum").fill(today);
  await plan.getByLabel("Von").fill(care.from);
  await plan.getByLabel("Bis").fill(care.to);
  await plan.getByLabel("C", { exact: true }).fill(String(CARE_MINUTES));
  await plan.getByLabel(/^Verantwortlich/).selectOption({ label: "Team (noch niemand)" });
  await tapWriteAndSettle(page, plan.getByRole("button", { name: "Einsatz speichern" }), "plan care visit");
  await guardedStored(page, "path 23 plan care visit", async () => (await plan.count()) === 0, plan.getByTestId("command-error"));
  await expect(plan, "path 23: the care visit is saved").toHaveCount(0);
  const planned = teamCase.getByRole("list", { name: "Geplante Einsätze" });
  await expect(planned).toContainText(`${care.from}–${care.to}`);
  await expect(planned).toContainText("noch niemand verantwortlich");

  await clickAndSettle(page, page.getByRole("link", { name: "Tagesvorschlag", exact: true }));
  await waitForURLChecked(page, /\/team\/tagesplan/);
  const switchState = page.getByTestId("day-plan-switch-state");
  await expect(switchState).toBeVisible();
  // Staging keeps the team's switch from an earlier run (PLAN3-10, a team act); it is set only while it is off.
  if ((await switchState.textContent())?.includes("ausgeschaltet")) {
    await clickAndSettle(page, page.getByTestId("day-plan-switch"), "day-plan switch");
  }
  await expect(switchState).toContainText("Tagesvorschlag eingeschaltet");
  const ask = page.getByRole("form", { name: "Tag vorschlagen" });
  await ask.getByLabel("Tag", { exact: true }).fill(today);
  await clickAndSettle(page, ask.getByRole("button", { name: "Tag vorschlagen" }), "propose day");
  await waitForURLChecked(page, new RegExp(`datum=${today}`));
  await expect(page.getByTestId("day-plan-error")).toHaveCount(0);
  // STG-SMK-P23-LINE: anchored on the span and the run's client surname (as paths 25 and 26). The bare `care.from`
  // also matched a decided line of an earlier run touching that time, which day_plan() keeps by design (PLAN3-15).
  const line = page
    .getByRole("region", { name: /^Einsätze .+ \(du\)$/ })
    .getByTestId("day-plan-line")
    .filter({ hasText: `${care.from}–${care.to}` })
    .filter({ hasText: last });
  await expect(line, "path 23: the care visit is proposed to her").toHaveCount(1);
  await expect(line.getByTestId("day-plan-reason")).toHaveText("kennt Klient:in (1 Besuch)");
  await expect(line.getByTestId("day-plan-tick")).not.toBeChecked();
  await clickAndSettle(page, line.getByRole("button", { name: "Bestätigen", exact: true }), "confirm line");
  await expect(line.getByTestId("day-plan-decision"), "path 23: the value is confirmed").toHaveText("bestätigt");
  await expect(line.getByTestId("day-plan-refusal")).toHaveCount(0);

  // ── C5 (F7): the care assistant runs her visit at 390 px and signs; the report waits for a countersignature. ──────
  await signInAs(page, assist);
  await path23Visit(page, delegated, client, DELEGATED_BACK, "Assistenzeinsatz", "Unterschrieben – Gegenzeichnung offen");
  // The registered nurse finds the request at the top of her day and countersigns: only now is the report final.
  await signIn(page, "pflegeBs");
  await gotoChecked(page, "/field");
  const request23 = page.getByTestId("countersign-queue").getByTestId("countersign-item").filter({ hasText: last });
  await expect(request23, "path 23 C5: the countersignature request reaches the registered nurse").toHaveCount(1);
  await clickAndSettle(page, request23.getByRole("link"));
  await waitForURLChecked(page, new RegExp(`datum=${today}`));
  const countersign = page.getByRole("article", { name: new RegExp(`${delegated.from} – ${delegated.to}, ${client}`) }).getByTestId("visit-report");
  await tapWriteAndSettle(page, countersign.getByRole("button", { name: "Gegenzeichnen" }), "countersign");
  await guardedStored(page, "path 23 countersign", async () => (await countersign.getByTestId("report-status").textContent())?.trim() === "Bericht abgeschlossen");
  await expect(countersign.getByTestId("report-status"), "path 23 C5: report final after the countersignature").toHaveText("Bericht abgeschlossen");
  await expect(countersign.getByTestId("command-error")).toHaveCount(0);

  // ── Steps 5 and 8: the care visit at 390 px, F3 option (A), report signed. ──────────────────────────────────────
  await path23Visit(page, care, client, CORRECTION_BACK.care, "Pflegeeinsatz");

  // ── Step 9 (J5): the team creates the billable facts; the month preview counts at least the run's two visits more.
  await gotoChecked(page, "/team");
  const preview = page.getByRole("region", { name: "Abrechnungsvorschau" });
  await expect(preview.getByTestId("estimate-label")).toContainText("Schätzung – keine Rechnung");
  const basel = preview.getByRole("article", { name: "Vorschau Testteam Basel" });
  const before = billableVisitCount(await basel.innerText()) ?? 0;
  await tapWriteAndSettle(page, preview.getByRole("button", { name: "Abrechnungsfakten erzeugen" }), "billable facts");
  const status = preview.getByRole("status");
  await expect(status).toHaveText(/^\d+ neue Abrechnungsfakten erfasst\.$/);
  const created = Number(/^(\d+)/.exec((await status.textContent()) ?? "")?.[1] ?? 0);
  expect(created, "path 23: at least the run's three final reports became billable facts").toBeGreaterThanOrEqual(3);
  try {
    await expect.poll(async () => billableVisitCount(await basel.innerText()) ?? 0, { message: "path 23: the month preview counts the three visits", timeout: 20_000 })
      .toBeGreaterThanOrEqual(before + 3);
  } catch (failed) {
    // SMK-NAV-ROUTE-ERROR instrument (log only): does the count change within a further 40 s («late» or «never»)?
    // The poll's own failure is rethrown unchanged, so the assertion stays exactly as it was.
    const late = await awaitLateCount({
      now: () => Date.now(),
      sleep: (ms) => page.waitForTimeout(ms),
      count: async () => ((await basel.count()) > 0 ? billableVisitCount(await basel.innerText({ timeout: 2_000 }).catch(() => "")) : null),
    }, before + 3).catch(() => null);
    if (late) console.log(lateCountLine("path 23 month preview", before + 3, late));
    throw failed;
  }
  await expect(basel.getByTestId("reference-not-validated")).toHaveText(REFERENCE_NOT_VALIDATED);
  await expect(basel.getByRole("list", { name: "Nicht abrechenbar" }).filter({ hasText: last })).toHaveCount(0);

  // ── C3 clean-up: the care-plan item is retired (no nightly series from this run), then the case is closed. ──────
  await clickAndSettle(page, carePlan.getByRole("button", { name: "Beenden", exact: true }));
  const retire = carePlan.getByRole("form", { name: "Leistung beenden" });
  await retire.getByLabel("Grund für das Beenden").fill("Testlauf beendet (staging-smoke Pfad 23)");
  await clickAndSettle(page, retire.getByRole("button", { name: "Beenden" }), "retire item");
  await guardedStored(page, "path 23 retire item", async () => !(await carePlan.innerText()).includes("Ziel: Selbständig waschen am Lavabo"));
  await expect(carePlan, "path 23: the care-plan item is retired").not.toContainText("Ziel: Selbständig waschen am Lavabo");
  const lifecycle = teamCase.getByTestId("case-lifecycle");
  await clickAndSettle(page, lifecycle.getByRole("button", { name: "Fall abschliessen" }));
  const close = lifecycle.getByRole("form", { name: "Fall abschliessen" });
  // The label wraps the select, so its name includes the options: the select is taken by its field name.
  await close.locator("select[name=code]").selectOption("goal_reached");
  await clickAndSettle(page, close.getByRole("button", { name: "Abschliessen" }), "close case");
  await guardedStored(page, "path 23 close case", async () => (await teamCase.count()) === 0);
  await expect(teamCase, "path 23: the case left her active list").toHaveCount(0);
  await expect(page.getByRole("article", { name: `Abgeschlossen ${client}` })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
});

// TEAM-2 A4/A5 (brief docs/agents/briefs/TEAM-2.md, option C; PO 2026-12-05 08:39): absence → release → take-over
// inside the own team, on navora-staging, as one chain. The CI chain with the negative cases (A1–A3) is
// tests/e2e/team2-absence-release.spec.ts; this path proves the same chain against the real staging app:
//   Operations of org S opens its own case (path 23's intake steps, own names) → the Basel nurse takes it and runs the
//   needs-assessment visit today (a care visit needs it first, `assessment_first`) → she plans a 30-minute category-C
//   visit 2–12 days ahead at midday with the team's care assistant responsible (QUAL1 C1 «E», PROPOSED, synthetic) →
//   the care assistant records her absence for exactly that time on /field (390 px, no reason asked) → the visit is no
//   longer hers and she is not offered it → it appears exactly once in «Offen im Team» of the nurse, who takes it with
//   one tap → it is hers. Clean-up (A4): the care assistant withdraws the absence, the nurse closes the case, which
//   cancels the planned visit (0031). Residue per run: one closed case with one signed assessment visit and one
//   cancelled visit, one withdrawn absence (all synthetic, org S). Absences of this path's own time left by an aborted
//   earlier run are withdrawn at the start (isPath24AbsenceText), nothing else of the care assistant is touched.
// No product change (A6). AI label: none; fixed rules only (ABS1 release and take, QUAL1 PROPOSED matrix). Synthetic data.
const RELEASED = "noch niemand – im Team klären"; // field-client.tsx Row: the card of a visit with nobody responsible

/** The «Verantwortlich» value of a visit card on /field: «du», «Teammitglied» or RELEASED. */
const responsibleOf = (card: Locator) =>
  card.locator("div").filter({ has: card.page().locator("dt", { hasText: /^Verantwortlich$/ }) }).locator("dd");

/** «Offen im Team» on /field, expanded (collapsed by default, UX1-6a). */
async function openInTeam(page: Page): Promise<Locator> {
  const team = page.getByTestId("open-in-team");
  await expect(team, "path 24: «Offen im Team» is shown").toBeVisible();
  const toggle = team.getByTestId("open-in-team-toggle");
  if ((await toggle.count()) && (await toggle.getAttribute("aria-expanded")) === "false") await clickAndSettle(page, toggle);
  return team;
}

/** The care assistant withdraws every one of her own absences of path 24's time (this run's, or an aborted run's). */
async function withdrawPath24Absences(page: Page): Promise<number> {
  await gotoChecked(page, "/field");
  await expect(page.getByTestId("tab-bar")).toBeVisible();
  let withdrawn = 0;
  for (let round = 0; round < 20; round++) {
    const items = page.getByTestId("absence-list").getByRole("list", { name: "Abwesend im Team" }).getByRole("listitem");
    const texts = await items.allTextContents();
    const index = texts.findIndex((t) => t.startsWith("Du ·") && isPath24AbsenceText(t));
    if (index < 0) return withdrawn;
    const item = items.nth(index);
    await tapWriteAndSettle(page, item.getByRole("button", { name: "Zurückziehen" }), "withdraw absence");
    await guardedStored(page, "path 24 withdraw absence", async () => (await items.allTextContents()).filter((t) => t.startsWith("Du ·") && isPath24AbsenceText(t)).length < texts.filter((t) => t.startsWith("Du ·") && isPath24AbsenceText(t)).length);
    await expect(page.getByTestId("absence-list").getByTestId("command-error")).toHaveCount(0);
    await expect.poll(async () => (await items.allTextContents()).filter((t) => t.startsWith("Du ·") && isPath24AbsenceText(t)).length,
      { message: "path 24: the absence is withdrawn", timeout: 20_000 }).toBeLessThan(texts.filter((t) => t.startsWith("Du ·") && isPath24AbsenceText(t)).length);
    withdrawn++;
  }
  throw new Error("path 24: more than 20 absences of the path's time; clean-up stopped (named, never silent)");
}

test("path 24: the care assistant's absence releases her visit into «Offen im Team» once, the Basel nurse takes it with one tap; then the absence is withdrawn and the case closed (390 px)", async ({ page }) => {
  test.setTimeout(600_000);
  if (durchgangSlots() === null) throw new Error(PATH24_WINDOW_REFUSAL);
  await dayProposalReady("path 24");
  // SMK-P24-BUSY: the slot comes after the Basel nurse's live takes and open visits of today, as in path 23.
  const busy = await nurseBusyOn(page, zurichDay(), "path 24", teamFlowBusyFromFieldCards);
  const assessment = assessmentSlot(24, Date.now(), busy);
  if (assessment === null) throw new Error(PATH24_WINDOW_REFUSAL);
  console.log(`[smoke-action] path 24: assessment ${assessment.from}–${assessment.to}`);
  const today = zurichDay();
  const { ops, assist } = teamFlow();
  const { title, first, last } = path24Names(Number(process.env.GITHUB_RUN_NUMBER ?? 0), Number(process.env.GITHUB_RUN_ATTEMPT ?? 1), Date.now());
  const client = `${first} ${last}`;
  const slot = PATH24_SLOT;

  // ── Operations of org S records the referral and opens the case (as path 23, desktop). ───────────────────────────
  await page.setViewportSize({ width: 1280, height: 900 });
  await signInAs(page, ops);
  await gotoChecked(page, "/intake");
  const form = page.getByRole("form", { name: "Neue Anfrage" });
  await form.getByLabel("Zuweisende Stelle").fill("Testspital Teamabwesenheit");
  await form.getByLabel(/^Dringlichkeit/).selectOption("mittel");
  await form.getByLabel("Quelle der Dringlichkeit").selectOption({ label: "vom Zuweiser angegeben" });
  await form.getByLabel("Region").selectOption("Basel-Stadt");
  await form.getByLabel("Titel").fill(title);
  await form.getByLabel("Bedarf (Zusammenfassung)").fill("Synthetischer Bedarf, staging-smoke Pfad 24.");
  await form.getByLabel("Leistungen (mit Komma getrennt)").fill("Grundpflege");
  await clickAndSettle(page, form.getByRole("button", { name: "Anfrage speichern" }), "referral");
  const request = page.getByRole("article", { name: `Anfrage ${title}` });
  await expect(request, "path 24: the referral is listed").toBeVisible();
  await clickAndSettle(page, request.getByRole("button", { name: "Prüfen und in Fall überführen" }));
  await request.getByLabel("Vorname").fill(first);
  await request.getByLabel("Nachname").fill(last);
  await request.getByLabel("Wohngemeinde").fill("Basel");
  await request.getByLabel("Kanton").selectOption("BS");
  await request.getByLabel("Krankenversicherer").fill("Testkasse");
  await request.getByLabel("Versicherungsart").selectOption("KVG");
  await request.getByLabel("Ärztliche Verordnung").selectOption("present");
  await request.getByLabel("Verordnung gültig bis").fill(zurichDay(Date.now(), 90));
  await request.getByLabel("Gewünschter Beginn").fill(today);
  await request.getByLabel("Erwartete Stunden pro Woche").fill("2");
  await request.getByRole("checkbox").check();
  await clickAndSettle(page, request.getByRole("button", { name: "Fall eröffnen" }), "open case");
  await expect(request, "path 24: the referral became a case").toHaveCount(0);

  // ── Residue of an aborted earlier run: the care assistant's absences of this path's time are withdrawn first. ──────
  await page.setViewportSize({ width: 390, height: 844 });
  await signInAs(page, assist);
  const leftover = await withdrawPath24Absences(page);
  if (leftover > 0) console.log(`[smoke-residue] path 24: ${leftover} absence(s) of an earlier aborted run withdrawn`);

  // ── The Basel nurse takes the case and runs the needs-assessment visit today (a care visit needs it first). ────────
  await signIn(page, "pflegeBs");
  await gotoChecked(page, "/team#anfragen");
  const offer = page.getByRole("article", { name: `Anfrage Teamsuche: ${title}` });
  await expect(offer).toContainText("für Testteam Basel");
  await tapWriteAndSettle(page, offer.getByRole("button", { name: "Fall übernehmen" }), "take case");
  const take = await offerTaken(page, offer, "path 24 take case");
  const teamCase = page.getByRole("article", { name: `Fall ${client}` });
  await expect(teamCase).toContainText("Bedarfsabklärung ausstehend");
  await logTake(take, offer);
  await clickAndSettle(page, teamCase.getByRole("button", { name: "Abklärungsbesuch planen" }));
  let plan = teamCase.getByRole("form", { name: "Einsatz planen" });
  await plan.getByLabel("Datum").fill(today);
  await plan.getByLabel("Von").fill(assessment.from);
  await plan.getByLabel("Bis").fill(assessment.to);
  await plan.getByLabel("A", { exact: true }).fill(String(ASSESSMENT_MINUTES));
  await clickAndSettle(page, plan.getByRole("button", { name: "Einsatz speichern" }), "plan assessment");
  await guardedStored(page, "path 24 plan assessment", async () => (await plan.count()) === 0, plan.getByTestId("command-error"));
  await expect(plan, "path 24: the assessment visit is saved").toHaveCount(0);
  await path23Visit(page, assessment, client, CORRECTION_BACK.assessment, "Abklärungsbesuch", "Bericht abgeschlossen", 24);

  // ── The day of the released visit: the first of 2–12 days ahead on which the nurse holds no live take
  // (member_take_window; SMK-GAP-DAYS: an ended take card «Nicht mehr deine Schicht» is not a live take, liveTakeOnDay).
  let day: string | null = null;
  for (const candidate of path24Days(Date.now())) {
    await gotoChecked(page, `/field?datum=${candidate}`);
    await expect(page.getByTestId("tab-bar")).toBeVisible();
    if (!liveTakeOnDay(await takeCardsOn(page, candidate, "path 24"))) { day = candidate; break; }
  }
  if (day === null) throw new Error("path 24: the nurse holds a take on every day 2–12 days ahead; no day for the released visit");

  // ── She plans the category-C visit for that day with the care assistant responsible. ────────────────────────────
  await gotoChecked(page, "/team");
  await expect(teamCase).toContainText("Bedarfsabklärung erfolgt");
  await clickAndSettle(page, teamCase.getByRole("button", { name: "Einsatz planen" }));
  plan = teamCase.getByRole("form", { name: "Einsatz planen" });
  await plan.getByLabel("Datum").fill(day);
  await plan.getByLabel("Von").fill(slot.from);
  await plan.getByLabel("Bis").fill(slot.to);
  await plan.getByLabel("C", { exact: true }).fill(String(PATH24_MINUTES));
  const assistOption = plan.getByLabel(/^Verantwortlich/).locator("option", { hasText: ASSISTANT_NAME_S });
  await expect(assistOption, "path 24: the care assistant is offered as responsible").toHaveCount(1);
  await plan.getByLabel(/^Verantwortlich/).selectOption((await assistOption.getAttribute("value")) ?? "");
  await clickAndSettle(page, plan.getByRole("button", { name: "Einsatz speichern" }), "plan care-assistant visit");
  await guardedStored(page, "path 24 plan care-assistant visit", async () => (await plan.count()) === 0);
  await expect(plan, "path 24: the care assistant's C visit is saved (no QUAL1 refusal)").toHaveCount(0);
  await expect(page.getByTestId("command-error")).toHaveCount(0);

  // ── A1: the care assistant sees it as hers, records her absence for exactly its time, and no longer has it. ───────
  const cardOf = (p: Page) => p.getByRole("article", { name: new RegExp(`${slot.from} – ${slot.to}, ${client}`) });
  const openEntry = (team: Locator) => team.getByTestId("open-visit").filter({ hasText: `${slot.from}–${slot.to}` }).filter({ hasText: last });
  await signInAs(page, assist);
  await gotoChecked(page, `/field?datum=${day}`);
  await expect(cardOf(page), "path 24: the planned visit is in her day").toHaveCount(1);
  await expect(responsibleOf(cardOf(page)), "path 24: she is responsible before").toHaveText("du");
  const absence = page.getByTestId("absence");
  await clickAndSettle(page, absence.getByTestId("absence-open"));
  const absenceForm = absence.getByRole("form", { name: "Abwesenheit erfassen" });
  await absenceForm.locator("select[name=who]").selectOption({ label: "Ich · Testteam Basel" });
  await expect(absenceForm.getByLabel(/Grund|Begründung|Notiz/), "path 24: no reason is asked").toHaveCount(0);
  await absenceForm.getByLabel("Von", { exact: true }).fill(day);
  await absenceForm.getByLabel("Bis", { exact: true }).fill(day);
  await absenceForm.getByLabel("ab Uhrzeit (optional)").fill(slot.from);
  await absenceForm.getByLabel("bis Uhrzeit (optional)").fill(slot.to);
  await clickAndSettle(page, absenceForm.getByTestId("absence-save"), "record absence");
  await expect(absence.getByTestId("command-error"), "path 24: the absence is stored").toHaveCount(0);
  await expect(absenceForm).toHaveCount(0);
  await reloadChecked(page);
  await expect(responsibleOf(cardOf(page)), "path 24: the absent care assistant is no longer responsible").toHaveText(RELEASED);
  const hers = await openInTeam(page);
  await expect(openEntry(hers).getByRole("button", { name: "Übernehmen" }), "path 24: she is not offered her own released visit").toHaveCount(0);

  // ── A1: the nurse finds it exactly once in «Offen im Team» and takes it with one tap; it is hers. ──────────────────
  await signIn(page, "pflegeBs");
  await gotoChecked(page, `/field?datum=${day}`);
  const open = await openInTeam(page);
  await expect(openEntry(open), "path 24: the released visit appears exactly once in «Offen im Team»").toHaveCount(1);
  await tapWriteAndSettle(page, openEntry(open).getByRole("button", { name: "Übernehmen" }), "take open visit");
  await guardedStored(page, "path 24 take open visit", async () => (await openEntry(open).count()) === 0);
  await expect(open.getByTestId("command-error"), "path 24: the take is not refused").toHaveCount(0);
  await expect(openEntry(open), "path 24: taken, no longer open").toHaveCount(0);
  await expect(responsibleOf(cardOf(page)), "path 24: the visit is now hers").toHaveText("du");
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);

  // ── Clean-up (A4): the care assistant withdraws the absence; the nurse closes the case (its planned visit is cancelled).
  await signInAs(page, assist);
  expect(await withdrawPath24Absences(page), "path 24: this run's absence is withdrawn").toBeGreaterThanOrEqual(1);
  await signIn(page, "pflegeBs");
  await gotoChecked(page, "/team");
  const lifecycle = teamCase.getByTestId("case-lifecycle");
  await clickAndSettle(page, lifecycle.getByRole("button", { name: "Fall abschliessen" }));
  const close = lifecycle.getByRole("form", { name: "Fall abschliessen" });
  await close.locator("select[name=code]").selectOption("goal_reached");
  await clickAndSettle(page, close.getByRole("button", { name: "Abschliessen" }), "close case");
  await guardedStored(page, "path 24 close case", async () => (await teamCase.count()) === 0);
  await expect(teamCase, "path 24: the case left her active list").toHaveCount(0);
  await expect(page.getByRole("article", { name: `Abgeschlossen ${client}` })).toBeVisible();
  await gotoChecked(page, `/field?datum=${day}`);
  await expect(cardOf(page).getByTestId("visit-status").filter({ hasText: /^Geplant$/ }), "path 24: no planned visit of the run is left").toHaveCount(0);
});

// ── Path 25 (TEAM-AUTOPLAN-1 R7, brief docs/agents/briefs/TEAM-AUTOPLAN-1.md R5–R7; contract input §5; block TEAM) ────
// «Wochenvorschlag liegt am Morgen bereit» on navora-staging: Operations of org S opens its own case (path 23's intake
// steps, own names) → the Basel nurse takes it and runs the needs-assessment visit today (a care visit needs it first)
// → she plans a category-C visit 13:00–13:30 for the team, nobody responsible, on the first day 2–7 days ahead whose slot
// holds no open team visit (SMK-RESIDUE-2526 (b); until then always day +2; day +2, not
// +1 as contract input §5 said: as path 24, it keeps OPS1's 24-hour uncovered rule and a late-cancellation exception at
// the clean-up out of the run; the week strip covers +1..+7, so the proof is the same) → on /team/tagesplan she
// reads the state line of last night's run (read-only: «Vorschlag von heute Nacht, hh:mm» or «Heute Nacht nicht
// berechnet: …»; no person), switches the team's day proposal on only if it is off, presses «Woche jetzt vorschlagen»
// (R5) → the week strip shows at least one open line on that day (R6) → she opens the day, finds the line of her
// client's visit with its reason and the QUAL1 label «geprüft nach Kategorie», confirms it → the line reads «bestätigt»
// and the visit is hers on /field. Clean-up: she closes the case, which cancels the planned visit (0031). Residue per
// run: one closed case with one signed assessment visit and one cancelled visit, the run's ledger rows and one member
// row of team_plan_night_runs (all synthetic, org S). AI label: fixed rules only (PLAN3 one writer, QUAL1 PROPOSED);
// no model. Synthetic data only; D-35 rule A unchanged.
// ── SMK-RESIDUE-2526 (`po` 2026-12-23 20:39, brief docs/agents/briefs/SMK-RESIDUE-2526.md (a) to (c), R1 to R4) ─────────
// Paths 25 and 26 close the cases their own aborted earlier runs left open before they plan (a), plan only into a day
// whose slot holds no open team visit (b), print the day list's reason line and the slot's counts before they assert
// (c), and close the case they created in an afterEach step, also after a failed assertion or a time-out (R1). Every
// clean-up logs a count, never a name (R2); no free day fails «residue not cleaned» (R3); no assertion changes (R4).
// Writes only through the app (as path 23's clean-up), audited like every closure. Test code only.

/** TEAM-AUTOPLAN-2 (0253): path 25's case gets this listed Basel-Stadt postcode at intake (synthetic). */
const PATH25_POSTCODE = "4052";

/** R1: the case of the running path 25 or 26 that the path has not closed itself yet. */
const ownCases: OwnCases = new Map();

/** The case cards of the Basel nurse's /team page (name and visit lines), as path 23's clean-up reads them. */
async function teamCaseCards(page: Page): Promise<TeamCaseCard[]> {
  return page.locator('article[aria-label^="Fall "]').evaluateAll((articles) => articles.map((a) => ({
    name: a.getAttribute("aria-label") ?? "",
    visits: Array.from(a.querySelectorAll('ul[aria-label="Geplante Einsätze"] > li')).map((li) => li.querySelector("p")?.textContent ?? ""),
  })));
}

/** Closes one case of her /team page with «Fall abschliessen» (as closePath23Leftovers); false when it is not listed. */
async function closeTeamCase(page: Page, path: FlowPath | 29, client: string, why: string): Promise<boolean> {
  const card = page.getByRole("article", { name: `Fall ${client}`, exact: true });
  if ((await card.count()) === 0) return false;
  const lifecycle = card.getByTestId("case-lifecycle");
  await clickAndSettle(page, lifecycle.getByRole("button", { name: "Fall abschliessen" }));
  const form = lifecycle.getByRole("form", { name: "Fall abschliessen" });
  await form.locator("select[name=code]").selectOption("other");
  await form.locator("input[name=note]").fill(`${why} (staging-smoke Pfad ${path})`);
  await clickAndSettle(page, form.getByRole("button", { name: "Abschliessen" }), `path ${path} close leftover case`);
  await guardedStored(page, `path ${path} close leftover case`, async () => (await card.count()) === 0, lifecycle.getByTestId("command-error"));
  await expect(card, `path ${path} clean-up: the case left her active list`).toHaveCount(0);
  return true;
}

/**
 * (a): the Basel nurse closes the cases earlier runs of this path left open (flowLeftovers chooses), within
 * FLOW_LEFTOVER_BUDGET_MS; then her /team cards are read again for (b). A failure of the clean-up is named in the result
 * (and logged by the path), never thrown: (b) and R3 then decide with what is really on the page.
 */
async function closeFlowLeftovers(page: Page, path: FlowPath, own: { last: string }): Promise<{ closed: number; found: number; ms: number; failed: string | null; cards: TeamCaseCard[] }> {
  const started = Date.now();
  let closed = 0;
  let found = 0;
  let failed: string | null = null;
  page.setDefaultTimeout(20_000); // a missing button must not use up the whole path (the config sets no action limit)
  try {
    await signIn(page, "pflegeBs");
    await gotoChecked(page, "/team");
    await expect(page.getByRole("region", { name: "Abrechnungsvorschau" }), `path ${path} leftovers: her /team page is read`).toBeVisible();
    const pick = flowLeftovers(path, await teamCaseCards(page), own);
    found = pick.found;
    for (const { client } of pick.close) {
      if (Date.now() - started > FLOW_LEFTOVER_BUDGET_MS) break;
      if (await closeTeamCase(page, path, client, "Rest eines abgebrochenen Testlaufs")) closed += 1;
    }
    if (closed > 0) await gotoChecked(page, "/team");
    await expect(page.getByRole("region", { name: "Abrechnungsvorschau" }), `path ${path} leftovers: her /team page is read again`).toBeVisible();
    return { closed, found, ms: Date.now() - started, failed, cards: await teamCaseCards(page) };
  } catch (error) {
    failed = (error instanceof Error ? error.message : String(error)).split("\n")[0];
    // What the page shows now still decides (b): an unreadable page gives no cards, so no day counts as checked free.
    const cards = await teamCaseCards(page).catch(() => [] as TeamCaseCard[]);
    return { closed, found, ms: Date.now() - started, failed, cards };
  } finally {
    page.setDefaultTimeout(0); // the config's value again
  }
}

/**
 * (c) (AUT-438): before «one proposed line» is asserted, the reason text of the run's own line(s) in the slot and the
 * slot's counts on the day list are printed (fixed texts and counts only; no member name is read).
 */
async function dayPlanReasonLog(page: Page, path: FlowPath, slot: { from: string; to: string }, last: string, openBefore: number) {
  const inSlot = page.getByTestId("day-plan-line").filter({ hasText: `${slot.from}–${slot.to}` });
  const lines = await inSlot.count();
  const proposed = await inSlot.filter({ has: page.getByTestId("day-plan-qual-label") }).count();
  const reasons = (await inSlot.filter({ hasText: last }).getByTestId("day-plan-reason").allTextContents()).map((t) => t.trim());
  const overlaps = await page.getByTestId("day-plan-overlap").filter({ hasText: new RegExp(`^${slot.from}`) }).count();
  console.log(dayPlanReasonLine(path, slot, { reasons, lines, proposed, noProposal: lines - proposed, overlaps, openBefore }));
}

/** R1: the case of an unfinished path 25 or 26 is closed in a fresh browser context of its own (the body's page may still be busy). */
async function closeOwnCase(page: Page, path: FlowPath, client: string): Promise<boolean> {
  await signIn(page, "pflegeBs");
  await gotoChecked(page, "/team");
  await expect(page.getByRole("region", { name: "Abrechnungsvorschau" }), `path ${path} own clean-up: her /team page is read`).toBeVisible();
  return closeTeamCase(page, path, client, "Eigener Testfall nach Abbruch");
}

test.afterEach(async ({ browser }, info) => {
  const match = /^path (25|26):/.exec(info.title);
  if (!match) return;
  const path = Number(match[1]) as FlowPath;
  if (!ownCases.has(path)) {
    console.log(await ownCaseCleanUp(path, ownCases, async () => false));
    return;
  }
  const context = await browser.newContext({ baseURL: info.project.use.baseURL, viewport: { width: 390, height: 844 } });
  try {
    const page = await context.newPage();
    page.setDefaultTimeout(20_000);
    page.setDefaultNavigationTimeout(90_000);
    console.log(await ownCaseCleanUp(path, ownCases, (client) => closeOwnCase(page, path, client)));
  } finally {
    await context.close().catch(() => undefined);
  }
});

// READ-COST-3 scope 1: the order paths' residue line and path 6's withdrawal (declared above with `orderResidue`).
test.afterEach(async ({ browser }, info) => {
  const match = /^path (1|2|3|5|6|9):/.exec(info.title);
  if (!match) return;
  const path = Number(match[1]);
  const r = orderResidue.get(path) ?? { created: 0 };
  orderResidue.delete(path);
  if (!r.sent6) {
    console.log(orderResidueLine(path, r));
    return;
  }
  const context = await browser.newContext({ baseURL: info.project.use.baseURL, viewport: { width: 390, height: 900 } });
  try {
    const page = await context.newPage();
    page.setDefaultTimeout(20_000);
    page.setDefaultNavigationTimeout(90_000);
    await signIn(page, "kunde");
    await openShift(page, r.sent6.day, "Rhein 2", "S");
    await clickAndSettle(page, shiftCell(page, r.sent6.day, "Rhein 2", "S").getByTestId("heim-order-withdraw"));
    await expect(page.getByTestId("heim-message")).toHaveText("Auftrag zurückgezogen. Kein Team erhält das Angebot mehr; die Lücke bleibt.");
    console.log(orderResidueLine(path, { created: r.created, withdrawn: 1 }));
  } catch (failed) {
    console.log(orderResidueLine(path, { created: r.created, failed: { count: 1, reason: failed instanceof Error ? failed.message : String(failed) } }));
  } finally {
    await context.close().catch(() => undefined);
  }
});

test("path 25: the team proposes the week now, reads the day's open line on the week strip and confirms it on the day list; then the case is closed (390 px)", async ({ page }) => {
  test.setTimeout(600_000);
  if (durchgangSlots() === null) throw new Error(PATH25_WINDOW_REFUSAL);
  await dayProposalReady("path 25");
  // SMK-P24-BUSY: the slot comes after the Basel nurse's live takes and open visits of today, as in path 23.
  const busy = await nurseBusyOn(page, zurichDay(), "path 25", teamFlowBusyFromFieldCards);
  const assessment = assessmentSlot(25, Date.now(), busy);
  if (assessment === null) throw new Error(PATH25_WINDOW_REFUSAL);
  console.log(`[smoke-action] path 25: assessment ${assessment.from}–${assessment.to}`);
  const today = zurichDay();
  const tomorrow = zurichDay(Date.now(), 1);
  const { ops } = teamFlow();
  const { title, first, last } = path25Names(Number(process.env.GITHUB_RUN_NUMBER ?? 0), Number(process.env.GITHUB_RUN_ATTEMPT ?? 1), Date.now());
  const client = `${first} ${last}`;
  const slot = PATH25_SLOT;

  // ── SMK-RESIDUE-2526 (a), (b), R3: leftover cases of earlier path-25 runs are closed; the day is the first of 2–7 days
  // ahead whose slot holds no open team visit (every day passed over is logged); none free fails «residue not cleaned».
  const residue = await closeFlowLeftovers(page, 25, { last });
  console.log(`[smoke-residue] path 25: leftover cases ${residueCounts(residue)}${residue.failed ? `; clean-up FAILED: ${residue.failed}` : ""}`);
  test.setTimeout(600_000 + residue.ms); // the clean-up has its own time, as path 23's; the path keeps its 10 minutes
  const free = flowFreeDay(residue.cards, flowDays(Date.now()), slot);
  for (const { day: busyDay, open } of free.passed) console.log(`[smoke-residue] path 25: ${busyDay} passed over, ${open} open team visit(s) at ${slot.from}–${slot.to}`);
  if (free.day === null) throw new Error(residueNotCleaned(25, slot, free.passed));
  const planDay = free.day;
  const openBefore = slotOpenVisits(residue.cards, formatDayLabel(planDay), slot);
  console.log(`[smoke-action] path 25: care visit on ${planDay} ${slot.from}–${slot.to}`);

  // ── Operations of org S records the referral and opens the case (as path 23, desktop). ───────────────────────────
  await page.setViewportSize({ width: 1280, height: 900 });
  await signInAs(page, ops);
  await gotoChecked(page, "/intake");
  const form = page.getByRole("form", { name: "Neue Anfrage" });
  await form.getByLabel("Zuweisende Stelle").fill("Testspital Wochenvorschlag");
  await form.getByLabel(/^Dringlichkeit/).selectOption("mittel");
  await form.getByLabel("Quelle der Dringlichkeit").selectOption({ label: "vom Zuweiser angegeben" });
  await form.getByLabel("Region").selectOption("Basel-Stadt");
  await form.getByLabel("Titel").fill(title);
  await form.getByLabel("Bedarf (Zusammenfassung)").fill("Synthetischer Bedarf, staging-smoke Pfad 25.");
  await form.getByLabel("Leistungen (mit Komma getrennt)").fill("Grundpflege");
  await clickAndSettle(page, form.getByRole("button", { name: "Anfrage speichern" }), "referral");
  const request = page.getByRole("article", { name: `Anfrage ${title}` });
  await expect(request, "path 25: the referral is listed").toBeVisible();
  await clickAndSettle(page, request.getByRole("button", { name: "Prüfen und in Fall überführen" }));
  await request.getByLabel("Vorname").fill(first);
  await request.getByLabel("Nachname").fill(last);
  await request.getByLabel("Wohngemeinde").fill("Basel");
  await request.getByLabel("Kanton").selectOption("BS");
  await request.getByLabel("Krankenversicherer").fill("Testkasse");
  await request.getByLabel("Versicherungsart").selectOption("KVG");
  await request.getByLabel("Ärztliche Verordnung").selectOption("present");
  await request.getByLabel("Verordnung gültig bis").fill(zurichDay(Date.now(), 90));
  await request.getByLabel("Gewünschter Beginn").fill(today);
  await request.getByLabel("Erwartete Stunden pro Woche").fill("2");
  // TEAM-AUTOPLAN-2 (0253, founder 2026-12-31): the service postcode is chosen from the list (Basel-Stadt, synthetic).
  await request.getByTestId("intake-postcode").selectOption(PATH25_POSTCODE);
  await request.getByRole("checkbox").check();
  await clickAndSettle(page, request.getByRole("button", { name: "Fall eröffnen" }), "open case");
  await expect(request, "path 25: the referral became a case").toHaveCount(0);
  ownCases.set(25, client); // R1: from here on the afterEach step closes the case if the path does not

  // ── The Basel nurse takes the case and runs the needs-assessment visit today (390 px). ─────────────────────────────
  await page.setViewportSize({ width: 390, height: 844 });
  await signIn(page, "pflegeBs");
  await gotoChecked(page, "/team#anfragen");
  const offer = page.getByRole("article", { name: `Anfrage Teamsuche: ${title}` });
  await expect(offer).toContainText("für Testteam Basel");
  await clickAndSettle(page, offer.getByRole("button", { name: "Fall übernehmen" }), "take case");
  const take = await offerTaken(page, offer, "path 25 take case");
  const teamCase = page.getByRole("article", { name: `Fall ${client}` });
  await expect(teamCase).toContainText("Bedarfsabklärung ausstehend");
  await logTake(take, offer);
  await clickAndSettle(page, teamCase.getByRole("button", { name: "Abklärungsbesuch planen" }));
  let plan = teamCase.getByRole("form", { name: "Einsatz planen" });
  await plan.getByLabel("Datum").fill(today);
  await plan.getByLabel("Von").fill(assessment.from);
  await plan.getByLabel("Bis").fill(assessment.to);
  await plan.getByLabel("A", { exact: true }).fill(String(ASSESSMENT_MINUTES));
  await clickAndSettle(page, plan.getByRole("button", { name: "Einsatz speichern" }), "plan assessment");
  await guardedStored(page, "path 25 plan assessment", async () => (await plan.count()) === 0, plan.getByTestId("command-error"));
  await expect(plan, "path 25: the assessment visit is saved").toHaveCount(0);
  // TEAM-AUTOPLAN-2 (0253): the postcode chosen at intake reached the case: her /field card names it (no street yet).
  await gotoChecked(page, "/field");
  await expect(page.getByRole("article", { name: new RegExp(`${assessment.from} – ${assessment.to}, ${client}`) }),
    "path 25 (TEAM-AUTOPLAN-2): the case postcode from intake is on her /field card").toContainText(`${PATH25_POSTCODE} · `);
  await path23Visit(page, assessment, client, CORRECTION_BACK.assessment, "Abklärungsbesuch", "Bericht abgeschlossen", 25);

  // ── The care visit on day +2, for the team, nobody responsible (the line the week proposal is for). ───────────────
  await gotoChecked(page, "/team");
  await expect(teamCase).toContainText("Bedarfsabklärung erfolgt");
  await clickAndSettle(page, teamCase.getByRole("button", { name: "Einsatz planen" }));
  plan = teamCase.getByRole("form", { name: "Einsatz planen" });
  await plan.getByLabel("Datum").fill(planDay);
  await plan.getByLabel("Von").fill(slot.from);
  await plan.getByLabel("Bis").fill(slot.to);
  await plan.getByLabel("C", { exact: true }).fill(String(PATH25_MINUTES));
  await plan.getByLabel(/^Verantwortlich/).selectOption({ label: "Team (noch niemand)" });
  await clickAndSettle(page, plan.getByRole("button", { name: "Einsatz speichern" }), "plan care visit");
  await guardedStored(page, "path 25 plan care visit", async () => (await plan.count()) === 0);
  await expect(plan, "path 25: the care visit is saved").toHaveCount(0);
  await expect(teamCase.getByRole("list", { name: "Geplante Einsätze" })).toContainText("noch niemand verantwortlich");

  // ── /team/tagesplan: last night's state line (read-only), the switch only if off, «Woche jetzt vorschlagen». ──────
  await clickAndSettle(page, page.getByRole("link", { name: "Tagesvorschlag", exact: true }));
  await waitForURLChecked(page, /\/team\/tagesplan/);
  const strip = page.getByTestId("week-strip");
  const state = strip.getByTestId("week-strip-state");
  await expect(state, "path 25: the state line of the week (no person)").toHaveText(WEEK_STATE_LINE);
  console.log(`[smoke-note] path 25: state line before the press: «${(await state.textContent()) ?? ""}»`);
  await expect(strip.getByTestId("week-strip-day"), "path 25: the strip shows seven days").toHaveCount(7);
  await expect(strip.getByTestId("week-strip-day").first()).toHaveAttribute("data-date", tomorrow);
  const switchState = page.getByTestId("day-plan-switch-state");
  if ((await switchState.textContent())?.includes("ausgeschaltet")) {
    await clickAndSettle(page, page.getByTestId("day-plan-switch"), "day-plan switch");
  }
  await expect(switchState).toContainText("Tagesvorschlag eingeschaltet");
  await clickAndSettle(page, page.getByTestId("week-propose"), "propose week");
  await expect(page.getByTestId("week-propose-error"), "path 25: the week run is not refused").toHaveCount(0);
  await expect(page.getByTestId("week-propose-status")).toHaveText(/^Woche vorgeschlagen: \d+ Zeilen? neu/);
  await expect(state, "path 25: the state line names the team's run of today, no person").toHaveText(/^Vorschlag von heute, \d{2}:\d{2} \(im Team angefordert\)$/);
  const day = strip.locator(`[data-testid="week-strip-day"][data-date="${planDay}"]`);
  await expect(day.getByTestId("week-strip-day-text"), "path 25: the day of the visit has at least one open line").toHaveText(/^\d+ offen/);

  // ── The day's list: the line of her client's visit, its reason and the QUAL1 label; she confirms it. ──────────────
  await clickAndSettle(page, day);
  await waitForURLChecked(page, new RegExp(`datum=${planDay}`));
  const line = page.getByTestId("day-plan-line").filter({ hasText: `${slot.from}–${slot.to}` }).filter({ hasText: last });
  await dayPlanReasonLog(page, 25, slot, last, openBefore); // (c) AUT-438: why, before the assertion; no names
  await expect(line, "path 25: the visit has one proposed line").toHaveCount(1);
  // TEAM-AUTOPLAN-2 (P-5): a synthetic distance is never shown as a figure; whether it decided this line is logged.
  await expect(line, "path 25 (TEAM-AUTOPLAN-2): no km figure on the line").not.toContainText(/\d\s*km\b/i);
  console.log(`[smoke-note] path 25: distance sentence ${(await line.getByText(DAY_PLAN_BY_DISTANCE).count()) > 0 ? "shown" : "not shown"} on the line (TEAM-AUTOPLAN-2; shown only on an exact tie)`);
  await expect(line.getByTestId("day-plan-qual-label"), "path 25: someone is proposed (not «kein Vorschlag»)")
    .toHaveText("Qualifikation geprüft nach Kategorie, nicht nach Tätigkeit");
  await clickAndSettle(page, line.getByRole("button", { name: "Bestätigen", exact: true }), "confirm line");
  await expect(line.getByTestId("day-plan-decision"), "path 25: the line is confirmed").toHaveText("bestätigt");
  await expect(line.getByTestId("day-plan-refusal")).toHaveCount(0);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);

  // ── PAUSE-MOVE (0236, docs/agents/briefs/PAUSE-MOVE.md): the case is paused until tomorrow; the visit of day +2 can not be
  // moved into the pause and the form says why; the stay lasts longer, one act gives the new end; then «Fortsetzen». ──
  await gotoChecked(page, "/team");
  const lifecycle = teamCase.getByTestId("case-lifecycle");
  const paused = lifecycle.getByTestId("case-paused");
  await clickAndSettle(page, lifecycle.getByRole("button", { name: "Pausieren" }));
  const pause = lifecycle.getByRole("form", { name: "Fall pausieren" });
  const pauseEnd = pause.getByLabel("Voraussichtliches Ende (optional)");
  // PAUSE-MOVE-F2 (UXR-473, brief docs/agents/briefs/PAUSE-MOVE-F2.md D3): two refused pauses keep reason and date; the case
  // state does not change (the first refusal is the form's own, the second one the database's: an end in the past).
  await pause.locator("select[name=code]").selectOption("other");
  await pauseEnd.fill(tomorrow);
  await clickAndSettle(page, pause.getByRole("button", { name: "Pausieren" }), "pause without its note");
  await expect(lifecycle.getByTestId("command-error"), "path 25 (UXR-473): «Anderer Grund» without a note is refused").toContainText("Anderer Grund");
  await expect(pause.locator("select[name=code]"), "path 25 (UXR-473): her reason stays").toHaveValue("other");
  await expect(pauseEnd, "path 25 (UXR-473): her date stays").toHaveValue(tomorrow);
  await pause.locator("select[name=code]").selectOption("hospital_stay");
  await pauseEnd.fill(zurichDay(Date.now(), -1));
  await tapWriteAndSettle(page, pause.getByRole("button", { name: "Pausieren" }), "pause with an end in the past");
  await expect(lifecycle.getByTestId("command-error"), "path 25 (UXR-473): an end in the past is refused").toBeVisible();
  await expect(paused, "path 25 (UXR-473): the refused pause changed nothing").toHaveCount(0);
  await expect(pause.locator("select[name=code]"), "path 25 (UXR-473): her reason stays after the database refused").toHaveValue("hospital_stay");
  await expect(pauseEnd, "path 25 (UXR-473): her date stays after the database refused").toHaveValue(zurichDay(Date.now(), -1));
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
  console.log("[smoke-action] path 25: UXR-473 two refused pauses kept reason and date");
  await pauseEnd.fill(tomorrow);
  await tapWriteAndSettle(page, pause.getByRole("button", { name: "Pausieren" }), "pause case");
  await guardedStored(page, "path 25 pause case", async () => (await paused.count()) === 1, lifecycle.getByTestId("command-error"));
  await expect(paused, "path 25: the case is paused until tomorrow").toContainText(deDate(tomorrow));

  const planned = teamCase.getByRole("list", { name: "Geplante Einsätze" }).getByRole("listitem").filter({ hasText: `${slot.from}–${slot.to}` });
  await clickAndSettle(page, planned.getByRole("button", { name: "Verschieben" }));
  const move = planned.getByRole("form", { name: "Einsatz verschieben" });
  await move.getByLabel("Datum").fill(tomorrow);
  await move.getByLabel("Grund").fill("Testlauf: in die Pause verschoben");
  await clickAndSettle(page, move.getByRole("button", { name: "Verschieben" }), "move into the pause");
  await expect(planned.getByTestId("command-error"), "path 25: the move into the pause is refused and says why")
    .toContainText(`Der Fall ist voraussichtlich bis ${deDate(tomorrow)} pausiert`);
  await clickAndSettle(page, move.getByRole("button", { name: "Abbrechen" }));

  await clickAndSettle(page, lifecycle.getByRole("button", { name: "Neues Ende" }));
  const extend = lifecycle.getByRole("form", { name: "Neues Ende der Pause" });
  await extend.getByLabel("Neues voraussichtliches Ende").fill(planDay);
  await tapWriteAndSettle(page, extend.getByRole("button", { name: "Ende speichern" }), "new end of the pause");
  await guardedStored(page, "path 25 new end", async () => ((await paused.textContent()) ?? "").includes(deDate(planDay)), lifecycle.getByTestId("command-error"));
  await expect(paused, "path 25: the pause has the new end").toContainText(deDate(planDay));
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
  await tapWriteAndSettle(page, lifecycle.getByRole("button", { name: "Fortsetzen" }), "resume case");
  await guardedStored(page, "path 25 resume case", async () => (await paused.count()) === 0, lifecycle.getByTestId("command-error"));
  await expect(paused, "path 25: the case runs again").toHaveCount(0);

  // ── Clean-up: she closes the case; the planned visit of day +2 is cancelled with it (0031). ─────────────────────
  await gotoChecked(page, "/team");
  await clickAndSettle(page, lifecycle.getByRole("button", { name: "Fall abschliessen" }));
  const close = lifecycle.getByRole("form", { name: "Fall abschliessen" });
  // PAUSE-MOVE-F2 (UXR-473): first a closing the form refuses («Anderer Grund» with too short a note); reason and note stay.
  await close.locator("select[name=code]").selectOption("other");
  await close.locator("input[name=note]").fill("ab");
  await clickAndSettle(page, close.getByRole("button", { name: "Abschliessen" }), "close with too short a note");
  await expect(lifecycle.getByTestId("command-error"), "path 25 (UXR-473): too short a note is refused").toContainText("Anderer Grund");
  await expect(close.locator("select[name=code]"), "path 25 (UXR-473): her closing reason stays").toHaveValue("other");
  await expect(close.locator("input[name=note]"), "path 25 (UXR-473): her note stays").toHaveValue("ab");
  await expect(teamCase, "path 25 (UXR-473): the refused closing changed nothing").toHaveCount(1);
  console.log("[smoke-action] path 25: UXR-473 refused closing kept reason and note");
  await close.locator("input[name=note]").fill("");
  await close.locator("select[name=code]").selectOption("goal_reached");
  await clickAndSettle(page, close.getByRole("button", { name: "Abschliessen" }), "close case");
  await guardedStored(page, "path 25 close case", async () => (await teamCase.count()) === 0);
  await expect(teamCase, "path 25: the case left her active list").toHaveCount(0);
  ownCases.delete(25); // R1: closed by the path itself
  await expect(page.getByRole("article", { name: `Abgeschlossen ${client}` })).toBeVisible();
});

// ── Path 26 (TEAM-AUTOPLAN-3 R7, brief docs/agents/briefs/TEAM-AUTOPLAN-3.md R3–R7; contract input §5; block TEAM) ────
// «Abwesenheit → neuer Vorschlag sofort» on navora-staging: Operations of org S opens its own case (path 23's intake
// steps, own names) → the Basel nurse takes it, runs the needs-assessment visit today and makes sure the team's day
// proposal is on (as path 25, only if off) → she plans a category-C visit 14:00–14:30 on the first day +2..+7 without a
// take of hers, the care assistant responsible → the care assistant records her absence for exactly that time in the
// «Ich kann nicht arbeiten» dialog on /field → the dialog says at once «1 Einsatz freigegeben …» (state 1) and then, from
// the second command, «Vorschlag erstellt für …» (state 2; the time between the two is logged as the measured cost of
// propose_after_absence on staging) → the nurse reads «Vorschlag nach Abwesenheit, hh:mm» on the week strip, opens the
// day, finds the line of her client's visit with a named colleague (QUAL1 label) and confirms it → the visit has a
// person again. Clean-up: the care assistant withdraws the absence, the nurse closes the case (cancels the visit, 0031).
// Residue per run: one closed case with one signed assessment visit and one cancelled visit, one withdrawn absence, the
// run's ledger rows and one `absence` row of team_plan_night_runs (all synthetic, org S). Absences of this path's own
// time left by an aborted earlier run are withdrawn at the start (isPath26AbsenceText). AI label: fixed rules only
// (ABS1, PLAN2 R2, PLAN3 one writer, QUAL1 PROPOSED); no model. Synthetic data only; D-35 rule A unchanged.

/** The care assistant withdraws every one of her own absences of path 26's time (this run's, or an aborted run's). */
async function withdrawPath26Absences(page: Page): Promise<number> {
  await gotoChecked(page, "/field");
  await expect(page.getByTestId("tab-bar")).toBeVisible();
  const mine = (texts: string[]) => texts.filter((t) => t.startsWith("Du ·") && isPath26AbsenceText(t)).length;
  let withdrawn = 0;
  for (let round = 0; round < 20; round++) {
    const items = page.getByTestId("absence-list").getByRole("list", { name: "Abwesend im Team" }).getByRole("listitem");
    const texts = await items.allTextContents();
    const index = texts.findIndex((t) => t.startsWith("Du ·") && isPath26AbsenceText(t));
    if (index < 0) return withdrawn;
    await tapWriteAndSettle(page, items.nth(index).getByRole("button", { name: "Zurückziehen" }), "withdraw absence");
    await guardedStored(page, "path 26 withdraw absence", async () => mine(await items.allTextContents()) < mine(texts));
    await expect(page.getByTestId("absence-list").getByTestId("command-error")).toHaveCount(0);
    await expect.poll(async () => mine(await items.allTextContents()), { message: "path 26: the absence is withdrawn", timeout: 20_000 })
      .toBeLessThan(mine(texts));
    withdrawn++;
  }
  throw new Error("path 26: more than 20 absences of the path's time; clean-up stopped (named, never silent)");
}

test("path 26: the care assistant's absence releases her visit, the dialog names the proposal at once, the nurse confirms it on the day list; then the absence is withdrawn and the case closed (390 px)", async ({ page }) => {
  test.setTimeout(600_000);
  if (durchgangSlots() === null) throw new Error(PATH26_WINDOW_REFUSAL);
  await dayProposalReady("path 26");
  // SMK-P24-BUSY: the slot comes after the Basel nurse's live takes and open visits of today, as in path 23.
  const busy = await nurseBusyOn(page, zurichDay(), "path 26", teamFlowBusyFromFieldCards);
  const assessment = assessmentSlot(26, Date.now(), busy);
  if (assessment === null) throw new Error(PATH26_WINDOW_REFUSAL);
  console.log(`[smoke-action] path 26: assessment ${assessment.from}–${assessment.to}`);
  const today = zurichDay();
  const { ops, assist } = teamFlow();
  const { title, first, last } = path26Names(Number(process.env.GITHUB_RUN_NUMBER ?? 0), Number(process.env.GITHUB_RUN_ATTEMPT ?? 1), Date.now());
  const client = `${first} ${last}`;
  const slot = PATH26_SLOT;

  // ── SMK-RESIDUE-2526 (a): leftover cases of earlier path-26 runs are closed before anything is planned. ─────────────
  const residue = await closeFlowLeftovers(page, 26, { last });
  console.log(`[smoke-residue] path 26: leftover cases ${residueCounts(residue)}${residue.failed ? `; clean-up FAILED: ${residue.failed}` : ""}`);
  test.setTimeout(600_000 + residue.ms); // the clean-up has its own time, as path 23's; the path keeps its 10 minutes

  // ── Operations of org S records the referral and opens the case (as path 23, desktop). ───────────────────────────
  await page.setViewportSize({ width: 1280, height: 900 });
  await signInAs(page, ops);
  await gotoChecked(page, "/intake");
  const form = page.getByRole("form", { name: "Neue Anfrage" });
  await form.getByLabel("Zuweisende Stelle").fill("Testspital Abwesenheitsvorschlag");
  await form.getByLabel(/^Dringlichkeit/).selectOption("mittel");
  await form.getByLabel("Quelle der Dringlichkeit").selectOption({ label: "vom Zuweiser angegeben" });
  await form.getByLabel("Region").selectOption("Basel-Stadt");
  await form.getByLabel("Titel").fill(title);
  await form.getByLabel("Bedarf (Zusammenfassung)").fill("Synthetischer Bedarf, staging-smoke Pfad 26.");
  await form.getByLabel("Leistungen (mit Komma getrennt)").fill("Grundpflege");
  await clickAndSettle(page, form.getByRole("button", { name: "Anfrage speichern" }), "referral");
  const request = page.getByRole("article", { name: `Anfrage ${title}` });
  await expect(request, "path 26: the referral is listed").toBeVisible();
  await clickAndSettle(page, request.getByRole("button", { name: "Prüfen und in Fall überführen" }));
  await request.getByLabel("Vorname").fill(first);
  await request.getByLabel("Nachname").fill(last);
  await request.getByLabel("Wohngemeinde").fill("Basel");
  await request.getByLabel("Kanton").selectOption("BS");
  await request.getByLabel("Krankenversicherer").fill("Testkasse");
  await request.getByLabel("Versicherungsart").selectOption("KVG");
  await request.getByLabel("Ärztliche Verordnung").selectOption("present");
  await request.getByLabel("Verordnung gültig bis").fill(zurichDay(Date.now(), 90));
  await request.getByLabel("Gewünschter Beginn").fill(today);
  await request.getByLabel("Erwartete Stunden pro Woche").fill("2");
  await request.getByRole("checkbox").check();
  await clickAndSettle(page, request.getByRole("button", { name: "Fall eröffnen" }), "open case");
  await expect(request, "path 26: the referral became a case").toHaveCount(0);
  ownCases.set(26, client); // R1: from here on the afterEach step closes the case if the path does not

  // ── Residue of an aborted earlier run: the care assistant's absences of this path's time are withdrawn first. ──────
  await page.setViewportSize({ width: 390, height: 844 });
  await signInAs(page, assist);
  const leftover = await withdrawPath26Absences(page);
  if (leftover > 0) console.log(`[smoke-residue] path 26: ${leftover} absence(s) of an earlier aborted run withdrawn`);

  // ── The Basel nurse takes the case and runs the needs-assessment visit today (a care visit needs it first). ────────
  await signIn(page, "pflegeBs");
  await gotoChecked(page, "/team#anfragen");
  const offer = page.getByRole("article", { name: `Anfrage Teamsuche: ${title}` });
  await expect(offer).toContainText("für Testteam Basel");
  await tapWriteAndSettle(page, offer.getByRole("button", { name: "Fall übernehmen" }), "take case");
  const take = await offerTaken(page, offer, "path 26 take case");
  const teamCase = page.getByRole("article", { name: `Fall ${client}` });
  await expect(teamCase).toContainText("Bedarfsabklärung ausstehend");
  await logTake(take, offer);
  await clickAndSettle(page, teamCase.getByRole("button", { name: "Abklärungsbesuch planen" }));
  let plan = teamCase.getByRole("form", { name: "Einsatz planen" });
  await plan.getByLabel("Datum").fill(today);
  await plan.getByLabel("Von").fill(assessment.from);
  await plan.getByLabel("Bis").fill(assessment.to);
  await plan.getByLabel("A", { exact: true }).fill(String(ASSESSMENT_MINUTES));
  await clickAndSettle(page, plan.getByRole("button", { name: "Einsatz speichern" }), "plan assessment");
  await guardedStored(page, "path 26 plan assessment", async () => (await plan.count()) === 0, plan.getByTestId("command-error"));
  await expect(plan, "path 26: the assessment visit is saved").toHaveCount(0);
  await path23Visit(page, assessment, client, CORRECTION_BACK.assessment, "Abklärungsbesuch", "Bericht abgeschlossen", 26);

  // ── The team's day proposal is on (switched on only if off, as path 25): otherwise R3 rightly writes no line. ──────
  await gotoChecked(page, "/team/tagesplan");
  const switchState = page.getByTestId("day-plan-switch-state");
  if ((await switchState.textContent())?.includes("ausgeschaltet")) {
    await clickAndSettle(page, page.getByTestId("day-plan-switch"), "day-plan switch");
  }
  await expect(switchState).toContainText("Tagesvorschlag eingeschaltet");

  // ── The day of the released visit: the first of 2–7 days ahead on which the nurse holds no live take
  // (member_take_window; SMK-GAP-DAYS: an ended take card «Nicht mehr deine Schicht» is not a live take, liveTakeOnDay).
  let day: string | null = null;
  const passed: { day: string; open: number }[] = [];
  for (const candidate of path26Days(Date.now())) {
    // SMK-RESIDUE-2526 (b): a day with an open team visit in the slot is passed over, and logged (never silently).
    const open = slotOpenVisits(residue.cards, formatDayLabel(candidate), PATH26_SLOT);
    if (open > 0) {
      passed.push({ day: candidate, open });
      console.log(`[smoke-residue] path 26: ${candidate} passed over, ${open} open team visit(s) at ${slot.from}–${slot.to}`);
      continue;
    }
    await gotoChecked(page, `/field?datum=${candidate}`);
    await expect(page.getByTestId("tab-bar")).toBeVisible();
    if (!liveTakeOnDay(await takeCardsOn(page, candidate, "path 26"))) { day = candidate; break; }
  }
  // R3: a day lost to residue in the slot fails «residue not cleaned»; only takes on every day keep the old message.
  if (day === null) throw new Error(passed.length > 0 ? residueNotCleaned(26, slot, passed) : "path 26: the nurse holds a take on every day 2–7 days ahead; no day for the released visit");
  const openBefore = slotOpenVisits(residue.cards, formatDayLabel(day), slot);
  console.log(`[smoke-action] path 26: care-assistant visit on ${day} ${slot.from}–${slot.to}`);

  // ── She plans the category-C visit for that day with the care assistant responsible. ────────────────────────────
  await gotoChecked(page, "/team");
  await expect(teamCase).toContainText("Bedarfsabklärung erfolgt");
  await clickAndSettle(page, teamCase.getByRole("button", { name: "Einsatz planen" }));
  plan = teamCase.getByRole("form", { name: "Einsatz planen" });
  await plan.getByLabel("Datum").fill(day);
  await plan.getByLabel("Von").fill(slot.from);
  await plan.getByLabel("Bis").fill(slot.to);
  await plan.getByLabel("C", { exact: true }).fill(String(PATH26_MINUTES));
  const assistOption = plan.getByLabel(/^Verantwortlich/).locator("option", { hasText: ASSISTANT_NAME_S });
  await expect(assistOption, "path 26: the care assistant is offered as responsible").toHaveCount(1);
  await plan.getByLabel(/^Verantwortlich/).selectOption((await assistOption.getAttribute("value")) ?? "");
  await clickAndSettle(page, plan.getByRole("button", { name: "Einsatz speichern" }), "plan care-assistant visit");
  await guardedStored(page, "path 26 plan care-assistant visit", async () => (await plan.count()) === 0);
  await expect(plan, "path 26: the care assistant's C visit is saved (no QUAL1 refusal)").toHaveCount(0);
  await expect(page.getByTestId("command-error")).toHaveCount(0);

  // ── R3/R6: the care assistant records her absence for exactly its time; the dialog shows both states. ────────────
  const cardOf = (p: Page) => p.getByRole("article", { name: new RegExp(`${slot.from} – ${slot.to}, ${client}`) });
  await signInAs(page, assist);
  await gotoChecked(page, `/field?datum=${day}`);
  await expect(responsibleOf(cardOf(page)), "path 26: she is responsible before").toHaveText("du");
  const absence = page.getByTestId("absence");
  await clickAndSettle(page, absence.getByTestId("absence-open"));
  const absenceForm = absence.getByRole("form", { name: "Abwesenheit erfassen" });
  await absenceForm.locator("select[name=who]").selectOption({ label: "Ich · Testteam Basel" });
  await absenceForm.getByLabel("Von", { exact: true }).fill(day);
  await absenceForm.getByLabel("Bis", { exact: true }).fill(day);
  await absenceForm.getByLabel("ab Uhrzeit (optional)").fill(slot.from);
  await absenceForm.getByLabel("bis Uhrzeit (optional)").fill(slot.to);
  await clickAndSettle(page, absenceForm.getByTestId("absence-save"), "record absence");
  await expect(absence.getByTestId("command-error"), "path 26: the absence is stored").toHaveCount(0);
  const released = absence.getByTestId("absence-released");
  await expect(released, "path 26: state 1 at once: her visit is released").toHaveText(/^\d+ (Einsatz|Einsätze) freigegeben/);
  const stateOne = Date.now();
  const proposal = absence.getByTestId("absence-proposal");
  await expect(proposal, "path 26: state 2: the proposal run answered (not pending)").not.toHaveAttribute("data-state", "pending", { timeout: 60_000 });
  console.log(`[smoke-note] path 26: proposal answered ${Date.now() - stateOne} ms after state 1 (propose_after_absence on staging, measured)`);
  await expect(proposal, "path 26: the proposal ran (switch on, agent on)").toHaveAttribute("data-state", "ok");
  await expect(proposal.getByRole("listitem").first()).toHaveText(AFTER_ABSENCE_PROPOSED);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
  await reloadChecked(page);
  await expect(responsibleOf(cardOf(page)), "path 26: the absent care assistant is no longer responsible").toHaveText(RELEASED);

  // ── The nurse reads the state line and the day, finds the named line of the released visit, confirms it. ──────────
  await signIn(page, "pflegeBs");
  await gotoChecked(page, "/team/tagesplan");
  const strip = page.getByTestId("week-strip");
  await expect(strip.getByTestId("week-strip-state"), "path 26: the state line names the absence run, no person")
    .toHaveText(/^Vorschlag nach Abwesenheit, \d{2}:\d{2}$/);
  await clickAndSettle(page, strip.locator(`[data-testid="week-strip-day"][data-date="${day}"]`));
  await waitForURLChecked(page, new RegExp(`datum=${day}`));
  const line = page.getByTestId("day-plan-line").filter({ hasText: `${slot.from}–${slot.to}` }).filter({ hasText: last });
  await dayPlanReasonLog(page, 26, slot, last, openBefore); // (c) AUT-438: why, before the assertion; no names
  await expect(line, "path 26: the released visit has one proposed line").toHaveCount(1);
  await expect(line.getByTestId("day-plan-qual-label"), "path 26: a colleague is named (not «kein Vorschlag»)")
    .toHaveText("Qualifikation geprüft nach Kategorie, nicht nach Tätigkeit");
  await clickAndSettle(page, line.getByRole("button", { name: "Bestätigen", exact: true }), "confirm line");
  await expect(line.getByTestId("day-plan-decision"), "path 26: the line is confirmed").toHaveText("bestätigt");
  await expect(line.getByTestId("day-plan-refusal")).toHaveCount(0);
  await gotoChecked(page, `/field?datum=${day}`);
  await expect(responsibleOf(cardOf(page)), "path 26: the visit has a person again (by the confirmation)").not.toHaveText(RELEASED);

  // ── Clean-up: the care assistant withdraws the absence; the nurse closes the case (its planned visit is cancelled).
  await signInAs(page, assist);
  expect(await withdrawPath26Absences(page), "path 26: this run's absence is withdrawn").toBeGreaterThanOrEqual(1);
  await signIn(page, "pflegeBs");
  await gotoChecked(page, "/team");
  const lifecycle = teamCase.getByTestId("case-lifecycle");
  await clickAndSettle(page, lifecycle.getByRole("button", { name: "Fall abschliessen" }));
  const close = lifecycle.getByRole("form", { name: "Fall abschliessen" });
  await close.locator("select[name=code]").selectOption("goal_reached");
  await clickAndSettle(page, close.getByRole("button", { name: "Abschliessen" }), "close case");
  await guardedStored(page, "path 26 close case", async () => (await teamCase.count()) === 0);
  await expect(teamCase, "path 26: the case left her active list").toHaveCount(0);
  ownCases.delete(26); // R1: closed by the path itself
  await expect(page.getByRole("article", { name: `Abgeschlossen ${client}` })).toBeVisible();
  await gotoChecked(page, `/field?datum=${day}`);
  await expect(cardOf(page).getByTestId("visit-status").filter({ hasText: /^Geplant$/ }), "path 26: no planned visit of the run is left").toHaveCount(0);
});

// HD-3b-F-MONAT-STG path 18 (brief docs/agents/briefs/HEIM-DP-R.md R1, FE-144 (1); setup, expected result and reset
// documented before the first staging write in PR «R1 HD-3b-F-MONAT-STG»). Synthetic data only: the demo home account
// «kunde» and its example home Testheim Rhein (the same as paths 7, 13, 16); a month of its own 1700 days and more
// ahead (path 16 uses 1300 to about 1510 days), one month per run number, moved on by one month while the chosen month
// already shows a shift (only a failed earlier reset can leave one; at most PATH18_MAX_MONTHS).
//   Negative (migration 0199 on staging): month proposal A open in one tab, a newer week proposal B inside the month in a
//   second tab; «übernehmen» of A with one row changed by hand is refused («nicht übernommen … nichts eingeteilt»), the
//   app lands on B, and the month grid still shows no shift.
//   Positive: a new month proposal C (newer than B), one row changed by hand, «übernehmen» → back in the month view,
//   «1 Zeile von Hand geändert.», the month grid shows every taken-over shift and not the proposed person on the changed
//   row. The hand change (PO decision variant (a), #2057 comment 7323236565, `path18HandChange`): another person the
//   rules allow there if any row offers one (then that row stands in the grid with the new person); only otherwise row 0
//   set to «— Dienst entfernen —» (then that row is not in the grid). The run log names which case ran.
//   Reset: every shift the take-over saved is removed with the existing «entfernen» of the week view (as paths 7, 8, 13);
//   a removal that does not happen fails the path. Then the month grid shows no shift at all, else the path is red.
// What stays on staging by design (as paths 7, 13, 16): the three stored proposals A, B, C and their audit lines. The app
// has no path that deletes a stored proposal (table `institution_draft_proposals`, no grant to `authenticated`, written
// only by its security definer commands), and a stored proposal shows no shift in the month grid, so it never blocks the
// setup loop (it counts only shifts in the grid, at most PATH18_MAX_MONTHS months). Older stored proposals of earlier
// runs are older than A, B, C, so the 0199 supersede rule never refuses C because of them.
// HEIM-VIEWS: the month is shown per station; the home's month is the union of the station months. A code marked «°»
// is a shift on another station (it is read in that station's own month), so every shift is counted exactly once.
const monthCells = async (page: Page, from: string, to: string) => {
  await expect(page.getByTestId("heim-month")).toBeVisible();
  const days = daysOfMonth(from, to);
  const out = new Map<string, Map<string, string[]>>(); // person -> date -> codes
  const stations = await stationChoices(page);
  expect(stations.length, "staging-smoke path 18: the month view offers the home's stations").toBeGreaterThan(0);
  for (const name of stations) {
    // HEIM-VIEWS-F2 (UXR-381): the station select and «Zeigen» (a GET form, no server action to settle).
    await chooseStation(page, name);
    const grid = page.getByTestId("heim-month");
    await expect(grid).toBeVisible();
    for (const row of await grid.getByTestId("heim-month-row").all()) {
      const person = ((await row.locator("th a").textContent()) ?? "").trim();
      const cells = await row.locator("td").allTextContents();
      // One cell per day, then «Std.»: a grid of another month or a changed layout fails here, never silently.
      expect(cells.length, "staging-smoke path 18: the month grid has one cell per day and «Std.»").toBe(days.length + 1);
      const byDay = out.get(person) ?? new Map<string, string[]>();
      days.forEach((d, i) => byDay.set(d, [...(byDay.get(d) ?? []), ...monthCellCodes(cells[i]).filter((c) => !c.endsWith("°"))]));
      out.set(person, byDay);
    }
  }
  return out;
};
const daysOfMonth = (from: string, to: string) => {
  const out: string[] = [];
  for (let d = from; d <= to; d = addDays(d, 1)) out.push(d);
  return out;
};
const shiftsShown = (cells: Map<string, Map<string, string[]>>) =>
  [...cells.values()].reduce((n, byDay) => n + [...byDay.values()].reduce((m, codes) => m + codes.length, 0), 0);

test("path 18: the home changes one row of a month proposal by hand, takes it over, an older overlapping one is refused, then the month is reset (390 px)", async ({ page }) => {
  test.setTimeout(900_000);
  await page.setViewportSize({ width: 390, height: 900 });
  await signIn(page, "kunde");
  await gotoChecked(page, "/heim");
  await expect(page.getByRole("heading", { name: "Dienstplanung" })).toBeVisible();
  if (await page.getByTestId("heim-empty").isVisible()) {
    await clickAndSettle(page, page.getByTestId("heim-load-example"));
    await expect(page.getByTestId("heim-message")).toHaveText("Beispieldaten geladen (synthetisch).");
  }
  await fillMissingPlanningInputs(page);

  // Setup: a month in which the grid shows no shift.
  let from = monthStart(zurichDay(Date.now(), path18FirstDayOffset(offsets.day)));
  let to = "";
  for (let tries = 0; ; tries++) {
    to = addDays(monthStart(addDays(from, 31)), -1);
    await gotoChecked(page, `/heim?ansicht=monat&datum=${from}`);
    if (shiftsShown(await monthCells(page, from, to)) === 0) break;
    expect(tries, `staging-smoke path 18: ${PATH18_MAX_MONTHS} months in a row already show shifts (earlier reset failed)`).toBeLessThan(PATH18_MAX_MONTHS - 1);
    from = addDays(to, 1);
  }
  const draft = page.getByTestId("heim-draft");
  const propose = async (p: Page, url: string, period: "monat" | "woche") => {
    await gotoChecked(p, url);
    await clickAndSettle(p, p.getByTestId("heim-draft-start"));
    await expect(p).toHaveURL(new RegExp(`bereich=${period}`));
    await expect(p).toHaveURL(/vorschlag=[0-9a-f-]{36}/);
    await expect(p.getByTestId("heim-draft").getByTestId("heim-draft-summary")).toHaveText(/^\d+ Dienste? vorgeschlagen · /);
    return /vorschlag=([0-9a-f-]{36})/.exec(p.url())![1];
  };
  type Row = { date: string; station: string; shift: string; person: string };
  const read = async (): Promise<Row[]> => {
    const out: Row[] = [];
    for (const day of await draft.getByTestId("heim-draft-day").all()) {
      const date = (await day.getAttribute("data-date")) as string;
      for (const r of await day.getByTestId("heim-draft-row").all()) {
        out.push({ date, station: (await r.getAttribute("data-station")) as string, shift: (await r.getAttribute("data-shift")) as string,
                   person: (await r.getAttribute("data-person")) as string });
      }
    }
    return out;
  };
  // One row by hand (PO decision variant (a), #2057 comment 7323236565): another person on the first row that offers
  // one; only if no row offers one (the staging data of run 46721240050), row 0 is set to «— Dienst entfernen —», the
  // same hand change as path 13's fallback. The run log names which case ran (one line, synthetic home only).
  const changeOneRow = async (label: string): Promise<HandChange> => {
    const selects = draft.getByTestId("heim-draft-row-select");
    const options = await selects.evaluateAll((ss) => ss.map((s) => [...(s as HTMLSelectElement).options].map((o) => ({ value: o.value, text: o.textContent ?? "" }))));
    const change = path18HandChange(options);
    const row = draft.getByTestId("heim-draft-row").nth(change.index);
    const day = row.locator("xpath=ancestor::details[1]");
    if (!(await day.evaluate((d) => (d as HTMLDetailsElement).open))) await day.getByTestId("heim-draft-day-summary").click();
    await row.getByTestId("heim-draft-row-select").selectOption(change.kind === "person" ? change.value : "");
    console.log(`staging-smoke path 18 (${label}): hand change = ${change.kind === "person" ? "person changed on row " + change.index : "row 0 removed (no row offers another person)"}`);
    return change;
  };

  // Negative: the older month proposal A, still open in this tab, is refused after a newer week proposal B in another tab.
  const a = await propose(page, `/heim?ansicht=monat&datum=${from}`, "monat");
  expect((await read()).length, "staging-smoke path 18: the month proposal has rows").toBeGreaterThan(0);
  const other = await page.context().newPage();
  await other.setViewportSize({ width: 390, height: 900 });
  const b = await propose(other, `/heim?ansicht=woche&datum=${weekStart(addDays(from, 10))}`, "woche");
  await other.close();
  expect(b).not.toBe(a);
  await changeOneRow("proposal A");
  await submitAndWait(page, draft.getByTestId("heim-draft-apply-top"));
  // HD-TXT-F4 (UXR-367): the newest proposal B is a week, so the message names that week and that nothing was saved.
  const bWeek = weekStart(addDays(from, 10));
  await expect(page.getByTestId("heim-message")).toHaveText(
    messageText("proposal_superseded_other", { applied: 0, refused: 0, periodTitle: periodTitle("woche", bWeek, zurichDay(Date.now(), 0)) })!.text);
  await expect(page).toHaveURL(new RegExp(`vorschlag=${b}`));
  await gotoChecked(page, `/heim?ansicht=monat&datum=${from}`);
  expect(shiftsShown(await monthCells(page, from, to)), "staging-smoke path 18: the refused take-over wrote a shift").toBe(0);

  // Positive: a newer month proposal C, one row by hand, «übernehmen».
  const c = await propose(page, `/heim?ansicht=monat&datum=${from}`, "monat");
  expect(c).not.toBe(b);
  await expect(draft.getByTestId("heim-draft-mark")).toContainText("Vorschlag laut App");
  const shown = await read();
  const changed = await changeOneRow("proposal C");
  await submitAndWait(page, draft.getByTestId("heim-draft-apply-top"));
  await expect(page).toHaveURL(/ansicht=monat/);
  await expect(page).not.toHaveURL(/vorschlag=/);
  const message = page.getByTestId("heim-message");
  await expect(message).toHaveText(/^Vorschlag (teilweise )?übernommen: \d+ Dienste? eingeteilt/);
  await expect(page.getByTestId("heim-hand-changes")).toHaveText(/^1 Zeile von Hand geändert\./);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
  const applied = Number(/: (\d+) Dienste? eingeteilt/.exec((await message.textContent()) ?? "")![1]);
  const cells = await monthCells(page, from, to);
  const has = (r: Row) => (cells.get(r.person)?.get(r.date) ?? []).includes(r.shift);
  const at = shown[changed.index];
  // The proposed person does not hold the changed row in either case.
  expect(has(at), `staging-smoke path 18: the proposed person still holds the changed row (${at.date} ${at.shift})`).toBe(false);
  let expected: Row[];
  if (changed.kind === "person") {
    // The changed row stands in the grid with its new person.
    expected = shown.map((r, i) => (i === changed.index ? { ...r, person: changed.to } : r));
    expect(has(expected[changed.index]), `staging-smoke path 18: the changed row (${at.date} ${at.shift}) is not in the month grid with ${changed.to}`).toBe(true);
  } else {
    // The removed row is not taken over: every other row is expected, this one is not.
    expected = shown.filter((_, i) => i !== changed.index);
  }
  // Every applied shift is in the grid; a refused one (database re-check, «teilweise») is not, so the counts agree.
  const saved = expected.filter(has);
  expect(saved.length, "staging-smoke path 18: the month grid shows as many taken-over shifts as the message names").toBe(applied);
  expect(shiftsShown(cells), "staging-smoke path 18: the month grid shows a shift the take-over did not save").toBe(applied);

  // Reset: remove every saved shift in the opened shifts of the month; a removal that does not happen fails the path.
  const cellOf = (s: Row) => shiftCell(page, s.date, s.station, s.shift);
  const byCell = new Map<string, Row[]>();
  for (const s of saved) byCell.set(`${s.date}|${s.station}|${s.shift}`, [...(byCell.get(`${s.date}|${s.station}|${s.shift}`) ?? []), s]);
  expect(mondaysOverlapping(from, to).length).toBeGreaterThan(0);
  for (const rows of byCell.values()) {
    await openShift(page, rows[0].date, rows[0].station, rows[0].shift);
    for (const s of rows) {
      const chip = cellOf(s).getByTestId("heim-assigned").filter({ hasText: s.person });
      await expect(chip, `staging-smoke path 18 reset: ${s.date} ${s.station} ${s.shift} not found`).toHaveCount(1);
      await submitAndWait(page, chip.getByRole("button", { name: `${s.person} entfernen` }));
      await expect(page.getByTestId("heim-message")).toHaveText("Aus dem Dienst entfernt.");
      await expect(chip).toHaveCount(0);
    }
  }
  await gotoChecked(page, `/heim?ansicht=monat&datum=${from}`);
  expect(shiftsShown(await monthCells(page, from, to)), "staging-smoke path 18 reset: the month still shows shifts").toBe(0);
});


// HEIM-VIEWS path 22 runs before 19–21: those need the station secrets and stay the last tests (STG-SMK-PRE).
// HEIM-VIEWS path 22 (founder order 2026-12-02, #1994 7356737606; brief docs/agents/briefs/HEIM-VIEWS.md criterion 10;
// STAGING 3a): the views of the design canvas in the real staging app, read only. The home lead lands on the overview
// (A1: «Zu erledigen», seven day fields per station), opens Rhein 2 (A2 week), opens one shift in the panel, switches to
// the day (A3), opens a person's month (P1) and its A4 print (P2). Nothing is written on staging.
test("path 22: the home lead reads the overview, opens a station, a shift and the day, then a person's month and its print (390 px)", async ({ page }) => {
  test.setTimeout(300_000);
  await page.setViewportSize({ width: 390, height: 844 });
  const day = addDays(weekStart(zurichDay(Date.now(), 1750 + 7 * (offsets.day - 40))), 2);

  await signIn(page, "kunde");
  await gotoChecked(page, "/heim");
  await expect(page.getByRole("heading", { name: "Dienstplanung" })).toBeVisible();
  if (await page.getByTestId("heim-empty").isVisible()) {
    await clickAndSettle(page, page.getByTestId("heim-load-example"));
    await expect(page.getByTestId("heim-message")).toHaveText("Beispieldaten geladen (synthetisch).");
  }
  await expect(page.getByTestId("heim-overview")).toBeVisible();
  await expect(page.getByRole("navigation", { name: "Ansicht" }).getByTestId("heim-area-link"))
    .toHaveText(["Übersicht", "Stationen", "Mitarbeitende", "Einstellungen"]);

  // HEIM-VIEWS-F2 (criteria 3 and 4): «Zu erledigen» names its window, lists only today … today + 13, and (n) counts its
  // items and the planner lines inside it. Read only.
  const today = zurichDay();
  const list = page.getByTestId("heim-todo-list");
  await expect(list.getByRole("heading", { level: 3 })).toContainText("Zu erledigen · nächste 14 Tage");
  for (const d of await list.getByTestId("heim-todo").evaluateAll((els) => els.map((e) => e.getAttribute("data-date") ?? ""))) {
    expect(d >= today && d <= addDays(today, 13), `staging-smoke path 22: to-do on ${d} outside the 14 days`).toBe(true);
  }
  const lines = (await list.getByTestId("heim-hours-unknown-count").count())
    + (await list.locator('[data-testid="heim-not-considered"], [data-testid="heim-not-considered-failed"]').count());
  await expect(list.getByTestId("heim-todo-count")).toHaveText(`(${(await list.getByTestId("heim-todo").count()) + lines})`);

  await gotoChecked(page, `/heim?ansicht=uebersicht&datum=${day}`);
  await expect(page.getByTestId("heim-todo-list")).toBeVisible();
  const card = page.getByTestId("heim-station-card").filter({ hasText: "Rhein 2" });
  await expect(card.getByTestId("heim-day-field")).toHaveCount(7);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);

  await clickAndSettle(page, card.getByTestId("heim-station-open"));
  await expect(page.getByTestId("heim-station-view")).toHaveAttribute("data-station", "Rhein 2");
  await expect(page.getByTestId("heim-week-table").locator("form")).toHaveCount(0);
  // HEIM-VIEWS-F2 criterion 5 (UXR-381): at 390 × 844 the gap line and the first shift of the week are in the first screen.
  await expect(page.getByTestId("heim-week-gaps")).toBeInViewport();
  await expect(page.getByTestId("heim-week-cell").first()).toBeInViewport();
  // Criterion 1 (CGR-321 (a)): a rule sign in the week always carries its words (sign and words, never colour alone).
  for (const sign of await page.getByTestId("heim-week-table").getByTestId("heim-rule-sign").all()) {
    await expect(sign).toHaveText(/^⚠\s*(Regel verletzt, nicht bestätigt|Regelverletzung von Hand bestätigt)$/);
  }
  await clickAndSettle(page, weekCell(page, day, "Rhein 2", "F"));
  await expect(shiftCell(page, day, "Rhein 2", "F")).toBeVisible();
  // UXR-380: on the phone the opened shift is brought into view with the focus on its heading.
  await expect(page.getByTestId("heim-shift-panel")).toBeInViewport();
  await expect(page.getByTestId("heim-shift-panel-title")).toBeFocused();
  await expect(shiftCell(page, day, "Rhein 2", "F").getByTestId("heim-cell-status")).toBeVisible();
  // Criterion 6 (UXR-386): the opened shift names its time and its requirement once.
  await expect(page.getByTestId("heim-shift-panel").getByTestId("heim-cell-times")).toHaveCount(1);
  const req = ((await page.getByTestId("heim-shift-panel-requirement").innerText()).split(" · ").slice(1).join(" · ")).trim();
  expect(req.length, "staging-smoke path 22: the opened shift names its requirement").toBeGreaterThan(0);
  expect(await shiftCell(page, day, "Rhein 2", "F").innerText()).not.toContain(req);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
  // Criterion 7 (UXR-387): «Dienst schliessen» returns the keyboard focus to the shift's box.
  await clickAndSettle(page, page.getByTestId("heim-shift-close"));
  await expect(page.getByTestId("heim-shift-panel")).toHaveCount(0);
  await expect(weekCell(page, day, "Rhein 2", "F")).toBeFocused();

  await clickAndSettle(page, page.getByRole("navigation", { name: "Zeitraum" }).getByRole("link", { name: "Tag" }));
  await expect(page.getByTestId("heim-day-list")).toHaveAttribute("data-date", day);
  await expect(page.getByTestId("heim-day-shift").first()).toBeVisible();

  await gotoChecked(page, `/heim?ansicht=personal&datum=${day}`);
  await page.getByTestId("heim-staff-link").filter({ hasText: "Anna Muster" }).first().click();
  await expect(page.getByTestId("heim-person-days")).toBeVisible();
  await expect(page.locator(`[data-testid="heim-person-day"][data-date="${day}"]`)).toBeVisible();
  await clickAndSettle(page, page.getByTestId("heim-person-print"));
  await expect(page.getByTestId("heim-print-person")).toContainText("Anna Muster");
  expect(await page.getByTestId("heim-print-row").count()).toBeGreaterThanOrEqual(28);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
});

// SIGN-IN-WAIT-F1 path 27 (brief docs/agents/briefs/SIGN-IN-WAIT-F1.md, ADR-275): «Abmelden» on /start is an ordinary
// POST to /auth/sign-out of our own site. This path proves on Render what CI cannot: the Origin check of the route
// accepts the browser's own request behind Render's proxy (a 403 would leave her signed in, and the page would say so).
// Reads only; it writes no care, plan or billing data. Account `pflegeNord` (named by `po` on #2811, 2026-12-18 09:39;
// the log says so in one sentence): «Abmelden» ends her session on all devices (SIGN-OUT-SCOPE, OPEN). It runs after the last path that signs
// in as `pflegeNord` and before the station paths, which stay last (STG-SMK-PRE); tests/unit/smk-order.test.ts holds
// both. A red path 27 leaves at most the station paths to the rerun. The next run signs in afresh. No day window. The Supabase answer is not asserted: if the staging database stalls, the route gives up after 1.5 s and
// /login names it; that is the agreed behaviour, logged as `[smoke-action]`, never a silent pass of the sign-out itself.
//
// SIGNED-OUT-SAID (brief docs/agents/briefs/SIGNED-OUT-SAID.md, A5; ADR-278): the same sign-out is the «session ended
// elsewhere» of her other device. Before the tap, a second browser (its own cookies, 390 px) signs in as `pflegeNord` and
// opens /field. When the end on the server is confirmed, that second browser must show /login with «Du bist abgemeldet»
// within 60 s (one signal poll), the heading focused, and no visit card. When it is not confirmed (the database stalled),
// the log says so and the second half is not claimed. No extra sign-out: the one of path 27 is the end it watches. The
// «not available» half (the sign-in service gives no answer) cannot be caused on staging without a fault switch, which
// A5 rules out; the e2e case covers it.
test("path 27: the nurse opens /start and taps «Abmelden»: the app accepts it, /login opens, and her day no longer opens (390 px)", async ({ page, browser }) => {
  test.setTimeout(180_000);
  // Her other device: its own browser context, so its own cookies (and its own session on the server).
  const other = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const elsewhere = await other.newPage();
  try {
    await signIn(elsewhere, "pflegeNord");
    await gotoChecked(elsewhere, "/field");
    expect(new URL(elsewhere.url()).pathname, "path 27: her other device has her day open").toBe("/field");
    await expect(elsewhere.getByTestId("hydration-gate")).toHaveAttribute("data-hydrated", "true");
    // #2806 proposal (2), brief «Staging»: which key signed her token; only `alg` and `kid`, never the token.
    console.log(tokenHeaderLine(await other.cookies(), "path 27"));

    await page.setViewportSize({ width: 390, height: 844 });
    await signIn(page, "pflegeNord");
    await gotoChecked(page, "/start");
    const notice = page.getByTestId("start-not-loaded");
    // UXR-464: the heading takes the focus after a full load; it also tells that the page's script has loaded, so the
    // tap below goes through the page's own request (the path that never waits behind «Erneut laden»).
    await expect(notice.getByRole("heading", { level: 1, name: "Die Anmeldung hat funktioniert." }), "path 27: heading focused").toBeFocused();
    expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);

    const answered = page.waitForResponse((r) => r.request().method() === "POST" && new URL(r.url()).pathname === "/auth/sign-out", { timeout: ACTION_BUDGET_MS });
    const button = notice.getByRole("button", { name: "Abmelden", exact: true });
    const tapped = Date.now();
    await button.click(); // waits for its own answer above (R6), not for a text
    const answer = await answered;
    console.log(`[smoke-action] path 27: /auth/sign-out answered ${answer.status()} after ${Date.now() - tapped} ms (run at ${zurichWallNow()} Zurich)`);
    expect(answer.status(), "path 27: the route accepts the request of our own site behind Render's proxy").toBe(200);
    console.log(path27SignOutScopeLine("pflegeNord"));
    await waitForURLChecked(page, (url) => url.pathname === "/login");
    await expect(page.getByRole("button", { name: "Anmelden" })).toBeVisible();
    const unconfirmed = await page.getByTestId("sign-out-unconfirmed").count();
    console.log(`[smoke-action] path 27: end of the session on the server ${unconfirmed > 0 ? "NOT confirmed (line shown on /login)" : "confirmed"}`);

    // This device is signed out: her day leads back to the sign-in.
    await gotoChecked(page, "/field");
    expect(new URL(page.url()).pathname, "path 27: /field after «Abmelden» leads to /login").toBe("/login");

    // SIGNED-OUT-SAID: her other device learns it within one signal poll and says so on /login.
    if (unconfirmed > 0) {
      console.log("[smoke-action] path 27: signed-out words on the other device NOT checked (the end on the server was not confirmed)");
      return;
    }
    const noticed = Date.now();
    await expect.poll(() => new URL(elsewhere.url()).pathname, { timeout: 60_000, message: "path 27: the other device within one poll" }).toBe("/login");
    await waitForURLChecked(elsewhere, (url) => url.pathname === "/login");
    console.log(`[smoke-action] path 27: the other device left /field for /login after ${Date.now() - noticed} ms`);
    const heading = elsewhere.getByRole("heading", { name: "Du bist abgemeldet" });
    await expect(heading, "path 27: /login on the other device says she is signed out").toBeVisible();
    await expect(heading, "path 27: the heading has the focus").toBeFocused();
    await expect(elsewhere.getByRole("article"), "path 27: no visit card on /login").toHaveCount(0);
    expect(await elsewhere.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
  } finally {
    await other.close();
  }
});

// HEIM-ACL paths 19–21 (founder decision FE-148, brief docs/agents/briefs/HEIM-ACL.md criterion 10): one path per new
// role, with the three station accounts the founder made by hand on staging (FE-067) and their own passwords.
//   19 station lead of Rhein 2: own login → only Rhein 2 → a forged command (assign form's station set to Rhein 1 in
//      the browser) is refused by the database → she records a vacation for Ben Beispiel far ahead;
//   20 staff member of Rhein 2: own login → only Rhein 2 → no form → Ben's vacation only as «abwesend», no kind;
//   21 station lead of Rhein 1: own login → only Rhein 1; then the clean-up: Ben's absence removed, all three accesses
//      withdrawn by the lead, and the staff member sees no home any more.
// Paths run in this order (one worker). Each path gives the accesses it needs again (idempotent), so a red path does
// not turn the next one red; 21 withdraws whatever is left. Writes on staging: three accesses and one absence, all
// removed in 21.
const station = () => stationSmokeAccounts(process.env);
const heimAclDay = () => zurichDay(Date.now(), 1700 + 7 * (offsets.day - 40));

async function signInAs(page: Page, who: { email: string; password: string }) {
  await page.context().clearCookies();
  await gotoChecked(page, "/login");
  await page.getByLabel("E-Mail").fill(who.email);
  await page.getByLabel("Passwort").fill(who.password);
  await page.getByRole("button", { name: "Anmelden" }).click();
  await waitForURLChecked(page, (url) => !url.pathname.startsWith("/login"));
}

async function heimAclGrant(page: Page, email: string, role: string, stationName: string) {
  await gotoChecked(page, "/heim?ansicht=einstellungen");
  const row = page.getByTestId("heim-access-member").filter({ hasText: email });
  if ((await row.count()) > 0 && (await row.innerText()).includes(`${role} · Station ${stationName}`)) return;
  const form = page.getByTestId("heim-access-form");
  await form.getByTestId("heim-access-email").fill(email);
  await form.getByTestId("heim-access-role").selectOption({ label: role });
  await form.getByTestId("heim-access-station").selectOption({ label: stationName });
  await submitAndWait(page, form.getByTestId("heim-access-grant"), "grant");
  await expect(page.getByTestId("heim-message")).toHaveText(messageText("access_granted")!.text);
  await expect(row).toContainText(`${role} · Station ${stationName}`);
}

async function heimAclLeadSetup(page: Page) {
  await signIn(page, "kunde");
  await gotoChecked(page, "/heim");
  await expect(page.getByRole("heading", { name: "Dienstplanung" })).toBeVisible();
  if (await page.getByTestId("heim-empty").isVisible()) {
    await clickAndSettle(page, page.getByTestId("heim-load-example"));
    await expect(page.getByTestId("heim-message")).toHaveText("Beispieldaten geladen (synthetisch).");
  }
  await expect(page.getByTestId("heim-scope")).toHaveText("Heimleitung · alle Stationen");
  const s = station();
  await heimAclGrant(page, s.stationLead.email, "Stationsleitung", "Rhein 2");
  await heimAclGrant(page, s.staff.email, "Mitarbeitende", "Rhein 2");
  await heimAclGrant(page, s.stationLeadB.email, "Stationsleitung", "Rhein 1");
  const rhein1 = await page.getByTestId("heim-access-station").locator("option", { hasText: "Rhein 1" }).getAttribute("value");
  expect(rhein1, "staging-smoke path 19: the id of Rhein 1 from the lead's form").toMatch(/^[0-9a-f-]{36}$/);
  return rhein1 as string;
}

async function heimAclOnly(page: Page, stationName: string) {
  // HEIM-VIEWS: the station week's boxes and the station switch.
  await expect(page.locator('[data-testid="heim-week-cell"]').first()).toBeVisible();
  await expect(page.locator(`[data-testid="heim-week-cell"]:not([data-station="${stationName}"])`)).toHaveCount(0);
  await expect(page.getByTestId("heim-station-select").locator("option")).toHaveCount(1);
  await expect(page.getByTestId("heim-station-select").locator("option")).toHaveText([stationName]);
}

// AG-1 S6 (contract docs/engineering/contract-drafts/AG-1.md §2 S6; FE-175 (b); T-1, T-2, T-5, T-7): one client per
// kind signs in on staging and reads /order; the home client reads no /heim data. Read-only: no order is placed. It runs
// before the station paths 19–21, which stay the last tests (STG-SMK-PRE). Without STAGING_SMOKE_PW_AG1 the workflow
// leaves it out by name (scripts/staging-smoke-preconditions.mjs, «Vorbedingung fehlt», never green, never a silent
// skip); started anyway (a local run without the secret), it fails with AG1_NOT_RUN.
test("path 28: a household, a hospital ward and a home client each read their own /order; the home client reads no /heim (390 px)", async ({ page }) => {
  if (!ag1) throw new Error(AG1_NOT_RUN);
  const who = ag1;
  await page.setViewportSize({ width: 390, height: 900 });

  await signInAs(page, who.household);
  await gotoChecked(page, "/order");
  await expect(page.getByTestId("order-account"), "path 28: household account").toHaveAttribute("data-kind", "household");
  await expect(page.getByRole("form", { name: "Auftrag" }), "path 28: household form").toBeVisible();
  await expect(page.getByTestId("order-closed")).toHaveCount(0);
  await expect(page.getByRole("main"), "path 28: no home words for a household").not.toContainText("Dienstplan");
  // AG-2 S6 (contract AG-2.md §3 S6), read-only like the rest of the path: no care request is sent on staging. The
  // household asks for herself; the request for another person stays locked (AG-Q2) and the send waits for the for-self
  // confirmation.
  const care = page.getByTestId("care-request");
  await expect(care, "path 28 (AG-2): household care request section").toHaveAttribute("data-kind", "self");
  await expect(page.getByTestId("care-request-locked"), "path 28 (AG-2): request for another person locked").toContainText("Für eine andere Person anfragen");
  await expect(page.getByTestId("care-request-send"), "path 28 (AG-2): no send before the for-self confirmation").toBeDisabled();

  await signInAs(page, who.hospital_ward);
  await gotoChecked(page, "/order");
  await expect(page.getByTestId("order-account"), "path 28: hospital ward account").toHaveAttribute("data-kind", "hospital_ward");
  await expect(page.getByTestId("order-closed"), "path 28: ordering closed for a hospital ward").toHaveAttribute("data-reason", "hospital_ward");
  await expect(page.getByRole("form", { name: "Auftrag" }), "path 28: no shift form for a hospital ward").toHaveCount(0);
  await expect(page.getByTestId("care-request"), "path 28 (AG-2): hospital ward reports a discharge").toHaveAttribute("data-kind", "hospital_discharge");
  await expect(page.getByTestId("care-request-locked"), "path 28 (AG-2): acute and transitional care locked").toContainText("Akut- und Übergangspflege");

  await signInAs(page, who.home);
  await gotoChecked(page, "/order");
  await expect(page.getByTestId("order-account"), "path 28: home account").toHaveAttribute("data-kind", "home");
  await expect(page.getByRole("form", { name: "Auftrag" }), "path 28: home form").toBeVisible();
  await expect(page.getByTestId("care-request"), "path 28 (AG-2): no care request path for a home client").toHaveCount(0);
  await gotoChecked(page, "/heim");
  await expect(page.getByTestId("heim-no-institution"), "path 28 (T-2): a home client who is not a home lead reads no /heim").toBeVisible();
  await expect(page.getByRole("main")).not.toContainText("Testheim Rhein");
  console.log("[smoke-action] path 28: household, hospital ward and home client read their own /order and care request section (AG-2); /heim closed to the client");
});

// AG-2 S6 sending path (contract docs/engineering/contract-drafts/AG-2.md §3 S6; FE-175 (b), AG-Q1, D-AG2-1 (a),
// AUT-485): the household asks for care at home for herself (390 px) and reads «Eingegangen»; Operations of org S reads
// the source in words, states the need and opens the case; the Basel nurse reads the offer with the need's source and no
// client name, takes it, reads that the needs assessment comes first (no care minutes before it), and closes the case;
// the household reads «Fall abgeschlossen» and nothing of the team. Own records only (target.ts, path29WishedOffset):
// the run acts on the one card and the one offer with its own wished start and on the case with its own name; older
// residue is counted in a `[smoke-residue]` line, never touched. An unfinished run's case is closed by the afterEach
// below (the offer is taken first if the run stopped before the take). Runs before the station paths 19–21 (STG-SMK-PRE).
let path29Own: { wished: string; client: string; stage: "send-pressed" | "converted" | "taken" } | null = null;

test("path 29: a household asks for care for herself → Operations states the need and opens the case → the Basel team reads its source, takes it, the assessment comes first → closed; the household reads «Fall abgeschlossen» (390 px)", async ({ page }) => {
  test.setTimeout(PATH29_LIMIT_MS);
  const notRun = ag2SendNotRun(process.env);
  if (notRun || !ag1) throw new Error(notRun ?? AG1_NOT_RUN);
  const household = ag1.household;
  const { ops } = teamFlow();
  const run = Number(process.env.GITHUB_RUN_NUMBER ?? 0);
  const wished = zurichDay(Date.now(), path29WishedOffset(run, path29Pass(process.env)));
  const { first, last } = path29Names(run, Number(process.env.GITHUB_RUN_ATTEMPT ?? 1), Date.now());
  const client = `${first} ${last}`;
  const startLine = path29IntakeStartLine(wished);
  const intakeCards = (p: Page) => p.getByRole("article", { name: `Anfrage ${AG2_SELF_TITLE}`, exact: true }).filter({ hasText: AG2_SELF_SOURCE });
  const teamOffers = (p: Page) => p.getByRole("article", { name: `Anfrage ${AG2_SELF_OFFER_TITLE}`, exact: true }).filter({ has: p.getByTestId("services-source") });

  // ── Residue before the send (counts only, nothing is touched) ───────────────────────────────────────────────────
  await page.setViewportSize({ width: 1280, height: 900 });
  await signInAs(page, ops);
  await gotoChecked(page, "/intake");
  await expect(page.getByRole("form", { name: "Neue Anfrage" }), "path 29: Operations reads /intake").toBeVisible();
  const intakeBefore = await intakeCards(page).count();
  await page.setViewportSize({ width: 390, height: 844 });
  await signIn(page, "pflegeBs");
  await gotoChecked(page, "/team");
  await expect(page.getByRole("region", { name: "Abrechnungsvorschau" }), "path 29: her /team page is read").toBeVisible();
  console.log(path29ResidueLine(intakeBefore, await teamOffers(page).count()));

  // ── 1. The household sends her request for herself (390 px) and reads «Eingegangen» ─────────────────────────────
  await page.setViewportSize({ width: 390, height: 900 });
  await signInAs(page, household);
  await gotoChecked(page, "/order");
  await expect(page.getByTestId("care-request"), "path 29: household care request section").toHaveAttribute("data-kind", "self");
  await page.getByTestId("care-request-for-self").check();
  await page.getByTestId("care-request-postcode").selectOption(AG2_SEND_POSTCODE);
  await page.getByTestId("care-request-start").fill(wished);
  await page.getByTestId("care-request-urgency").selectOption("mittel");
  // Marked before the press: a send that lands while its «sent» text comes late is still named by the afterEach.
  path29Own = { wished, client, stage: "send-pressed" };
  await clickAndSettle(page, page.getByTestId("care-request-send"), "path 29 care request");
  await expect(page.getByTestId("care-request-sent"), "path 29: the request is sent").toHaveText("Anfrage gesendet.");
  await expect(page.getByTestId("care-request-error")).toHaveCount(0);
  // client_care_requests() lists the newest first: her new request is the first row.
  const newest = page.getByTestId("care-request-row").first();
  await expect(newest, "path 29: her new request is received").toHaveAttribute("data-state", "received");
  await expect(newest).toContainText(AG2_SEND_POSTCODE);
  await expect(newest).toContainText("Eingegangen");

  // ── 2. Operations: the source in words, the need stated (D-AG2-1 (a)), the case opened ──────────────────────────
  await page.setViewportSize({ width: 1280, height: 900 });
  await signInAs(page, ops);
  await gotoChecked(page, "/intake");
  const own = intakeCards(page).filter({ hasText: startLine });
  const ownError = path29OwnCardError("/intake", await own.count());
  if (ownError) throw new Error(ownError);
  await expect(own.getByTestId("urgency-source"), "path 29: urgency with its source").toHaveText("Dringlichkeit: mittel (vom Zuweiser angegeben)");
  await expect(own, "path 29: the household chose no care content").not.toContainText("Leistungen:");
  await clickAndSettle(page, own.getByRole("button", { name: "Prüfen und in Fall überführen" }));
  await own.getByLabel("Vorname").fill(first);
  await own.getByLabel("Nachname").fill(last);
  await own.getByLabel("Wohngemeinde").fill("Basel");
  await own.getByLabel("Kanton").selectOption("BS");
  await own.getByLabel("Krankenversicherer").fill("Testkasse");
  await own.getByLabel("Versicherungsart").selectOption("KVG");
  await own.getByLabel("Gewünschter Beginn").fill(wished);
  await own.getByLabel("Pflegebedarf (Leistungen, mit Komma getrennt)").fill("Grundpflege");
  await own.getByRole("checkbox").check();
  await clickAndSettle(page, own.getByRole("button", { name: "Fall eröffnen" }), "path 29 open case");
  // Ready: the team search opens at once, so neither the request nor a case in intake stays on the page.
  await expect(own, "path 29: the request became a case").toHaveCount(0);
  await expect(page.getByRole("article", { name: `Fall in Aufnahme ${client}` }), "path 29: the case does not wait in intake").toHaveCount(0);
  path29Own = { wished, client, stage: "converted" };

  // ── 3. The Basel nurse reads the offer with the need's source (AUT-485) and no client name, and takes it ──────────
  await page.setViewportSize({ width: 390, height: 844 });
  await signIn(page, "pflegeBs");
  await gotoChecked(page, "/team");
  const offer = teamOffers(page).filter({ hasText: formatDayLabel(wished) });
  const offerError = path29OwnCardError("/team", await offer.count());
  if (offerError) throw new Error(offerError);
  await expect(offer).toContainText("für Testteam Basel");
  await expect(offer.getByTestId("services-source"), "path 29 (AUT-485): the need's source").toHaveText("Leistungen: Grundpflege (von Operations erfasst, vor der Abklärung)");
  await expect(offer.getByTestId("need-changed"), "path 29 (AUT-484): the need did not change").toHaveCount(0);
  await expect(page.locator("body"), "path 29: the offer names no client").not.toContainText(last);
  await tapWriteAndSettle(page, offer.getByRole("button", { name: "Fall übernehmen" }), "path 29 take case");
  const take = await offerTaken(page, offer, "path 29 take case");
  path29Own = { wished, client, stage: "taken" };

  // ── 4. The needs assessment comes first (AG-Q1): no care minutes can be planned before it (nothing is saved) ─────
  const teamCase = page.getByRole("article", { name: `Fall ${client}`, exact: true });
  await expect(teamCase).toContainText("Testteam Basel");
  await expect(teamCase, "path 29: the assessment is pending").toContainText("Bedarfsabklärung ausstehend");
  await logTake(take, offer);
  await clickAndSettle(page, teamCase.getByRole("button", { name: "Abklärungsbesuch planen" }));
  await expect(teamCase.getByRole("form", { name: "Einsatz planen" }).getByLabel("B", { exact: true }), "path 29: no care visit before the assessment").toBeDisabled();

  // ── 5. She closes the case; the household reads «Fall abgeschlossen», never «Fall eröffnet», and nothing of the team ─
  await gotoChecked(page, "/team");
  expect(await closeTeamCase(page, 29, client, "Ende des Testlaufs"), "path 29: her case is on /team and is closed").toBe(true);
  path29Own = null;
  await page.setViewportSize({ width: 390, height: 900 });
  await signInAs(page, household);
  await gotoChecked(page, "/order");
  const closed = page.getByTestId("care-request-row").first();
  await expect(closed, "path 29: her request reads the closed case").toHaveAttribute("data-state", "case_closed");
  await expect(closed).toContainText("Fall abgeschlossen");
  await expect(closed).not.toContainText("Fall eröffnet");
  await expect(page.getByTestId("care-requests")).not.toContainText("Testteam");
  await expect(page.getByTestId("care-requests")).not.toContainText(last);
  console.log("[smoke-action] path 29: household request → Operations stated the need → Basel team read the source, took the case, assessment first → closed; the household reads «Fall abgeschlossen»");
});

/**
 * Path 29's own clean-up after a failed or timed-out body (Playwright runs afterEach also after a time-out, see OwnCases):
 * a taken case is closed; an offer the run opened but did not take is taken (only the offer with the run's wished start)
 * and closed. A request that was sent but never converted is withdrawn by the household (AG-2, migration 0263).
 * Never throws; one `[smoke-residue]` line.
 */
test.afterEach(async ({ browser }, info) => {
  if (!/^path 29:/.test(info.title)) return;
  const own = path29Own;
  path29Own = null;
  if (own === null) return console.log("[smoke-residue] path 29: own clean-up: 0 case(s) to close");
  const started = Date.now();
  const context = await browser.newContext({ baseURL: info.project.use.baseURL, viewport: { width: 390, height: 844 } });
  try {
    const page = await context.newPage();
    page.setDefaultTimeout(20_000);
    page.setDefaultNavigationTimeout(90_000);
    if (own.stage === "send-pressed") {
      // AG-2 withdrawal (migration 0263): sent but not converted. The household withdraws her own request, the one row
      // with this run's wished start that still has no case; a converted one is left to the case clean-up of a rerun.
      if (!ag1) return console.log("[smoke-residue] path 29: own clean-up: send pressed, no household account (AG-1 secret missing); nothing withdrawn");
      await signInAs(page, ag1.household);
      await gotoChecked(page, "/order");
      await expect(page.getByTestId("care-request")).toHaveAttribute("data-kind", "self");
      const row = page.getByTestId("care-request-row").filter({ hasText: path29RowDay(own.wished) })
        .and(page.locator('[data-state="received"], [data-state="in_review"]'));
      const open = await row.count();
      if (open === 1) {
        // «ask» only opens the question on the page (no request); «confirm» is the onClick write.
        await clickAndSettle(page, row.getByTestId("care-request-withdraw-ask"), "path 29 clean-up withdraw ask");
        await tapWriteAndSettle(page, row.getByTestId("care-request-withdraw-confirm"), "path 29 clean-up withdraw");
        await expect(page.getByTestId("care-request-row").filter({ hasText: path29RowDay(own.wished) }).first())
          .toHaveAttribute("data-state", "withdrawn");
      }
      return console.log(open > 1
        ? `[smoke-residue] path 29: own clean-up: send pressed, ${open} open rows with this wished start on /order, none touched`
        : path29WithdrawLine(open === 1 ? 1 : 0, Date.now() - started));
    }
    await signIn(page, "pflegeBs");
    await gotoChecked(page, "/team");
    await expect(page.getByRole("region", { name: "Abrechnungsvorschau" })).toBeVisible();
    if (own.stage === "converted") {
      const offer = page.getByRole("article", { name: `Anfrage ${AG2_SELF_OFFER_TITLE}`, exact: true })
        .filter({ has: page.getByTestId("services-source") }).filter({ hasText: formatDayLabel(own.wished) });
      if ((await offer.count()) === 1) {
        await tapWriteAndSettle(page, offer.getByRole("button", { name: "Fall übernehmen" }), "path 29 clean-up take");
        await offerTaken(page, offer, "path 29 clean-up take");
        await gotoChecked(page, "/team");
      }
    }
    const closed = await closeTeamCase(page, 29, own.client, "Eigener Testfall nach Abbruch");
    console.log(`[smoke-residue] path 29: own clean-up: ${closed ? 1 : 0} case(s) closed in ${Date.now() - started} ms${closed ? "" : " (not on her /team list)"}`);
  } catch (failed) {
    const reason = (failed instanceof Error ? failed.message : String(failed)).split("\n")[0];
    console.log(`[smoke-residue] path 29: own clean-up FAILED after ${Date.now() - started} ms: ${reason}`);
  } finally {
    await context.close().catch(() => undefined);
  }
});

test("path 19: station lead of Rhein 2 signs in, sees only Rhein 2, a forged command for Rhein 1 is refused (390 px)", async ({ page }) => {
  test.setTimeout(300_000);
  await page.setViewportSize({ width: 390, height: 900 });
  const rhein1 = await heimAclLeadSetup(page);
  const day = heimAclDay();
  const week = `/heim?ansicht=woche&datum=${day}`;

  await signInAs(page, station().stationLead);
  await expect(page).toHaveURL(/\/heim/);
  await expect(page.getByTestId("heim-scope")).toHaveText("Stationsleitung · Station Rhein 2");
  // The plan's own view menu (the app shell has an account item «Einstellungen» for everyone).
  await expect(page.getByRole("navigation", { name: "Ansicht" }).getByRole("link", { name: "Einstellungen" })).toHaveCount(0);
  await gotoChecked(page, week);
  await heimAclOnly(page, "Rhein 2");
  const html = await (await page.request.get(week)).text();
  expect(html, "staging-smoke path 19: the served page names Rhein 1").not.toContain("Rhein 1");
  await openShift(page, day, "Rhein 2", "F");
  const forged = shiftCell(page, day, "Rhein 2", "F").locator("form").filter({ has: page.getByTestId("heim-assign") });
  await forged.getByTestId("heim-assign-select").selectOption({ label: "Ben Beispiel (FaGe)" });
  await forged.locator('input[name="station"]').evaluate((el, id) => { (el as HTMLInputElement).value = id as string; }, rhein1);
  await submitAndWait(page, forged.getByTestId("heim-assign"), "forged assign");
  await expect(page.getByTestId("heim-message")).toHaveText(messageText("rejected")!.text);

  await gotoChecked(page, `/heim?ansicht=personal&datum=${day}`);
  await clickAndSettle(page, page.getByTestId("heim-staff-link").filter({ hasText: "Ben Beispiel" }));
  if ((await page.locator(`[data-testid="heim-person-day"][data-date="${day}"]`).innerText()).includes("abwesend")) return;
  await openPersonEdit(page);
  const absence = page.getByTestId("heim-absence-form");
  await absence.locator('input[name="from"]').fill(day);
  await absence.locator('input[name="to"]').fill(day);
  await absence.getByTestId("heim-absence-kind").selectOption({ label: "Ferien" });
  await submitAndWait(page, absence.getByRole("button", { name: "Abwesenheit erfassen" }), "absence");
  await expect(page.getByTestId("heim-message")).toHaveText(messageText("absence")!.text);
});

test("path 20: staff member of Rhein 2 signs in, sees only Rhein 2, changes nothing, the vacation only as «abwesend» (390 px)", async ({ page }) => {
  test.setTimeout(300_000);
  await page.setViewportSize({ width: 390, height: 900 });
  await heimAclLeadSetup(page);
  const day = heimAclDay();

  await signInAs(page, station().staff);
  await expect(page).toHaveURL(/\/heim/);
  await expect(page.getByTestId("heim-scope")).toHaveText("Mitarbeitende · Station Rhein 2");
  await gotoChecked(page, `/heim?ansicht=woche&datum=${day}`);
  await heimAclOnly(page, "Rhein 2");
  // HEIM-VIEWS: an opened shift has no form that would write.
  await openShift(page, day, "Rhein 2", "F");
  await expect(page.getByTestId("heim-shift-panel").locator("form")).toHaveCount(0);
  await expect(page.getByTestId("heim-assign")).toHaveCount(0);
  await expect(page.getByRole("button", { name: /entfernen/ })).toHaveCount(0);
  await gotoChecked(page, `/heim?ansicht=personal&datum=${day}`);
  await clickAndSettle(page, page.getByTestId("heim-staff-link").filter({ hasText: "Ben Beispiel" }));
  await expect(page.locator(`[data-testid="heim-person-day"][data-date="${day}"]`)).toContainText("abwesend");
  await expect(page.getByTestId("heim-absence-form")).toHaveCount(0);
  await expect(page.getByTestId("heim-person-edit")).toHaveCount(0);
  expect(await (await page.request.get(page.url())).text(), "staging-smoke path 20: the kind of an absence reached the staff member").not.toContain("Ferien");
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
});

test("path 21: station lead of Rhein 1 sees only Rhein 1; clean-up: absence removed, all accesses withdrawn (390 px)", async ({ page }) => {
  test.setTimeout(300_000);
  await page.setViewportSize({ width: 390, height: 900 });
  await heimAclLeadSetup(page);
  const day = heimAclDay();
  const s = station();

  await signInAs(page, s.stationLeadB);
  await expect(page.getByTestId("heim-scope")).toHaveText("Stationsleitung · Station Rhein 1");
  await gotoChecked(page, `/heim?ansicht=woche&datum=${day}`);
  await heimAclOnly(page, "Rhein 1");
  expect(await (await page.request.get(page.url())).text(), "staging-smoke path 21: the served page names Rhein 2").not.toContain("Rhein 2");

  await signInAs(page, s.stationLead);
  await gotoChecked(page, `/heim?ansicht=personal&datum=${day}`);
  await clickAndSettle(page, page.getByTestId("heim-staff-link").filter({ hasText: "Ben Beispiel" }));
  await openPersonEdit(page);
  const own = page.getByTestId("heim-absences").locator("li").filter({ hasText: dayLabel(day) });
  if ((await own.count()) > 0) {
    await submitAndWait(page, own.getByRole("button", { name: "entfernen" }), "absence removed");
    await expect(page.getByTestId("heim-message")).toHaveText(messageText("absence_removed")!.text);
  }

  await signIn(page, "kunde");
  for (const who of [s.staff, s.stationLead, s.stationLeadB]) {
    await gotoChecked(page, "/heim?ansicht=einstellungen");
    const row = page.getByTestId("heim-access-member").filter({ hasText: who.email });
    if ((await row.count()) === 0) continue;
    await submitAndWait(page, row.getByTestId("heim-access-revoke"), "revoke");
    await expect(page.getByTestId("heim-message")).toHaveText(messageText("access_revoked")!.text);
    await expect(row).toHaveCount(0);
  }
  await signInAs(page, s.staff);
  await gotoChecked(page, "/heim");
  await expect(page.getByTestId("heim-no-institution")).toBeVisible();
});
