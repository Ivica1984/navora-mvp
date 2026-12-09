import { expect, test, type Page, type Request } from "@playwright/test";
import { diffDbReads, snapshotDbReads, type DbReadsDelta } from "./support/db-reads";

// FIELD-57014a R1 (brief docs/agents/briefs/FIELD-57014.md, PO decision 2026-12-08 20:39): after one write on /team or
// /field the page renders once. The server action calls `revalidatePath`, so its response already carries the fresh
// page (header `x-action-revalidated`); a following client `router.refresh()` is a second render of the whole page, about
// 20–24 more RPCs at once on the staging database (`57014`, smoke paths 23 and 24).
//
// What is counted: GET requests of the same page with `RSC: 1` that are not prefetches, i.e. client re-renders. The
// action itself is a POST with `next-action`; the signal banner and run line also poll by server action (no revalidation),
// so the check is that at least one action answer carried the page render (`x-action-revalidated`), not a count.
//
// Synthetic local-only accounts from supabase/seed.sql. Own fixture: Testfall 08, a visit 73 days ahead at 15:05–15:20
// (no other spec uses that day), planned on /team and cancelled on /field, so no later spec finds an extra card on today's
// /field or in the «Geplante Einsätze» list (red run 48152563821: a leftover visit today broke field.spec, vis1, vis2).
//
// R0 (measurement, diagnostic only, no bound asserted): around each step the PostgREST requests and database time are
// read from pg_stat_statements of the local CI database (support/db-reads.ts) and the server time of the action answer
// (POST with `next-action`, which carries the page render) is taken from the browser. One line per step
// `FIELD-57014 R0 {...}` in the e2e job log, copied into docs/engineering/FIELD-57014_MEASUREMENT.md §3.
const NURSE = "pflege.test@navora.test"; // Testteam Nord (case Testfall 08)
const PASSWORD = "navora-local-only";
const SLOT = { from: "15:05", to: "15:20" };
const DAYS_AHEAD = 73;
/** Time after the visible state in which a trailing client refresh would have started (it starts right after the
 * action resolves, so well inside this window). */
const SETTLE_MS = 2_000;

function zurichDay(offset: number): string {
  const [y, m, d] = new Date().toLocaleDateString("sv-SE", { timeZone: "Europe/Zurich" }).split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d + offset)).toISOString().slice(0, 10);
}

async function signIn(page: Page, email: string, landing: RegExp) {
  await page.goto("/login");
  await page.getByLabel("E-Mail").fill(email);
  await page.getByLabel("Passwort").fill(PASSWORD);
  await page.getByRole("button", { name: "Anmelden" }).click();
  await page.waitForURL(landing);
}

type Counter = { renders: () => number; renderedByAction: () => boolean; actionMs: () => number[]; reset: () => void };

/** One R0 line per step in the job log (numbers and operation names only). */
function reportR0(step: string, reads: DbReadsDelta, extra: Record<string, unknown> = {}) {
  const line = `FIELD-57014 R0 ${JSON.stringify({ step, ...extra, ...reads })}\n`;
  process.stdout.write(line);
  test.info().annotations.push({ type: "FIELD-57014 R0", description: line.trim() });
}

/** Counts client re-renders and server actions of one page path. */
function watch(page: Page, pathname: string): Counter {
  let renders = 0;
  const revalidated: string[] = [];
  const actionMs: number[] = [];
  const samePage = (request: Request) => new URL(request.url()).pathname === pathname;
  page.on("request", (request) => {
    if (!samePage(request)) return;
    const h = request.headers();
    if (request.method() === "POST" && h["next-action"]) return;
    if (request.method() !== "GET" || h["rsc"] !== "1") return;
    if (h["next-router-prefetch"] || h["next-router-segment-prefetch"]) return;
    renders += 1;
  });
  page.on("response", async (response) => {
    const request = response.request();
    if (!samePage(request) || request.method() !== "POST" || !request.headers()["next-action"]) return;
    const kind = await response.headerValue("x-action-revalidated");
    if (kind && kind !== "0") {
      revalidated.push(kind);
      // R0: server time of the action answer that carries the page render (request start to last byte).
      await response.finished().catch(() => undefined);
      const t = request.timing();
      if (t.responseEnd > 0) actionMs.push(Math.round(t.responseEnd));
    }
  });
  return {
    renders: () => renders,
    renderedByAction: () => revalidated.length > 0,
    actionMs: () => [...actionMs],
    reset: () => {
      renders = 0;
      revalidated.length = 0;
      actionMs.length = 0;
    },
  };
}

test.describe("FIELD-57014a: one render per write", () => {
  test("/team «Einsatz speichern» and /field «Absage speichern» render once; a lost answer reloads once (R1, R5)", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await signIn(page, NURSE, /\/field$/);
    const day = zurichDay(DAYS_AHEAD);

    // (1) /team: plan a visit (write `planVisit`, revalidates /team).
    // R0 reference: one plain render of /team (document request), with the reads it causes.
    let reads = snapshotDbReads();
    const teamStart = Date.now();
    await page.goto("/team");
    await page.waitForLoadState("networkidle");
    const teamRender = diffDbReads(reads, snapshotDbReads());
    expect(teamRender.requests, "R0 measurement works: a /team render reads the database").toBeGreaterThan(0);
    reportR0("/team render (goto, until network idle)", teamRender, { wallMs: Date.now() - teamStart });
    const team = watch(page, "/team");
    const card = page.getByRole("article", { name: /Fall Testfall 08/ });
    await card.getByRole("button", { name: "Einsatz planen" }).click();
    const planForm = card.getByRole("form", { name: "Einsatz planen" });
    await planForm.getByLabel("Datum").fill(day);
    await planForm.getByLabel("Von").fill(SLOT.from);
    await planForm.getByLabel("Bis").fill(SLOT.to);
    await planForm.getByLabel("A", { exact: true }).fill("15");
    team.reset();
    reads = snapshotDbReads();
    await planForm.getByRole("button", { name: "Einsatz speichern" }).click();
    await expect(planForm).toHaveCount(0);
    await page.waitForTimeout(SETTLE_MS);
    reportR0("/team write «Einsatz speichern» (planVisit) incl. its render", diffDbReads(reads, snapshotDbReads()), {
      clientRenders: team.renders(),
      actionMs: team.actionMs(),
    });
    expect(team.renderedByAction(), "the action response carries the page render").toBe(true);
    expect(team.renders(), "no second render of /team after the write").toBe(0);

    // (2) R5, failure path unchanged: the answer of «Absage speichern» is lost (as in FIELD-ERR-F2). Nothing is claimed,
    // the stored state reloads exactly once (the step runner's failure reload), and the visit is still planned.
    reads = snapshotDbReads();
    const fieldStart = Date.now();
    await page.goto(`/field?datum=${day}`);
    await page.waitForLoadState("networkidle");
    reportR0("/field render (goto, until network idle)", diffDbReads(reads, snapshotDbReads()), {
      wallMs: Date.now() - fieldStart,
    });
    const field = watch(page, "/field");
    const visit = page.getByRole("article", { name: new RegExp(`${SLOT.from} – ${SLOT.to}, Testfall 08`) });
    await expect(visit.getByTestId("visit-status")).toHaveText("Geplant");
    await visit.getByTestId("visit-more").click();
    await visit.getByRole("button", { name: "Einsatz absagen" }).click();
    const group = visit.getByRole("group", { name: "Einsatz absagen" });
    await group.locator("select[name=code]").selectOption("team_cancelled");
    await group.locator("textarea[name=note]").fill("Synthetisch: FIELD-57014a");
    let aborted = false;
    await page.route("**/field*", (route, request) => {
      if (aborted || request.method() !== "POST" || !request.headers()["next-action"]) return route.fallback();
      aborted = true;
      return route.abort("connectionreset");
    });
    field.reset();
    await group.getByRole("button", { name: "Absage speichern" }).click();
    await expect(visit.getByTestId("step-interrupted")).toBeVisible();
    await expect(visit.getByTestId("visit-status")).toHaveText("Geplant");
    await page.waitForTimeout(SETTLE_MS);
    expect(field.renders(), "a lost answer reloads the page exactly once").toBe(1);
    await page.unroute("**/field*");

    // (3) /field: the same cancellation again, answered (write `cancelVisit`, revalidates /field): one render, by the action.
    field.reset();
    reads = snapshotDbReads();
    await group.getByRole("button", { name: "Absage speichern" }).click();
    await expect(visit.getByTestId("cancel-reason")).toContainText("Abgesagt (Abgesagt durch das Team)");
    await page.waitForTimeout(SETTLE_MS);
    reportR0("/field write «Absage speichern» (cancelVisit) incl. its render", diffDbReads(reads, snapshotDbReads()), {
      clientRenders: field.renders(),
      actionMs: field.actionMs(),
    });
    expect(field.renderedByAction(), "the action response carries the page render").toBe(true);
    expect(field.renders(), "no second render of /field after «Absage speichern»").toBe(0);
  });
});
