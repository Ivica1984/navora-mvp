import { execFileSync } from "node:child_process";
import { expect, test, type Page } from "@playwright/test";
import { past, shownLines, sideScroll, stickingOut } from "./support/text-fit";

// TEAM-WIDTH-390-F1 (`po` 2026-12-17 12:30, #2623 comment 7804475275; `uxa` UXR-466 and UXR-467 on #2756).
// Red on the probe #2763 without the fix. Places where a text did not fit its card:
//   1. the request title beside the urgency on /team and on /intake: one long German word at 320 px;
//      On /team the two buttons of a planned visit also widened the page at 320 px, whatever the title;
//   2. a visit card on /field at 320 and 360 px: an ordinary surname breaks inside the word beside the widest status;
//   3. a visit card on /field with text at 200 %: a status of one long word is wider than its own box.
// The heading «Übernommene Schicht» beside «Nicht mehr deine Schicht» needs a real take: bk-e1b-take-card.spec.ts.
//
// Fixture: local Supabase only (port 54322), own rows in Testorganisation A (removed afterwards) and Testfall C1 of
// Testorganisation C (gets its own name back). Synthetic data only. No fixed rule and no AI: layout only.
const PASSWORD = "navora-local-only";
const ORG_A = "00000000-0000-4000-b000-000000000011";
const ORG_C = "00000000-0000-4000-b000-000000000013";
const TEAM_C = "00000000-0000-4000-a000-000000000161";
const CASE_C1 = "00000000-0000-4000-a000-000000000261";
const NURSE_C_ID = "00000000-0000-4000-a000-000000000960";
const VISIT = "00000000-0000-4000-a000-00000039f101";
const PAUSE_EVENT = "00000000-0000-4000-a000-00000039f102";
const OFFER_CASE = "00000000-0000-4000-a000-00000039f103";
const OFFER = "00000000-0000-4000-a000-00000039f104";
const REQUEST = "00000000-0000-4000-a000-00000039f105";
const DB_URL = process.env.E2E_DB_URL ?? "postgresql://postgres:postgres@127.0.0.1:54322/postgres";
const LOCAL_DB = /^postgres(ql)?:\/\/[^@]+@(127\.0\.0\.1|localhost):54322\//;

function asOwner(sql: string): string {
  if (!LOCAL_DB.test(DB_URL)) throw new Error("TEAM-WIDTH-390-F1 fixture: only the local Supabase database (port 54322)");
  // Layout fixture: the rows are written as they are, without the triggers of the commands.
  return execFileSync("psql", [DB_URL, "-X", "-q", "-At", "-v", "ON_ERROR_STOP=1", "-c",
    `begin; set local session_replication_role = replica; ${sql}; commit;`], { encoding: "utf8" }).trim();
}

const clean = () => asOwner(`delete from public.care_visits where id = '${VISIT}';
  delete from public.case_lifecycle_events where id = '${PAUSE_EVENT}';
  delete from public.matching_requests where id = '${OFFER}';
  delete from public.cases where id = '${OFFER_CASE}';
  delete from public.partner_requests where id = '${REQUEST}'`);
const rename = (first: string, last: string) =>
  asOwner(`update public.cases set first_name = '${first}', last_name = '${last}' where id = '${CASE_C1}'`);

/** One open team search of Basel-Stadt, which Testteam Nord reads on /team. */
const seedOffer = (title: string) => asOwner(`
  insert into public.cases (organization_id, id, created_at, name, first_name, last_name, region, plz, status, urgency, bedarf, next_step)
  values ('${ORG_A}', '${OFFER_CASE}', private.now(), 'Testfall Breite', 'Testfall', 'Breite', 'Basel-Stadt', '4052', 'teampruefung', 'niedrig', 'Grundpflege', 'Team suchen');
  insert into public.matching_requests (organization_id, id, created_at, case_id, request_title, region, urgency, required_services, status)
  values ('${ORG_A}', '${OFFER}', private.now(), '${OFFER_CASE}', '${title}', 'Basel-Stadt', 'niedrig', array['Grundpflege'], 'open')`);

/** One open referral. A referral always has a stored urgency (partner_requests_order_shape), so «niedrig» is the widest label. */
const seedRequest = (title: string) => asOwner(`
  insert into public.partner_requests (organization_id, id, created_at, partner_name, partner_type, region, city, urgency, request_title, need_summary, status)
  values ('${ORG_A}', '${REQUEST}', private.now(), 'Testpartner Breite', 'Spital', 'Basel-Stadt', 'Teststadt', 'niedrig', '${title}', 'Synthetischer Bedarf', 'open')`);

const seedVisit = (status: string) => asOwner(`
  insert into public.care_visits (organization_id, id, created_at, case_id, team_id, visit_date, time_start, time_end,
    services_provided, billable, status, planned_minutes_c, responsible_user_id)
  values ('${ORG_C}', '${VISIT}', private.now() - interval '1 day', '${CASE_C1}', '${TEAM_C}',
    (private.now() at time zone 'Europe/Zurich')::date + ${DAY}, '14:00', '14:30', array['Grundpflege'], false, '${status}', 30, '${NURSE_C_ID}')`);

const DAY = 24; // a day no other spec uses (team-width-390.spec.ts has + 23)
const day = () => asOwner(`select (private.now() at time zone 'Europe/Zurich')::date + ${DAY}`);

async function open(page: Page, email: string, path: string, width: number) {
  await page.setViewportSize({ width, height: 844 });
  await page.goto("/login");
  await page.getByLabel("E-Mail").fill(email);
  await page.getByLabel("Passwort").fill(PASSWORD);
  await page.getByRole("button", { name: "Anmelden" }).click();
  await page.waitForURL((url) => !url.pathname.startsWith("/login"));
  await page.goto(path);
}

const LONG_WORD = "Langzeitpflegeunterstützung";
const ORDINARY = "Grundpflege nach Spitalaustritt";

test.describe("TEAM-WIDTH-390-F1: texts stay inside their card on a narrow phone", () => {
  test.beforeEach(() => clean());
  test.afterAll(() => {
    clean();
    rename("Testfall", "C1");
  });

  for (const [view, email, seed, label] of [
    ["/team", "pflege.test@navora.test", seedOffer, "niedrig"],
    ["/intake", "ops.test@navora.test", seedRequest, "niedrig"],
  ] as const) {
    test(`${view} at 320 px: «${LONG_WORD}» beside «${label}»`, async ({ page }) => {
      seed(LONG_WORD);
      await open(page, email, view, 320);
      const card = page.getByRole("article", { name: `Anfrage ${LONG_WORD}`, exact: true });
      await expect(card.getByRole("heading", { name: LONG_WORD })).toBeVisible();
      expect(await shownLines(card.getByRole("heading", { name: LONG_WORD })), "the word is whole").toEqual([LONG_WORD]);
      expect(await past(card.getByText(label, { exact: true }).first(), card), "the urgency stays inside the card").toBeLessThanOrEqual(0);
      expect(await stickingOut(page), "what sticks out of the page").toEqual([]);
      expect(await sideScroll(page), "no sideways scroll").toBeLessThanOrEqual(0);
    });

    // Control, green before and after (the lesson of UXR-465): the fix must not break ordinary words.
    test(`${view} at 320 px, control: «${ORDINARY}» breaks only at its spaces beside «${label}»`, async ({ page }) => {
      seed(ORDINARY);
      await open(page, email, view, 320);
      const card = page.getByRole("article", { name: `Anfrage ${ORDINARY}`, exact: true });
      const heading = card.getByRole("heading", { name: ORDINARY });
      await expect(heading).toBeVisible();
      expect((await shownLines(heading)).join(" ")).toBe(ORDINARY);
      expect(await shownLines(card.getByText(label, { exact: true }).first()), "the urgency stays on one line").toEqual([label]);
      expect(await past(card.getByText(label, { exact: true }).first(), card)).toBeLessThanOrEqual(0);
    });
  }

  for (const width of [320, 360]) {
    test(`/field at ${width} px: «Anna Schwarzenberger» beside the widest status breaks only at its space (UXR-466)`, async ({ page }) => {
      rename("Anna", "Schwarzenberger");
      asOwner(`insert into public.case_lifecycle_events (id, organization_id, case_id, kind, reason_code, actor_id, idempotency_key)
               values ('${PAUSE_EVENT}', '${ORG_C}', '${CASE_C1}', 'pause', 'client_absence', '${NURSE_C_ID}', '${PAUSE_EVENT}')`);
      seedVisit("planned");
      asOwner(`update public.care_visits set suspended_at = private.now(), suspended_by = '${PAUSE_EVENT}' where id = '${VISIT}'`);
      await open(page, "teamc.test@navora.test", `/field?datum=${day()}`, width);
      const card = page.getByRole("article", { name: /14:00 – 14:30/ });
      await expect(card.getByTestId("visit-status")).toHaveText("pausiert · Ferien / Abwesenheit der Klient:in");
      expect((await shownLines(card.getByRole("heading", { name: "Anna Schwarzenberger" }))).join(" ")).toBe("Anna Schwarzenberger");
      expect(await past(card.getByTestId("visit-status"), card), "the status stays inside the card").toBeLessThanOrEqual(0);
      expect(await shownLines(card.getByText("14:00 – 14:30", { exact: true })), "the time is on one line").toEqual(["14:00 – 14:30"]);
      expect(await sideScroll(page), "no sideways scroll").toBeLessThanOrEqual(0);
    });
  }

  // Control, green before and after: at 390 px a card that fits looks as before, the status beside the time.
  test("/field at 390 px, control: «Anna Muster» and «Geplant» stay side by side", async ({ page }) => {
    rename("Anna", "Muster");
    seedVisit("planned");
    await open(page, "teamc.test@navora.test", `/field?datum=${day()}`, 390);
    const card = page.getByRole("article", { name: /14:00 – 14:30/ });
    const [time, badge] = [await card.getByText("14:00 – 14:30", { exact: true }).boundingBox(), await card.getByTestId("visit-status").boundingBox()];
    expect(await shownLines(card.getByRole("heading", { name: "Anna Muster" }))).toEqual(["Anna Muster"]);
    expect(Math.abs(badge!.y - time!.y), "the status starts at the height of the time").toBeLessThanOrEqual(4);
    expect(badge!.x, "the status is right of the time").toBeGreaterThan(time!.x + 100);
  });

  for (const [status, label] of [["completed", "Abgeschlossen"], ["interrupted", "Nicht abgeschlossen"]] as const) {
    test(`/field at 390 px with text at 200 %: «${label}» stays inside its box (UXR-467)`, async ({ page }) => {
      rename("Anna", "Muster");
      seedVisit(status);
      await open(page, "teamc.test@navora.test", `/field?datum=${day()}`, 390);
      await page.addStyleTag({ content: "html { font-size: 200% }" }); // every size of the app is in rem
      const badge = page.getByRole("article", { name: /14:00 – 14:30/ }).getByTestId("visit-status");
      await expect(badge).toHaveText(label);
      expect(await badge.evaluate((el) => el.scrollWidth - el.clientWidth), "no text past the box").toBeLessThanOrEqual(0);
    });
  }
});
