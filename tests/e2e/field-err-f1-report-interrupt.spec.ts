import { execFileSync } from "node:child_process";
import { expect, test, type Locator, type Page, type Route } from "@playwright/test";
import { INTERRUPTED_RELOADED_TEXT, RELOAD_PAGE_LABEL, interruptedText } from "@/features/field/action-failure";

// FIELD-ERR-F1 (brief docs/agents/briefs/FIELD-ERR-F1.md with the PO amendment 2026-11-29 14:39: CGR-297 (1)–(5),
// AUT-256; STG-SIG-1). A /field report action that throws instead of answering frees its button, claims no outcome, and
// the card then shows the stored state. Fixed, checkable rule; no AI.
//
// How the failure is made: a Next.js server action is a POST carrying a `next-action` header. `page.route` either
//   - aborts it before it reaches the server ("before": nothing is stored), or
//   - lets it reach the server and drops only the answer (`route.fetch()`, then `route.abort()`: "after": the database
//     committed, the browser never hears it). This is the case CGR-297 (2) names: the text must not claim «nicht …».
// The refresh (`router.refresh()`, a GET) is never touched, so the card reloads the stored state.
//
// Fixture: local Supabase only (port 54322), written once as the table owner in the order the commands would write
// it (visit, start and completion events, report), like supabase/seed.sql. Only Testorganisation C (Testteam C,
// Testfall C1) gets rows: its own visits at times no other spec uses (12:00 … 17:50; obs1.spec uses 07:00), so no count
// of org A, B, D or S changes. Synthetic only. Rows are not removed (visit_reports are append-only by trigger); a local
// re-run needs `supabase db reset` like every other spec (playwright.config.ts).
//   teamc.test (…960): registered nurse of Testteam C; performer of the drafts, countersigner of the signed reports.
//   notiz.test (…962): care assistant of Testteam C (seed); performer of the reports waiting for countersignature.
//   She never signs in.
const NURSE = "teamc.test@navora.test";
const PASSWORD = "navora-local-only";
const ORG_C = "00000000-0000-4000-b000-000000000013";
const TEAM_C = "00000000-0000-4000-a000-000000000161";
const CASE_C1 = "00000000-0000-4000-a000-000000000261";
const NURSE_ID = "00000000-0000-4000-a000-000000000960";
const ASSISTANT_ID = "00000000-0000-4000-a000-000000000962";
const DB_URL = process.env.E2E_DB_URL ?? "postgresql://postgres:postgres@127.0.0.1:54322/postgres";
const LOCAL_DB = /^postgres(ql)?:\/\/[^@]+@(127\.0\.0\.1|localhost):54322\//;

function psql(sql: string): string {
  if (!LOCAL_DB.test(DB_URL)) throw new Error("FIELD-ERR-F1 fixture: only the local Supabase database (port 54322)");
  return execFileSync("psql", [DB_URL, "-X", "-q", "-At", "-v", "ON_ERROR_STOP=1", "-c", sql], { encoding: "utf8" }).trim();
}

type Report = "draft" | "awaiting_countersignature" | "none";
type Fixture = { id: string; start: string; end: string; report: Report };
const pad = (n: number) => String(n).padStart(2, "0");
function fixture(n: number, start: string, report: Report): Fixture {
  const [h, m] = start.split(":").map(Number);
  const endMinutes = h * 60 + m + 25;
  return { id: `00000000-0000-4000-a000-0000000fe1${pad(n)}`, start, end: `${pad(Math.floor(endMinutes / 60))}:${pad(endMinutes % 60)}`, report };
}
const V = {
  signBefore390: fixture(1, "12:00", "draft"),
  signBefore1440: fixture(2, "12:35", "draft"),
  signAfter390: fixture(3, "13:10", "draft"),
  signAfter1440: fixture(4, "13:45", "draft"),
  partial390: fixture(5, "14:20", "draft"),
  partial1440: fixture(6, "14:55", "draft"),
  countersign390: fixture(7, "15:30", "awaiting_countersignature"),
  countersign1440: fixture(8, "16:05", "awaiting_countersignature"),
  create390: fixture(9, "16:40", "none"),
  create1440: fixture(10, "17:15", "none"),
  reloadPage390: fixture(11, "17:50", "draft"),
} as const;

function seedFixtures() {
  const statements: string[] = [];
  for (const v of Object.values(V)) {
    const performer = v.report === "awaiting_countersignature" ? ASSISTANT_ID : NURSE_ID;
    statements.push(
      `insert into public.care_visits (organization_id, id, created_at, case_id, team_id, visit_date, time_start, time_end,
                                       services_provided, billable, status, planned_minutes_a, responsible_user_id)
       values ('${ORG_C}', '${v.id}', private.now() - interval '1 day', '${CASE_C1}', '${TEAM_C}',
               (private.now() at time zone 'Europe/Zurich')::date, '${v.start}', '${v.end}', array['Grundpflege'], false,
               'completed', 25, '${NURSE_ID}')`,
      `insert into public.visit_events (organization_id, visit_id, team_id, event_type, from_status, to_status, occurred_at, actor_id, command)
       values ('${ORG_C}', '${v.id}', '${TEAM_C}', 'started', 'planned', 'started', private.now() - interval '40 minutes', '${performer}', 'start_visit'),
              ('${ORG_C}', '${v.id}', '${TEAM_C}', 'completed', 'started', 'completed', private.now() - interval '15 minutes', '${performer}', 'complete_visit')`,
    );
    if (v.report === "draft") {
      // F7: completion opened the draft (as complete_visit does).
      statements.push(
        `insert into public.visit_reports (organization_id, visit_id, case_id, team_id, version, status, snapshot, summary,
                                           performer_id, countersign_required, created_by)
         values ('${ORG_C}', '${v.id}', '${CASE_C1}', '${TEAM_C}', 1, 'draft', private.visit_report_snapshot('${v.id}'), null,
                 '${NURSE_ID}', false, '${NURSE_ID}')`,
      );
    } else if (v.report === "awaiting_countersignature") {
      // F7: the care assistant signed what she saw; a registered nurse of the team countersigns.
      statements.push(
        `insert into public.visit_reports (organization_id, visit_id, case_id, team_id, version, status, snapshot, summary,
                                           performer_id, countersign_required, created_by, signed_by, signed_at)
         values ('${ORG_C}', '${v.id}', '${CASE_C1}', '${TEAM_C}', 1, 'signed', private.visit_report_snapshot('${v.id}'),
                 'Synthetisch: Grundpflege wie geplant (FIELD-ERR-F1).', '${ASSISTANT_ID}', true, '${ASSISTANT_ID}',
                 '${ASSISTANT_ID}', private.now() - interval '10 minutes')`,
      );
    }
  }
  psql(`begin; ${statements.join(";\n")}; commit;`);
}

/** The stored latest report of a fixture visit: status, summary and countersigner (empty when none). */
function stored(v: Fixture): { status: string; summary: string; countersignedBy: string } | null {
  const row = psql(`select status, coalesce(summary, ''), coalesce(countersigned_by::text, '') from public.visit_reports
                    where visit_id = '${v.id}' and status <> 'withdrawn' order by version desc limit 1`);
  if (!row) return null;
  const [status, summary, countersignedBy] = row.split("|");
  return { status, summary, countersignedBy };
}

async function signIn(page: Page) {
  await page.goto("/login");
  await page.getByLabel("E-Mail").fill(NURSE);
  await page.getByLabel("Passwort").fill(PASSWORD);
  await page.getByRole("button", { name: "Anmelden" }).click();
  await page.waitForURL((url) => !url.pathname.startsWith("/login"));
}

async function openReport(page: Page, width: number, v: Fixture): Promise<Locator> {
  await page.setViewportSize({ width, height: 900 });
  await signIn(page);
  await page.goto("/field");
  const card = page.getByRole("article", { name: new RegExp(`${v.start} – ${v.end}`) });
  await expect(card).toHaveCount(1);
  return card.getByTestId("visit-report");
}

/**
 * Fails the next server action of the page once. "before": the request never reaches the server. "after": the server
 * runs it and commits; only the answer is dropped. Returns a function that resolves once the failure happened.
 */
async function failNextAction(page: Page, when: "before" | "after"): Promise<() => Promise<void>> {
  let done = false;
  let signal: () => void = () => {};
  const happened = new Promise<void>((resolve) => (signal = resolve));
  const handler = async (route: Route) => {
    const request = route.request();
    if (done || request.method() !== "POST" || !request.headers()["next-action"]) return route.fallback();
    done = true;
    if (when === "after") await route.fetch();
    await route.abort("failed");
    signal();
  };
  await page.route("**/*", handler);
  return async () => {
    await happened;
    await page.unroute("**/*", handler);
  };
}

async function noHorizontalScroll(page: Page) {
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
}

test.describe("FIELD-ERR-F1: a /field report action that throws claims no outcome", () => {
  test.beforeAll(() => {
    seedFixtures();
  });

  for (const width of [390, 1440]) {
    const big = width === 1440;

    test(`${width} px: signing aborted before the server frees the button, keeps the typed text and claims nothing; the second try signs exactly it (CGR-297 (1), (4), (5), AUT-256)`, async ({ page }) => {
      const v = big ? V.signBefore1440 : V.signBefore390;
      const report = await openReport(page, width, v);
      await expect(report.getByTestId("report-status")).toHaveText("Entwurf");
      const form = report.getByRole("form", { name: "Bericht prüfen und unterschreiben" });
      const summary = form.getByLabel("Zusammenfassung (optional)");
      const typed = `Synthetisch: Abbruch vor dem Server, ${width} px.`;
      await summary.fill(typed);

      const failed = await failNextAction(page, "before");
      await form.getByRole("button", { name: "Bericht unterschreiben" }).click();
      await failed();

      const alert = report.getByTestId("command-interrupted");
      await expect(alert).toHaveAttribute("role", "alert");
      await expect(alert.locator("p")).toHaveText(interruptedText("sign"));
      // CGR-297 (4): the way out is named and offered; it is a real button of at least 44 px.
      const reload = alert.getByRole("button", { name: RELOAD_PAGE_LABEL });
      await expect(reload).toBeVisible();
      expect((await reload.boundingBox())!.height).toBeGreaterThanOrEqual(44);
      // CGR-297 (1), (5): no outcome claimed; the stored status is still the draft and nothing says it is closed.
      await expect(report.getByTestId("report-status")).toHaveText("Entwurf");
      await expect(report).not.toContainText("Bericht abgeschlossen");
      await expect(report).not.toContainText("nicht unterschrieben");
      // The button is free again and the typed text is still there (AUT-256).
      await expect(form.getByRole("button", { name: "Bericht unterschreiben" })).toBeEnabled();
      await expect(summary).toHaveValue(typed);
      expect(stored(v)).toEqual({ status: "draft", summary: "", countersignedBy: "" });
      await noHorizontalScroll(page);

      // The person decides to try again (no background retry): it signs exactly the typed text.
      await form.getByRole("button", { name: "Bericht unterschreiben" }).click();
      await expect(report.getByTestId("report-status")).toHaveText("Bericht abgeschlossen");
      await expect(report.getByTestId("command-interrupted")).toHaveCount(0);
      await expect(report).toContainText(typed);
      expect(stored(v)).toEqual({ status: "final", summary: typed, countersignedBy: "" });
    });

    test(`${width} px: signing whose answer is lost after the commit shows the reloaded «Bericht abgeschlossen» and no «not signed» text (CGR-297 (2))`, async ({ page }) => {
      const v = big ? V.signAfter1440 : V.signAfter390;
      const report = await openReport(page, width, v);
      const form = report.getByRole("form", { name: "Bericht prüfen und unterschreiben" });
      const typed = `Synthetisch: Antwort nach dem Speichern verloren, ${width} px.`;
      await form.getByLabel("Zusammenfassung (optional)").fill(typed);

      const failed = await failNextAction(page, "after");
      await form.getByRole("button", { name: "Bericht unterschreiben" }).click();
      await failed();

      await expect(report.getByTestId("report-status")).toHaveText("Bericht abgeschlossen");
      const alert = report.getByTestId("command-interrupted");
      await expect(alert).toHaveAttribute("role", "alert");
      await expect(alert).toHaveText(INTERRUPTED_RELOADED_TEXT);
      await expect(alert.getByRole("button")).toHaveCount(0);
      await expect(report).not.toContainText("nicht unterschrieben");
      await expect(report).not.toContainText("nicht bestätigt");
      await expect(report).toContainText(typed);
      expect(stored(v)).toEqual({ status: "final", summary: typed, countersignedBy: "" });
      await noHorizontalScroll(page);
    });

    test(`${width} px: partial case: the summary is saved, the signature is refused and its answer lost; the card shows the draft with the saved summary and claims nothing false (CGR-297 (3), (5))`, async ({ page }) => {
      const v = big ? V.partial1440 : V.partial390;
      const report = await openReport(page, width, v);
      const form = report.getByRole("form", { name: "Bericht prüfen und unterschreiben" });
      const summary = form.getByLabel("Zusammenfassung (optional)");
      const typed = `Synthetisch: Zusammenfassung gespeichert, Unterschrift abgewiesen, ${width} px.`;
      await summary.fill(typed);
      // The facts change after the card was loaded, so sign_report refuses (facts_changed) after the summary was saved
      // (signAtCompletion: update_report_draft, then sign_report).
      psql(`insert into public.visit_observations (organization_id, visit_id, case_id, team_id, author_id, recorded_at, content,
                                                   for_handover, idempotency_key)
            values ('${ORG_C}', '${v.id}', '${CASE_C1}', '${TEAM_C}', '${NURSE_ID}', private.now(),
                    'Synthetisch: Fakt nach dem Laden ergänzt (FIELD-ERR-F1).', false, gen_random_uuid())`);

      const failed = await failNextAction(page, "after");
      await form.getByRole("button", { name: "Bericht unterschreiben" }).click();
      await failed();

      expect(stored(v)).toEqual({ status: "draft", summary: typed, countersignedBy: "" });
      await expect(report.getByTestId("report-facts")).toContainText("Fakt nach dem Laden ergänzt");
      await expect(report.getByTestId("report-status")).toHaveText("Entwurf");
      const alert = report.getByTestId("command-interrupted");
      await expect(alert).toHaveText(INTERRUPTED_RELOADED_TEXT);
      await expect(report).not.toContainText("Bericht abgeschlossen");
      await expect(report).not.toContainText("nicht unterschrieben");
      await expect(summary).toHaveValue(typed);
      await expect(form.getByRole("button", { name: "Bericht unterschreiben" })).toBeEnabled();
      await noHorizontalScroll(page);
    });

    test(`${width} px: a countersignature whose answer is lost after the commit shows the reloaded «Bericht abgeschlossen» and no «not countersigned» text (CGR-297 (2))`, async ({ page }) => {
      const v = big ? V.countersign1440 : V.countersign390;
      const report = await openReport(page, width, v);
      await expect(report.getByTestId("report-status")).toHaveText("Unterschrieben – Gegenzeichnung offen");

      const failed = await failNextAction(page, "after");
      await report.getByRole("button", { name: "Gegenzeichnen" }).click();
      await failed();

      await expect(report.getByTestId("report-status")).toHaveText("Bericht abgeschlossen");
      await expect(report.getByTestId("command-interrupted")).toHaveText(INTERRUPTED_RELOADED_TEXT);
      await expect(report).not.toContainText("nicht gegengezeichnet");
      await expect(report).not.toContainText("nicht bestätigt");
      expect(stored(v)).toMatchObject({ status: "final", countersignedBy: NURSE_ID });
      await noHorizontalScroll(page);
    });

    test(`${width} px: creating the draft aborted before the server keeps the typed text; the second try saves exactly it (AUT-256)`, async ({ page }) => {
      const v = big ? V.create1440 : V.create390;
      const report = await openReport(page, width, v);
      await expect(report.getByTestId("report-status")).toHaveText("Bericht nicht automatisch erstellt");
      const summary = report.getByLabel("Zusammenfassung (optional)");
      const typed = `Synthetisch: Entwurf nach Abbruch, ${width} px.`;
      await summary.fill(typed);

      const failed = await failNextAction(page, "before");
      await report.getByRole("button", { name: "Berichtsentwurf erstellen" }).click();
      await failed();

      await expect(report.getByTestId("command-interrupted").locator("p")).toHaveText(interruptedText("create"));
      await expect(report.getByTestId("report-status")).toHaveText("Bericht nicht automatisch erstellt");
      await expect(summary).toHaveValue(typed);
      await expect(report.getByRole("button", { name: "Berichtsentwurf erstellen" })).toBeEnabled();
      expect(stored(v)).toBeNull();

      await report.getByRole("button", { name: "Berichtsentwurf erstellen" }).click();
      await expect(report.getByTestId("report-status")).toHaveText("Entwurf");
      await expect(report.getByTestId("command-interrupted")).toHaveCount(0);
      expect(stored(v)).toEqual({ status: "draft", summary: typed, countersignedBy: "" });
      await noHorizontalScroll(page);
    });
  }

  test("390 px: «Seite neu laden» loads the page again and the card shows the stored status (CGR-297 (4))", async ({ page }) => {
    const v = V.reloadPage390;
    const report = await openReport(page, 390, v);
    const form = report.getByRole("form", { name: "Bericht prüfen und unterschreiben" });
    const failed = await failNextAction(page, "before");
    await form.getByRole("button", { name: "Bericht unterschreiben" }).click();
    await failed();
    const reload = report.getByTestId("command-interrupted").getByRole("button", { name: RELOAD_PAGE_LABEL });
    await expect(reload).toBeVisible();

    await Promise.all([page.waitForEvent("load"), reload.click()]);
    const again = page.getByRole("article", { name: new RegExp(`${v.start} – ${v.end}`) }).getByTestId("visit-report");
    await expect(again.getByTestId("report-status")).toHaveText("Entwurf");
    await expect(again.getByTestId("command-interrupted")).toHaveCount(0);
    expect(stored(v)).toEqual({ status: "draft", summary: "", countersignedBy: "" });
  });
});
