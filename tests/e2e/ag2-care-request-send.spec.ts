import { execFileSync } from "node:child_process";
import { expect, test, type Page } from "@playwright/test";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/database.types";
import { zurichDay } from "./support/durchgang-time";

// AG-2 sending flow (contract docs/engineering/contract-drafts/AG-2.md §1, §6, S4 and D-AG2-1 (a); FE-175 (b), AG-Q1).
// One run through the real app, session and database, synthetic local-only accounts of Testorganisation S
// (supabase/seed.sql, AG-1 S5):
//   1. the household client (390 px) asks for care at home for herself on /order and reads «Eingegangen»;
//   2. Operations sees the request on /intake with its source in words («Haushalt Muster (synthetisch) · Privatperson,
//      selbst»), states the care need (D-AG2-1 (a), the client chose none) and opens the case: it leaves intake;
//   3. the team search reaches Testteam Basel (team_offers under RLS) and the offer card on /team names no client;
//   4. the client reads «Fall eröffnet» and nothing of the team;
//   5. Operations closes the case (close_case, the audited command): the client reads «Fall abgeschlossen» and no reason
//      (AG-2 closed state, migration 0260).
// Not here, and why: «a care visit before the assessment is refused» needs the team to take the case, which would leave
// a team case in the shared seed that later specs read; it is proven in pgTAP 266 (`assessment_first`, `order_required`).
//
// Shared data (LEARNINGS 2026-12-17, TEAM-DEGRADE 2): the open team search would make durchgang-ambulant read
// «Anfragen (2)» instead of «(1)». So afterAll closes every not yet closed case that came from a care request of THIS
// household account, through the real command `close_case` as Operations (audited; it withdraws the open matching).
// Only own records: the read is limited to the account's care request links. psql on the local stack (port 54322) only.
const PASSWORD = "navora-local-only";
const CLIENT = "privatbs.test@navora.test"; // member of «Haushalt Muster (synthetisch)», kind household, org S
const CLIENT_ACCOUNT = "00000000-0000-4000-a000-00000000a121";
const OPS = "opsbs.test@navora.test"; // org S, operations
const NURSE = "pflegebs.test@navora.test"; // org S, registered nurse, Testteam Basel
const TEAM_S = "00000000-0000-4000-a000-0000000001b9"; // Testteam Basel
const TITLE = "Pflege zu Hause angefragt (Privatperson, selbst)"; // fixed title of request_care_at_home
const OFFER_TITLE = `Teamsuche: ${TITLE}`;
const FIRST = "Ada";
const LAST = "Anfragetest";
const DB_URL = process.env.E2E_DB_URL ?? "postgresql://postgres:postgres@127.0.0.1:54322/postgres";
const LOCAL_DB = /^postgres(ql)?:\/\/[^@]+@(127\.0\.0\.1|localhost):54322\//;
type OfferRow = Database["public"]["Functions"]["team_offers"]["Returns"][number];

function psql(sql: string): string {
  if (!LOCAL_DB.test(DB_URL)) throw new Error("AG-2 send fixture: only the local Supabase database (port 54322)");
  return execFileSync("psql", [DB_URL, "-X", "-q", "-At", "-v", "ON_ERROR_STOP=1", "-c", sql], { encoding: "utf8" }).trim();
}

async function asPerson(email: string): Promise<SupabaseClient> {
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_ANON_KEY;
  if (!url || !key) throw new Error("SUPABASE_URL and SUPABASE_ANON_KEY of the local stack are needed");
  const db = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
  const { error } = await db.auth.signInWithPassword({ email, password: PASSWORD });
  if (error) throw new Error(`sign-in as ${email} failed: ${error.message}`);
  return db;
}

async function signIn(page: Page, email: string) {
  await page.context().clearCookies();
  await page.goto("/login");
  await page.getByLabel("E-Mail").fill(email);
  await page.getByLabel("Passwort").fill(PASSWORD);
  await page.getByRole("button", { name: "Anmelden" }).click();
  await page.waitForURL((url) => !url.pathname.startsWith("/login"));
}

/** The cases opened from this household account's care requests that are not closed yet (own records only). */
function openCasesFromOwnRequests(): string[] {
  const out = psql(`select c.id from public.client_care_requests r
    join public.partner_requests p on p.id = r.partner_request_id
    join public.cases c on c.id = p.converted_case_id
    where r.client_account_id = '${CLIENT_ACCOUNT}' and c.lifecycle is distinct from 'closed' order by c.id`);
  return out === "" ? [] : out.split("\n");
}

test.afterAll(async () => {
  const left = openCasesFromOwnRequests();
  if (left.length === 0) return;
  const ops = await asPerson(OPS);
  for (const caseId of left) {
    const { data, error } = await ops.rpc("close_case", {
      p_case_id: caseId, p_reason_code: "other", p_reason: "E2E-Durchlauf aufgeräumt (synthetisch)", p_idempotency_key: crypto.randomUUID(),
    });
    if (error || data !== "ok") throw new Error(`AG-2 send cleanup: close_case ${caseId} → ${error?.message ?? data}`);
  }
  await ops.auth.signOut();
  expect(openCasesFromOwnRequests(), "AG-2 send cleanup: no open case from this account's care requests").toEqual([]);
});

test("a household's own care request reaches Operations, gets its need stated there, and reaches the team (D-AG2-1 (a))", async ({ page }) => {
  const wished = zurichDay(Date.now(), 3);

  // ── 1. The client sends her request (390 px) ───────────────────────────────────────────────────────────────────
  await page.setViewportSize({ width: 390, height: 900 });
  await signIn(page, CLIENT);
  await page.waitForURL(/\/order$/);
  const section = page.getByTestId("care-request");
  await expect(section).toHaveAttribute("data-kind", "self");
  const before = await page.getByTestId("care-request-row").count();
  await page.getByTestId("care-request-for-self").check();
  await page.getByTestId("care-request-postcode").selectOption("4051");
  await page.getByTestId("care-request-start").fill(wished);
  await page.getByTestId("care-request-urgency").selectOption("mittel");
  await page.getByTestId("care-request-send").click();
  await expect(page.getByTestId("care-request-sent")).toHaveText("Anfrage gesendet.");
  await expect(page.getByTestId("care-request-error")).toHaveCount(0);
  const rows = page.getByTestId("care-request-row");
  await expect(rows).toHaveCount(before + 1);
  // client_care_requests() lists the newest first, so her new request is the first row.
  const mine = rows.first();
  await expect(mine).toHaveAttribute("data-state", "received");
  await expect(mine).toContainText("4051");
  await expect(mine).toContainText("Eingegangen");

  // ── 2. Operations: source in words, states the need, opens the case ──────────────────────────────────────────────
  await page.setViewportSize({ width: 1280, height: 900 });
  await signIn(page, OPS);
  await page.goto("/intake");
  const card = page.getByRole("article", { name: `Anfrage ${TITLE}` }).last();
  await expect(card).toContainText("Haushalt Muster (synthetisch) · Privatperson, selbst");
  await expect(card.getByTestId("urgency-source")).toHaveText("Dringlichkeit: mittel (vom Zuweiser angegeben)");
  // The client chose no care content: the card lists no services.
  await expect(card).not.toContainText("Leistungen:");
  await card.getByRole("button", { name: "Prüfen und in Fall überführen" }).click();
  await card.getByLabel("Vorname").fill(FIRST);
  await card.getByLabel("Nachname").fill(LAST);
  await card.getByLabel("Wohngemeinde").fill("Basel");
  await card.getByLabel("Kanton").selectOption("BS");
  await card.getByLabel("Krankenversicherer").fill("Testkasse");
  await card.getByLabel("Versicherungsart").selectOption("KVG");
  await card.getByLabel("Gewünschter Beginn").fill(wished);
  await card.getByLabel("Pflegebedarf (Leistungen, mit Komma getrennt)").fill("Grundpflege");
  await card.getByRole("checkbox").check();
  await card.getByRole("button", { name: "Fall eröffnen" }).click();
  // Ready: the server opens the team search, so the case does not wait in intake.
  await expect(page.getByRole("article", { name: `Anfrage ${TITLE}` }).filter({ hasText: "Haushalt Muster" })).toHaveCount(0);
  await expect(page.getByRole("article", { name: `Fall in Aufnahme ${FIRST} ${LAST}` })).toHaveCount(0);

  // ── 3. The team search reaches Testteam Basel (RLS read, the RPC /team uses), and the card names no client ────────
  const nurseDb = await asPerson(NURSE);
  const { data: offers, error: offerError } = await nurseDb.rpc("team_offers");
  expect(offerError).toBeNull();
  expect((offers as OfferRow[]).filter((o) => o.request_title === OFFER_TITLE).map((o) => o.team_id),
    "the care request's team search reaches Testteam Basel").toEqual([TEAM_S]);
  expect((offers as OfferRow[]).filter((o) => o.request_title === OFFER_TITLE).map((o) => o.required_services_source),
    "the offer carries the need's source (AUT-485)").toEqual(["operations_entered"]);
  await nurseDb.auth.signOut();
  await page.setViewportSize({ width: 390, height: 900 });
  await signIn(page, NURSE);
  await page.goto("/team");
  const offer = page.getByRole("article", { name: `Anfrage ${OFFER_TITLE}` });
  await expect(offer).toContainText("für Testteam Basel");
  // AUT-485 (migration 0261): the need Operations stated is shown with its source, never as the client's own.
  await expect(offer.getByTestId("services-source")).toHaveText(
    "Leistungen: Grundpflege (von Operations erfasst, vor der Abklärung)");
  await expect(page.getByText(LAST)).toHaveCount(0);
  // Not yet changed: no mark.
  await expect(offer.getByTestId("need-changed")).toHaveCount(0);

  // ── 3b. AUT-484 (migration 0262): Operations changes the need while the search is open; the team reads the new list
  //        and when it changed, before it decides ──────────────────────────────────────────────────────────────────
  const [openCase, ...others] = openCasesFromOwnRequests();
  expect(others, "exactly one open case from this account's care requests").toEqual([]);
  const opsEdit = await asPerson(OPS);
  // D-AG2-2 reason half (migration 0264): on a case already in matching a changed need without a reason is refused and
  // changes nothing; with a reason it is saved.
  const { error: noReasonError } = await opsEdit.rpc("update_case_intake", {
    p_case_id: openCase, p_facts: { care_needs: ["Grundpflege", "Hauswirtschaft"] }, p_idempotency_key: crypto.randomUUID(),
  });
  expect(noReasonError?.code).toBe("22023");
  const { data: edited, error: editError } = await opsEdit.rpc("update_case_intake", {
    p_case_id: openCase, p_facts: { care_needs: ["Grundpflege", "Hauswirtschaft"] }, p_idempotency_key: crypto.randomUUID(),
    p_reason: "Synthetischer Grund: Abklärung ergänzt",
  });
  await opsEdit.auth.signOut();
  expect(editError).toBeNull();
  expect((edited as { result: string }).result).toBe("ok");
  const nurseAgain = await asPerson(NURSE);
  const { data: offersAfter, error: afterError } = await nurseAgain.rpc("team_offers");
  await nurseAgain.auth.signOut();
  expect(afterError).toBeNull();
  const mineAfter = (offersAfter as OfferRow[]).filter((o) => o.request_title === OFFER_TITLE);
  expect(mineAfter.map((o) => o.required_services), "the open offer follows the changed need").toEqual([["Grundpflege", "Hauswirtschaft"]]);
  expect(mineAfter.map((o) => o.required_services_changed_at !== null), "the change time is shown to the team").toEqual([true]);
  // signOut() of the API client is global (supabase-js default): it also ended the browser's session of the same nurse,
  // so the browser signs in again instead of reloading a signed-out page.
  await signIn(page, NURSE);
  await page.goto("/team");
  const offerAfter = page.getByRole("article", { name: `Anfrage ${OFFER_TITLE}` });
  await expect(offerAfter.getByTestId("services-source")).toHaveText(
    "Leistungen: Grundpflege, Hauswirtschaft (von Operations erfasst, vor der Abklärung)");
  await expect(offerAfter.getByTestId("need-changed")).toHaveText(/^Bedarf geändert am \d{2}\.\d{2}\.\d{4}, \d{2}:\d{2}$/);

  // ── 4. The client reads the state only ─────────────────────────────────────────────────────────────────────────
  await signIn(page, CLIENT);
  await page.waitForURL(/\/order$/);
  const opened = page.getByTestId("care-request-row").first();
  await expect(opened).toHaveAttribute("data-state", "case_opened");
  await expect(opened).toContainText("4051");
  await expect(opened).toContainText("Fall eröffnet");
  await expect(page.getByTestId("care-requests")).not.toContainText("Testteam");
  await expect(page.getByTestId("care-requests")).not.toContainText(LAST);

  // ── 5. Operations closes the case; the client reads «Fall abgeschlossen», never «Fall eröffnet», and no reason ─────
  const [caseId, ...more] = openCasesFromOwnRequests();
  expect(more, "exactly one open case from this account's care requests").toEqual([]);
  const ops = await asPerson(OPS);
  const { data: closed, error: closeError } = await ops.rpc("close_case", {
    p_case_id: caseId, p_reason_code: "declined", p_reason: "", p_idempotency_key: crypto.randomUUID(),
  });
  await ops.auth.signOut();
  expect(closeError).toBeNull();
  expect(closed).toBe("ok");
  await page.reload();
  const done = page.getByTestId("care-request-row").first();
  await expect(done).toHaveAttribute("data-state", "case_closed");
  await expect(done).toContainText("Fall abgeschlossen");
  await expect(done).not.toContainText("Fall eröffnet");
  await expect(page.getByTestId("care-requests")).not.toContainText("abgelehnt");
});

// AG-2 withdrawal (migration 0263): she withdraws her own request before it became a case. Two steps (ask, confirm), a
// cancel changes nothing; afterwards she reads «Zurückgezogen» without a withdraw button, and Operations' /intake holds
// as many of these requests as before her send. Leaves one withdrawn intake row (no case, no team search), which no
// other reader lists: /intake shows only open and in-review rows, no order reader sees an intake row.
test("a household withdraws her own care request before it became a case; it leaves Operations' intake", async ({ page }) => {
  const wished = zurichDay(Date.now(), 11);
  const intakeCards = () => page.getByRole("article", { name: `Anfrage ${TITLE}` });

  // Operations' intake before her send.
  await page.setViewportSize({ width: 1280, height: 900 });
  await signIn(page, OPS);
  await page.goto("/intake");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  const intakeBefore = await intakeCards().count();

  // ── The client sends (390 px) ──────────────────────────────────────────────────────────────────────────────────
  await page.setViewportSize({ width: 390, height: 900 });
  await signIn(page, CLIENT);
  await page.waitForURL(/\/order$/);
  const before = await page.getByTestId("care-request-row").count();
  await page.getByTestId("care-request-for-self").check();
  await page.getByTestId("care-request-postcode").selectOption("4051");
  await page.getByTestId("care-request-start").fill(wished);
  await page.getByTestId("care-request-urgency").selectOption("niedrig");
  await page.getByTestId("care-request-send").click();
  await expect(page.getByTestId("care-request-sent")).toHaveText("Anfrage gesendet.");
  const rows = page.getByTestId("care-request-row");
  await expect(rows).toHaveCount(before + 1);
  const mine = rows.first();
  await expect(mine).toHaveAttribute("data-state", "received");

  // ── A cancel changes nothing ──────────────────────────────────────────────────────────────────────────────────
  await mine.getByTestId("care-request-withdraw-ask").click();
  await expect(mine.getByTestId("care-request-withdraw-question")).toBeFocused();
  await mine.getByTestId("care-request-withdraw-cancel").click();
  await expect(mine.getByTestId("care-request-withdraw-question")).toHaveCount(0);
  await page.reload();
  await expect(rows.first()).toHaveAttribute("data-state", "received");

  // ── She withdraws it ────────────────────────────────────────────────────────────────────────────────────────────
  await rows.first().getByTestId("care-request-withdraw-ask").click();
  await rows.first().getByTestId("care-request-withdraw-confirm").click();
  await expect(rows.first()).toHaveAttribute("data-state", "withdrawn");
  await expect(rows.first()).toContainText("Zurückgezogen");
  await expect(rows.first().getByTestId("care-request-withdraw")).toHaveCount(0);
  await expect(page.getByTestId("care-request-withdraw-error")).toHaveCount(0);
  await expect(rows).toHaveCount(before + 1);

  // ── Operations' intake holds as many of these requests as before her send ────────────────────────────────────────
  await page.setViewportSize({ width: 1280, height: 900 });
  await signIn(page, OPS);
  await page.goto("/intake");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await expect(intakeCards()).toHaveCount(intakeBefore);
});
