import { spawn, type ChildProcess } from "node:child_process";
import { createServer, request, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { expect, test, type Page } from "@playwright/test";

// SIGN-IN-WAIT (ADR-267): after a correct password she is led on within a limit, and never to a guessed page. As in
// read-retry-page.spec.ts, a second `next start` of the same build talks to the local Supabase through a small
// pass-through; here it lets one named request hang or answers it with a statement timeout. Reads only, synthetic seed.
const NURSE = "pflege.test@navora.test"; // org A, nurse, Testteam Nord (supabase/seed.sql)
const PASSWORD = "navora-local-only";
const PORT = 3002;
const APP = `http://127.0.0.1:${PORT}`;

/** The role read of the start page. The menu asks the same table with her user id, so its address differs. */
const ROLE = "/rest/v1/organization_memberships?select=role";
const INVITATIONS = "/rest/v1/rpc/accept_my_invitations";

let pass: Server;
let app: ChildProcess;
let fault: { url: string; how: "hang" | "fail" } | null = null;
let hits = 0;

const setFault = (url: string | null, how: "hang" | "fail" = "hang") => {
  fault = url ? { url, how } : null;
  hits = 0;
};

test.beforeAll(async () => {
  test.setTimeout(90_000);
  const upstream = new URL(process.env.SUPABASE_URL ?? "http://127.0.0.1:54321");
  if (!["127.0.0.1", "localhost"].includes(upstream.hostname)) throw new Error("SIGN-IN-WAIT fixture: local Supabase only");
  pass = createServer((req, res) => {
    if (fault && req.url === fault.url) {
      hits += 1;
      if (fault.how === "fail") {
        res.writeHead(500, { "content-type": "application/json" }).end(JSON.stringify({ code: "57014", message: "synthetic" }));
      }
      return; // "hang": no answer until the caller gives up
    }
    const out = request(
      { host: upstream.hostname, port: upstream.port, path: req.url, method: req.method, headers: req.headers },
      (answer) => {
        res.writeHead(answer.statusCode ?? 502, answer.headers);
        answer.pipe(res);
      }
    );
    out.on("error", () => res.destroy());
    req.pipe(out);
  });
  await new Promise<void>((done) => pass.listen(0, "127.0.0.1", done));

  app = spawn(process.execPath, ["node_modules/next/dist/bin/next", "start", "--hostname", "127.0.0.1", "--port", String(PORT)], {
    env: { ...process.env, SUPABASE_URL: `http://127.0.0.1:${(pass.address() as AddressInfo).port}` },
  });
  await expect(async () => expect((await fetch(`${APP}/login`)).status).toBe(200)).toPass({ timeout: 60_000 });
});

test.beforeEach(() => setFault(null));

test.afterAll(async () => {
  app?.kill();
  pass?.closeAllConnections();
  await new Promise((done) => (pass ? pass.close(done) : done(null)));
});

async function signIn(page: Page) {
  await page.goto(`${APP}/login`);
  await page.getByLabel("E-Mail").fill(NURSE);
  await page.getByLabel("Passwort").fill(PASSWORD);
  await page.getByRole("button", { name: "Anmelden" }).click();
}
const notice = (page: Page) => page.getByTestId("start-not-loaded");
const reload = (page: Page) => page.getByRole("button", { name: "Erneut laden", exact: true });

test("E1: her role does not answer: /start says so at 390 px, and «Erneut laden» leads to «Mein Tag» once it answers", async ({ page }) => {
  test.setTimeout(60_000);
  await page.setViewportSize({ width: 390, height: 844 });
  setFault(ROLE, "hang");
  await signIn(page);
  await page.waitForURL(/\/start$/, { timeout: 20_000 });
  await expect(notice(page).getByRole("heading", { level: 1, name: "Die Anmeldung hat funktioniert." })).toBeVisible();
  await expect(notice(page).getByRole("alert")).toHaveText("Die Startseite konnte nicht geladen werden.");
  await expect(page.getByRole("navigation")).toHaveCount(0);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
  for (const button of [reload(page), notice(page).getByRole("button", { name: "Abmelden" })]) {
    expect((await button.boundingBox())?.height).toBeGreaterThanOrEqual(44);
  }

  // While it loads, the button says so and a second tap starts nothing.
  setFault(ROLE, "hang");
  await reload(page).click();
  const loading = page.getByRole("button", { name: "Wird geladen …", exact: true });
  await expect(loading).toHaveAttribute("aria-disabled", "true");
  await loading.click({ force: true });
  await expect(reload(page)).toBeVisible({ timeout: 20_000 });
  await page.waitForTimeout(500); // a second, queued load would have started by now
  await expect(reload(page)).not.toHaveAttribute("aria-disabled");
  expect(hits).toBe(1);

  setFault(null);
  await reload(page).click();
  await page.waitForURL(/\/field$/);
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
});

test("E2: the role read fails: not «Ausnahmen»; a second failure is said; `/` behaves the same", async ({ page }) => {
  test.setTimeout(60_000);
  setFault(ROLE, "fail");
  await signIn(page);
  await page.waitForURL(/\/start$/, { timeout: 20_000 });
  await expect(page.getByText("Auch dieses Mal konnte sie nicht geladen werden.")).toHaveCount(0);

  await reload(page).click();
  await expect(page.getByText("Auch dieses Mal konnte sie nicht geladen werden.")).toBeVisible({ timeout: 20_000 });
  await expect(reload(page)).toBeFocused();
  await expect(page).toHaveURL(/\/start$/);

  setFault(ROLE, "fail");
  await page.goto(`${APP}/`);
  await expect(page).toHaveURL(/\/start$/);
  expect(hits).toBeGreaterThanOrEqual(1);

  setFault(null);
  await page.goto(`${APP}/`);
  await expect(page).toHaveURL(/\/field$/);
});

test("E3: the invitations do not answer: she reaches «Mein Tag»", async ({ page }) => {
  test.setTimeout(60_000);
  setFault(INVITATIONS, "hang");
  await signIn(page);
  await page.waitForURL(/\/field$/, { timeout: 20_000 });
  expect(hits).toBe(1);
});

test("E4: «Erneut laden» and «Abmelden» work before the script of the page has loaded", async ({ browser }) => {
  test.setTimeout(60_000);
  const context = await browser.newContext({ javaScriptEnabled: false });
  const page = await context.newPage();
  await signIn(page);
  await page.waitForURL(/\/field$/);
  await page.goto(`${APP}/start`);
  await reload(page).click();
  await page.waitForURL(/\/field$/);
  await page.goto(`${APP}/start`);
  await notice(page).getByRole("button", { name: "Abmelden" }).click();
  await page.waitForURL(/\/login$/);
  await context.close();
});

test("E5: without a session /start leads to the sign-in", async ({ page }) => {
  await page.goto(`${APP}/start`);
  await expect(page).toHaveURL(/\/login$/);
});
