import { execFileSync } from "node:child_process";
import { expect, request as playwrightRequest, test, type Page } from "@playwright/test";
import { zurichDay } from "./support/durchgang-time";
import { orderDaysQuery, zurichDayWindow } from "../staging-smoke/target";

// ORDER-CAP OC6 path (C1, PO decision 2026-12-08 02:39 CET on #2300): GET /api/order/days, the bounded days read the
// staging smoke uses instead of the whole /order list (client_order_days(), migration 0218; database rules in pgTAP 223).
// Asserts through the real app and session: positive (the client reads the day of an order she confirmed, and exactly
// the days the database holds for her in the window), days only (one key, plain dates), permission (a nurse without a
// client account reads no day; no session is sent to /login), bound (a window over 366 days, a backward or missing
// window answer 400, never an empty day list).
// Fixture: local seed accounts only (supabase/seed.sql); one synthetic order per run (as order-f1-list-degrade.spec.ts);
// the oracle is a read-only psql query on the local database (port 54322).
const CLIENT = "kundebs.test@navora.test"; // client of «Testheim Rhein (synthetisch)»; no organisation role
const NURSE = "pflege.test@navora.test"; // nurse of Testteam Nord; no client account
const PASSWORD = "navora-local-only";
const DB_URL = process.env.E2E_DB_URL ?? "postgresql://postgres:postgres@127.0.0.1:54322/postgres";
const LOCAL_DB = /^postgres(ql)?:\/\/[^@]+@(127\.0\.0\.1|localhost):54322\//;
const OFFSET = 18; // the order's day (other order specs use 10–16)

function psql(sql: string): string {
  if (!LOCAL_DB.test(DB_URL)) throw new Error("ORDER-CAP fixture: only the local Supabase database (port 54322)");
  return execFileSync("psql", [DB_URL, "-X", "-q", "-At", "-v", "ON_ERROR_STOP=1", "-c", sql], { encoding: "utf8" }).trim();
}

async function signIn(page: Page, email: string) {
  await page.goto("/login");
  await page.getByLabel("E-Mail").fill(email);
  await page.getByLabel("Passwort").fill(PASSWORD);
  await page.getByRole("button", { name: "Anmelden" }).click();
  await page.waitForURL((url) => !url.pathname.startsWith("/login"));
}

const deDate = (iso: string) => iso.split("-").reverse().join(".");

function windowQuery(fromOffset: number, toOffset: number) {
  const { fromMs, toMs } = zurichDayWindow(zurichDay(Date.now(), fromOffset), zurichDay(Date.now(), toOffset));
  return orderDaysQuery(fromMs, toMs);
}

/** Independent oracle: every Zurich day from start day to end day of each order of the client's accounts. */
function oracleDays(fromOffset: number, toOffset: number): string[] {
  const from = zurichDay(Date.now(), fromOffset);
  const to = zurichDay(Date.now(), toOffset);
  const out = psql(`
    select coalesce(string_agg(distinct d::date::text, ',' order by d::date::text), '')
    from public.partner_requests p
    join public.client_account_members m on m.client_account_id = p.client_account_id
    join auth.users u on u.id = m.user_id and u.email = '${CLIENT}'
    cross join lateral generate_series((p.starts_at at time zone 'Europe/Zurich')::date,
                                       (p.ends_at at time zone 'Europe/Zurich')::date, interval '1 day') d
    where p.order_kind is not null and d::date >= date '${from}' and d::date < date '${to}'`);
  return out === "" ? [] : out.split(",");
}

test.describe("ORDER-CAP: GET /api/order/days (days only, bounded, the client's own)", () => {
  test("the client reads the day of her new order and exactly her days in the window", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 900 });
    await signIn(page, CLIENT);
    await page.goto("/order");
    const day = zurichDay(Date.now(), OFFSET);
    const form = page.getByRole("form", { name: "Auftrag" });
    await form.getByLabel(/^Datum/).fill(deDate(day));
    await form.getByLabel("Beginn", { exact: true }).fill("08:00");
    await form.getByLabel("Ende", { exact: true }).fill("12:00");
    await form.getByLabel("Einsatzort (Postleitzahl)").selectOption("4102");
    await form.getByRole("radio", { name: "FaGe", exact: true }).check();
    await form.getByRole("checkbox", { name: "Grundpflege", exact: true }).check();
    await form.getByRole("button", { name: "Weiter zur Zusammenfassung" }).click();
    await page.getByTestId("order-summary").getByRole("button", { name: "Bestätigen & Absenden" }).click();
    await expect(page.getByTestId("order-done")).toContainText("Auftrag bestätigt");

    const res = await page.request.get(`/api/order/days?${windowQuery(OFFSET - 1, OFFSET + 2)}`, { failOnStatusCode: false });
    expect(res.status()).toBe(200);
    expect(res.headers()["cache-control"]).toBe("no-store");
    const body = (await res.json()) as { days: string[] };
    expect(Object.keys(body)).toEqual(["days"]);
    expect(body.days.every((d) => /^\d{4}-\d{2}-\d{2}$/.test(d))).toBe(true);
    expect(body.days).toContain(day);
    expect(body.days).toEqual(oracleDays(OFFSET - 1, OFFSET + 2));
  });

  test("a window over 366 days, a backward or a missing window is refused with 400, never an empty list", async ({ page }) => {
    await signIn(page, CLIENT);
    const tooLong = new URLSearchParams({
      von: new Date(Date.now()).toISOString(),
      bis: new Date(Date.now() + 367 * 86_400_000).toISOString(),
    }).toString();
    const backward = new URLSearchParams({ von: new Date(Date.now() + 86_400_000).toISOString(), bis: new Date().toISOString() }).toString();
    for (const q of [tooLong, backward, "von=2027-01-01T00:00:00Z", "von=2027-01-01&bis=2027-01-02"]) {
      const res = await page.request.get(`/api/order/days?${q}`, { failOnStatusCode: false });
      expect(res.status(), q).toBe(400);
      expect(await res.json()).toEqual({ error: "invalid_window" });
    }
  });

  test("a nurse without a client account reads no day; without a session the route sends to /login", async ({ page, baseURL }) => {
    await signIn(page, NURSE);
    const res = await page.request.get(`/api/order/days?${windowQuery(OFFSET - 1, OFFSET + 2)}`, { failOnStatusCode: false });
    expect(res.status()).toBe(200);
    expect(await res.json()).toEqual({ days: [] });

    const anonymous = await playwrightRequest.newContext({ baseURL });
    try {
      const none = await anonymous.get(`/api/order/days?${windowQuery(OFFSET - 1, OFFSET + 2)}`, { maxRedirects: 0, failOnStatusCode: false });
      expect(none.status()).toBeGreaterThanOrEqual(300);
      expect(none.status()).toBeLessThan(400);
      expect(new URL(none.headers()["location"] ?? "", baseURL).pathname).toBe("/login");
    } finally {
      await anonymous.dispose();
    }
  });
});
