import { execFileSync } from "node:child_process";
import { expect, request as playwrightRequest, test, type Page } from "@playwright/test";
import { zurichDay } from "./support/durchgang-time";

// R-SMK-CAP-A (PO decision 2026-12-10 19:39 on #2453): GET /api/order/state?id=<uuid>, the bounded read of ONE order's
// cover state the staging smoke uses at the /order row cap. Through the real app, session and database:
//   positive    the client reads her fresh order (id from «Auftrag bestätigt», `data-order-id`) and, after the Basel
//               nurse took it, «Gedeckt»; both answers are exactly the two lines the /order row shows (cra (ii));
//   foreign     an order of another client account (synthetic, moved there by the fixture) answers 404 with a body and
//               headers byte-identical to an unknown id, and /order does not show it either (cra (i));
//   permission  a nurse without a client account reads no order of the client (same 404); no session → /login;
//   input       an invalid or repeated id answers 400 and reads nothing.
// LEAVE1-3 (access end) is pinned at the database in pgTAP 228 (ending a seeded member's access here would change what
// the other specs see). Fixture: local seed accounts only (supabase/seed.sql), synthetic orders; psql on port 54322 only.
const CLIENT = "kundebs.test@navora.test"; // client of «Testheim Rhein (synthetisch)»; no organisation role
const NURSE_BS = "pflegebs.test@navora.test"; // registered nurse of Testteam Basel (HF), takes the order
const NURSE_NORD = "pflege.test@navora.test"; // nurse of Testteam Nord; no client account
const PASSWORD = "navora-local-only";
const DB_URL = process.env.E2E_DB_URL ?? "postgresql://postgres:postgres@127.0.0.1:54322/postgres";
const LOCAL_DB = /^postgres(ql)?:\/\/[^@]+@(127\.0\.0\.1|localhost):54322\//;
const OFFSET = 27; // the taken order's day (other order specs use 10–18 and 30–40)
const FOREIGN_OFFSET = 28;
const FOREIGN_ACCOUNT = "00000000-0000-4000-a000-00000000a5c1"; // synthetic second client account, no member
const UNKNOWN = "00000000-0000-4000-a000-00000000a5ff";
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

function psql(sql: string): string {
  if (!LOCAL_DB.test(DB_URL)) throw new Error("R-SMK-CAP-A fixture: only the local Supabase database (port 54322)");
  return execFileSync("psql", [DB_URL, "-X", "-q", "-At", "-v", "ON_ERROR_STOP=1", "-c", sql], { encoding: "utf8" }).trim();
}

async function signIn(page: Page, email: string) {
  await page.context().clearCookies();
  await page.goto("/login");
  await page.getByLabel("E-Mail").fill(email);
  await page.getByLabel("Passwort").fill(PASSWORD);
  await page.getByRole("button", { name: "Anmelden" }).click();
  await page.waitForURL((url) => !url.pathname.startsWith("/login"));
}

const deDate = (iso: string) => iso.split("-").reverse().join(".");

/** Places one HF order as the signed-in client and returns its id from «Auftrag bestätigt» (`data-order-id`). */
async function placeOrder(page: Page, day: string, start: string, end: string): Promise<string> {
  await page.goto("/order");
  const form = page.getByRole("form", { name: "Auftrag" });
  await form.getByLabel(/^Datum/).fill(deDate(day));
  await form.getByLabel("Beginn", { exact: true }).fill(start);
  await form.getByLabel("Ende", { exact: true }).fill(end);
  await form.getByLabel("Einsatzort (Postleitzahl)").selectOption("4051");
  await form.getByRole("radio", { name: "HF", exact: true }).check();
  await form.getByRole("checkbox", { name: "Grundpflege", exact: true }).check();
  await form.getByRole("button", { name: "Weiter zur Zusammenfassung" }).click();
  await page.getByTestId("order-summary").getByRole("button", { name: "Bestätigen & Absenden" }).click();
  const done = page.getByTestId("order-done");
  await expect(done).toContainText("Auftrag bestätigt");
  await expect(done).toHaveAttribute("data-order-id", UUID);
  return (await done.getAttribute("data-order-id"))!;
}

/** The two cover lines of the order's /order row, as the page shows them (detail null when the row has none). */
async function rowLines(page: Page, orderId: string) {
  await page.goto("/order");
  const row = page.getByTestId("client-orders").locator(`li[data-order-id="${orderId}"]`);
  await expect(row).toHaveCount(1);
  const detail = row.getByTestId("order-cover-detail");
  return {
    headline: (await row.getByTestId("order-cover-state").textContent())?.trim() ?? "",
    detail: (await detail.count()) === 0 ? null : (await detail.textContent())?.trim() ?? "",
  };
}

async function readState(page: Page, query: string) {
  return page.request.get(`/api/order/state?${query}`, { failOnStatusCode: false, maxRedirects: 0 });
}

test.describe.configure({ mode: "serial" });

test.describe("R-SMK-CAP-A: GET /api/order/state (one order, the client's own, the /order lines only)", () => {
  test("the client reads her fresh order and, after the take, «Gedeckt»: exactly the lines of her /order row", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 900 });
    const day = zurichDay(Date.now(), OFFSET);
    const when = `${deDate(day)} 09:00`;

    await signIn(page, CLIENT);
    const orderId = await placeOrder(page, day, "09:00", "13:00");
    const open = await readState(page, `id=${orderId}`);
    expect(open.status()).toBe(200);
    expect(open.headers()["cache-control"]).toBe("no-store");
    const openBody = await open.json();
    expect(Object.keys(openBody)).toEqual(["headline", "detail"]);
    expect(openBody.headline).toMatch(/^Noch nicht gedeckt · Beginn \S\S \d\d\.\d\d\., 09:00$/);
    expect(openBody).toEqual(await rowLines(page, orderId));
    // An upper-case id names the same order (the route lower-cases a well-formed uuid).
    expect(await (await readState(page, `id=${orderId.toUpperCase()}`)).json()).toEqual(openBody);

    await signIn(page, NURSE_BS);
    await page.goto("/team");
    const card = page.getByTestId("shift-offer-card").filter({ hasText: when }).last();
    await expect(card.getByTestId("shift-offer-tag")).toHaveText("Neues Angebot");
    await expect(card.getByRole("radio", { name: "Ich (Pflegekraft)" })).toBeChecked();
    await card.getByRole("button", { name: "Übernehmen mit Pflegekraft" }).click();
    await expect(page.getByTestId("shift-offer-card").filter({ hasText: when }).last().getByTestId("shift-offer-tag")).toHaveText("Übernommen");
    // The nurse has no client account: the same id reads nothing for her (404, the body of an unknown id).
    const nurseRead = await readState(page, `id=${orderId}`);
    expect(nurseRead.status()).toBe(404);
    expect(await nurseRead.json()).toEqual({ error: "not_found" });

    await signIn(page, CLIENT);
    const taken = await readState(page, `id=${orderId}`);
    expect(taken.status()).toBe(200);
    const takenBody = await taken.json();
    expect(takenBody.headline).toBe("Gedeckt · Person benannt, geprüft für HF");
    expect(takenBody.detail).toMatch(/^Team Testteam Basel · übernommen um \d\d:\d\d$/);
    expect(takenBody).toEqual(await rowLines(page, orderId));
  });

  test("an order of another client account answers the same 404 as an unknown id, and /order does not show it", async ({ page }) => {
    await signIn(page, CLIENT);
    const orderId = await placeOrder(page, zurichDay(Date.now(), FOREIGN_OFFSET), "10:00", "14:00");
    expect((await readState(page, `id=${orderId}`)).status()).toBe(200); // positive control before the move
    psql(`insert into public.client_accounts (id, organization_id, display_name, client_kind)
            values ('${FOREIGN_ACCOUNT}', '00000000-0000-4000-b000-000000000019', 'Fremder Haushalt R-SMK-CAP-A (synthetisch)', 'household')
            on conflict (id) do nothing;
          update public.partner_requests set client_account_id = '${FOREIGN_ACCOUNT}' where id = '${orderId}';`);
    expect(psql(`select client_account_id from public.partner_requests where id = '${orderId}'`)).toBe(FOREIGN_ACCOUNT);

    const foreign = await readState(page, `id=${orderId}`);
    const unknown = await readState(page, `id=${UNKNOWN}`);
    expect(foreign.status()).toBe(404);
    expect(unknown.status()).toBe(404);
    const [fb, ub] = [await foreign.text(), await unknown.text()];
    expect(fb).toBe(ub);
    expect(JSON.parse(fb)).toEqual({ error: "not_found" });
    const headers = (h: Record<string, string>) => ({ "cache-control": h["cache-control"], "content-type": h["content-type"], "content-length": h["content-length"] });
    expect(headers(foreign.headers())).toEqual(headers(unknown.headers()));
    expect(foreign.headers()["cache-control"]).toBe("no-store");

    await page.goto("/order");
    await expect(page.getByTestId("client-orders")).toBeVisible();
    await expect(page.locator(`li[data-order-id="${orderId}"]`)).toHaveCount(0);
  });

  test("an invalid or repeated id answers 400; a nurse without a client account reads nothing; no session goes to /login", async ({ page, baseURL }) => {
    await signIn(page, CLIENT);
    for (const q of ["", "id=", "id=abc", `id=${UNKNOWN}x`, `id=${UNKNOWN}&id=${UNKNOWN}`]) {
      const res = await readState(page, q);
      expect(res.status(), q).toBe(400);
      expect(await res.json()).toEqual({ error: "invalid_id" });
    }

    await signIn(page, NURSE_NORD);
    const nurse = await readState(page, `id=${UNKNOWN}`);
    expect(nurse.status()).toBe(404);
    expect(await nurse.json()).toEqual({ error: "not_found" });

    const anonymous = await playwrightRequest.newContext({ baseURL });
    try {
      const none = await anonymous.get(`/api/order/state?id=${UNKNOWN}`, { maxRedirects: 0, failOnStatusCode: false });
      expect(none.status()).toBeGreaterThanOrEqual(300);
      expect(none.status()).toBeLessThan(400);
      expect(new URL(none.headers()["location"] ?? "", baseURL).pathname).toBe("/login");
    } finally {
      await anonymous.dispose();
    }
  });
});
