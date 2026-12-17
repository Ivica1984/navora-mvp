import { execFileSync } from "node:child_process";
import { expect, test, type Locator, type Page } from "@playwright/test";

// TEAM-WIDTH-390 (`po` 2026-12-17 10:11, #2623 comment 7801026076; staging-smoke 50003665939, path 24).
// A long name without a hyphen is one word. Next to a status or a button that keeps its width it pushed that element
// past the edge, and /field scrolled sideways at 390 px (7 px on staging, with the name of case 1).
//
// Fixture: local Supabase only (port 54322), Testorganisation C. Testfall C1 gets a long name for the time of these
// cases and its own name back afterwards. The visits lie on a day no other spec uses, and one open visit lies today.
// Synthetic data only. No fixed rule and no AI: layout only.
const NURSE = "teamc.test@navora.test";
const PASSWORD = "navora-local-only";
const ORG_C = "00000000-0000-4000-b000-000000000013";
const TEAM_C = "00000000-0000-4000-a000-000000000161";
const CASE_C1 = "00000000-0000-4000-a000-000000000261";
const NURSE_ID = "00000000-0000-4000-a000-000000000960";
const CARD_VISIT = "00000000-0000-4000-a000-00000039f001";
const OPEN_VISIT = "00000000-0000-4000-a000-00000039f002";
const PAUSE_EVENT = "00000000-0000-4000-a000-00000039f003";
const DB_URL = process.env.E2E_DB_URL ?? "postgresql://postgres:postgres@127.0.0.1:54322/postgres";
const LOCAL_DB = /^postgres(ql)?:\/\/[^@]+@(127\.0\.0\.1|localhost):54322\//;

function asOwner(sql: string): string {
  if (!LOCAL_DB.test(DB_URL)) throw new Error("TEAM-WIDTH-390 fixture: only the local Supabase database (port 54322)");
  // Layout fixture: the rows are written as they are, without the triggers of the commands.
  return execFileSync("psql", [DB_URL, "-X", "-q", "-At", "-v", "ON_ERROR_STOP=1", "-c",
    `begin; set local session_replication_role = replica; ${sql}; commit;`], { encoding: "utf8" }).trim();
}

const rename = (first: string, last: string) =>
  asOwner(`update public.cases set first_name = '${first}', last_name = '${last}' where id = '${CASE_C1}'`);
const clean = () => asOwner(`delete from public.care_visits where id in ('${CARD_VISIT}', '${OPEN_VISIT}');
  delete from public.case_lifecycle_events where id = '${PAUSE_EVENT}'`);

function seedVisit(id: string, dayOffset: number, start: string, end: string, status: string, responsible: string | null) {
  asOwner(`insert into public.care_visits (organization_id, id, created_at, case_id, team_id, visit_date, time_start, time_end,
             services_provided, billable, status, planned_minutes_c, responsible_user_id)
           values ('${ORG_C}', '${id}', private.now() - interval '1 day', '${CASE_C1}', '${TEAM_C}',
             (private.now() at time zone 'Europe/Zurich')::date + ${dayOffset}, '${start}', '${end}', array['Grundpflege'], false,
             '${status}', 30, ${responsible ? `'${responsible}'` : "null"})`);
}

const dayAt = (offset: number) => asOwner(`select (private.now() at time zone 'Europe/Zurich')::date + ${offset}`);

async function openField(page: Page, path: string) {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/login");
  await page.getByLabel("E-Mail").fill(NURSE);
  await page.getByLabel("Passwort").fill(PASSWORD);
  await page.getByRole("button", { name: "Anmelden" }).click();
  await page.waitForURL((url) => !url.pathname.startsWith("/login"));
  await page.goto(path);
  await expect(page.getByTestId("hydration-gate")).toHaveAttribute("data-hydrated", "true");
}

const sideScroll = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);

/** The lines an element's text really takes on the screen, for example ["Anna", "Muster"]. */
const shownLines = (target: Locator) => target.evaluate((element) => {
  const lines: string[] = [];
  let top: number | null = null;
  const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    for (let i = 0; i < (node.textContent ?? "").length; i++) {
      const range = document.createRange();
      range.setStart(node, i);
      range.setEnd(node, i + 1);
      const rect = range.getClientRects()[0];
      if (!rect) continue;
      if (top === null || Math.abs(rect.top - top) > 4) {
        lines.push("");
        top = rect.top;
      }
      lines[lines.length - 1] += node.textContent![i];
    }
  }
  return lines.map((line) => line.trim());
});

/** How far the right edge of `inner` lies past the right edge of `outer`, in px (0 or less: inside). */
async function past(inner: Locator, outer: Locator): Promise<number> {
  const [a, b] = [await inner.boundingBox(), await outer.boundingBox()];
  if (!a || !b) throw new Error("TEAM-WIDTH-390: an element has no box");
  return Math.round(a.x + a.width - (b.x + b.width));
}

test.describe("TEAM-WIDTH-390: a long name stays inside its card on /field at 390 px", () => {
  const DAY = 23;
  test.beforeAll(() => clean());
  test.afterAll(() => {
    clean();
    rename("Testfall", "C1");
  });

  for (const [status, label, first, last] of [
    ["cancelled", "Abgesagt", "Test", "Abwesenheitsvorschlagbaeibafgh"], // the stored name of staging-smoke window 62
    ["no_show", "Nicht angetroffen", "Anna", "Schwarzenbergeroberholzer"],
  ] as const) {
    test(`the card: «${first} ${last}» beside «${label}»`, async ({ page }) => {
      clean();
      rename(first, last);
      seedVisit(CARD_VISIT, DAY, "14:00", "14:30", status, NURSE_ID);
      await openField(page, `/field?datum=${dayAt(DAY)}`);
      const card = page.getByRole("article", { name: /14:00 – 14:30/ });
      await expect(card.getByTestId("visit-status")).toHaveText(label);
      await expect(card.getByRole("heading", { name: `${first} ${last}` }), "the whole name is shown").toBeVisible();
      expect(await past(card.getByTestId("visit-status"), card), "the status stays inside the card").toBeLessThanOrEqual(0);
      expect(await sideScroll(page), "no sideways scroll").toBeLessThanOrEqual(0);
    });
  }

  // UXR-465 (`uxa` on #2756, cce52567): the widest status of a visit card squeezed the time and an ordinary name into pieces.
  test("a paused visit: the time and «Anna Muster» stay whole beside the widest status", async ({ page }) => {
    clean();
    rename("Anna", "Muster");
    asOwner(`insert into public.case_lifecycle_events (id, organization_id, case_id, kind, reason_code, actor_id, idempotency_key)
             values ('${PAUSE_EVENT}', '${ORG_C}', '${CASE_C1}', 'pause', 'client_absence', '${NURSE_ID}', '${PAUSE_EVENT}')`);
    seedVisit(CARD_VISIT, DAY, "14:00", "14:30", "planned", NURSE_ID);
    asOwner(`update public.care_visits set suspended_at = private.now(), suspended_by = '${PAUSE_EVENT}' where id = '${CARD_VISIT}'`);
    await openField(page, `/field?datum=${dayAt(DAY)}`);
    const card = page.getByRole("article", { name: /14:00 – 14:30/ });
    const status = card.getByTestId("visit-status");
    await expect(status).toHaveText("pausiert · Ferien / Abwesenheit der Klient:in");
    expect(await shownLines(card.getByText("14:00 – 14:30", { exact: true })), "the time is on one line").toEqual(["14:00 – 14:30"]);
    const name = await shownLines(card.getByRole("heading", { name: "Anna Muster" }));
    expect(name.join(" "), "the name breaks only at its space").toBe("Anna Muster");
    expect(await past(status, card), "the status stays inside the card").toBeLessThanOrEqual(0);
    expect(await sideScroll(page), "no sideways scroll").toBeLessThanOrEqual(0);
  });

  test("«Offen im Team»: the next open visit of today beside «Übernehmen»", async ({ page }) => {
    clean();
    rename("Test", "Abwesenheitsvorschlagbaeibafgh");
    seedVisit(OPEN_VISIT, 0, "00:01", "00:31", "planned", null);
    await openField(page, "/field");
    const next = page.getByTestId("open-visit-next");
    await expect(next).toContainText("Test Abwesenheitsvorschlagbaeibafgh");
    expect(await past(next.getByRole("button", { name: "Übernehmen" }), next), "the button stays inside the row").toBeLessThanOrEqual(0);
    expect(await sideScroll(page), "no sideways scroll").toBeLessThanOrEqual(0);
  });
});
