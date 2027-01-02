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
/** SIGN-IN-WAIT-F1: the end of her session on the server. */
const LOGOUT = "/auth/v1/logout?scope=global";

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
  await expect(page.getByTestId("start-other-way")).toHaveCount(0); // SIGN-IN-WAIT-F1: not after the first failure

  await reload(page).click();
  await expect(page.getByText("Auch dieses Mal konnte sie nicht geladen werden.")).toBeVisible({ timeout: 20_000 });
  // SIGN-IN-WAIT-F1 (CGR-388): after the second failure one sentence names another way than trying again.
  await expect(notice(page).getByRole("alert").getByTestId("start-other-way")).toBeVisible();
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

// SIGN-IN-WAIT-F1 (ADR-275): «Abmelden» on /start is an ordinary form to /auth/sign-out, not a server action.
const heading = (page: Page) => notice(page).getByRole("heading", { level: 1, name: "Die Anmeldung hat funktioniert." });
const signOutButton = (page: Page) => notice(page).getByRole("button", { name: "Abmelden", exact: true });
const SIGNED_OUT_UNCONFIRMED = "Auf diesem Gerät bist du abgemeldet. Ob deine Sitzung auch auf dem Server beendet wurde, konnte nicht bestätigt werden.";

/** Signed in with everything answering, then /start opened by a full load. Its heading has the focus once the script ran. */
async function onStart(page: Page) {
  await signIn(page);
  await page.waitForURL(/\/field$/, { timeout: 20_000 });
  await page.goto(`${APP}/start`);
  await expect(heading(page)).toBeFocused(); // UXR-464; also tells that the page's script has loaded
}

test("F1: «Erneut laden» waits, she taps «Abmelden»: it says so at once and /login opens within 2 s", async ({ page }) => {
  test.setTimeout(60_000);
  await page.setViewportSize({ width: 390, height: 844 });
  await onStart(page);
  setFault(ROLE, "hang");
  await reload(page).click();
  await expect(page.getByRole("button", { name: "Wird geladen …", exact: true })).toBeVisible();

  // 0.7 s on the way, so the words of the button can be seen before /login opens; it counts against the 2 s.
  await page.route(`${APP}/auth/sign-out`, async (route) => {
    await new Promise((done) => setTimeout(done, 700));
    await route.continue();
  });
  const tapped = Date.now();
  await signOutButton(page).click();
  await expect(notice(page).getByRole("button", { name: "Abmeldung läuft …", exact: true })).toBeVisible({ timeout: 500 });
  await page.waitForURL(/\/login$/, { timeout: 2_000 });
  expect(Date.now() - tapped).toBeLessThan(2_000);
  await expect(page.getByTestId("sign-out-unconfirmed")).toHaveCount(0); // Supabase confirmed

  // The late answer of «Erneut laden» does not bring her back, and no page of hers opens.
  setFault(null);
  await page.waitForTimeout(9_000); // the role read has given up by now (8 s)
  await expect(page).toHaveURL(/\/login$/);
  await page.goto(`${APP}/field`);
  await expect(page).toHaveURL(/\/login$/);
});

test("F2: Supabase does not answer: this device is signed out, /login says that the end on the server is not confirmed", async ({ page, context }) => {
  test.setTimeout(60_000);
  await onStart(page);
  const session = (await context.cookies()).filter((c) => c.name.startsWith("sb-") && c.name.includes("-auth-token"));
  expect(session.length).toBeGreaterThan(0);

  setFault(LOGOUT, "hang");
  await signOutButton(page).click();
  await page.waitForURL(/\/login$/, { timeout: 5_000 });
  await expect(page.getByTestId("sign-out-unconfirmed")).toHaveText(SIGNED_OUT_UNCONFIRMED);
  expect(hits).toBe(1);
  expect((await context.cookies()).filter((c) => session.some((s) => s.name === c.name))).toEqual([]);

  // A late answer that carries a session cookie (her session on the server still runs): it does not sign her in again.
  setFault(null);
  await context.addCookies(session);
  await page.goto(`${APP}/field`);
  await expect(page).toHaveURL(/\/login$/);
  await page.goto(`${APP}/`);
  await expect(page).toHaveURL(/\/login$/);

  // Only a sign-in ends that: afterwards her day opens as usual.
  await signIn(page);
  await page.waitForURL(/\/field$/, { timeout: 20_000 });
});

test("F3: the app does not answer: the page says that she is still signed in, never that she is signed out", async ({ page }) => {
  test.setTimeout(60_000);
  await onStart(page);
  await page.route(`${APP}/auth/sign-out`, () => undefined); // never answered
  await signOutButton(page).click();
  await expect(notice(page).getByRole("button", { name: "Abmeldung läuft …", exact: true })).toBeVisible();
  await expect(notice(page).getByRole("alert").filter({ hasText: "Auf diesem Gerät ist die Anmeldung noch aktiv." })).toBeVisible({ timeout: 10_000 });
  await expect(page).toHaveURL(/\/start$/);
  await expect(signOutButton(page)).not.toHaveAttribute("aria-disabled");
  await page.unroute(`${APP}/auth/sign-out`);
  await page.goto(`${APP}/field`);
  await expect(page).toHaveURL(/\/field$/); // what the page said is true
});

test("F4: a form of another site cannot sign her out", async ({ page }) => {
  test.setTimeout(60_000);
  // Another port of the same host: the same site, so the browser even sends her cookies along.
  const other = createServer((_req, res) =>
    res.writeHead(200, { "content-type": "text/html" }).end(`<form method="post" action="${APP}/auth/sign-out"><button>Los</button></form>`)
  );
  await new Promise<void>((done) => other.listen(0, "127.0.0.1", done));
  try {
    await signIn(page);
    await page.waitForURL(/\/field$/, { timeout: 20_000 });
    await page.goto(`http://127.0.0.1:${(other.address() as AddressInfo).port}/`);
    const [answer] = await Promise.all([page.waitForResponse(`${APP}/auth/sign-out`), page.getByRole("button", { name: "Los" }).click()]);
    expect(answer.status()).toBe(403);
    await page.goto(`${APP}/field`);
    await expect(page).toHaveURL(/\/field$/);
  } finally {
    other.closeAllConnections();
    await new Promise((done) => other.close(done));
  }
});

test("F5: after about 3 s of waiting one line outside the alert says how long it can take; it is gone afterwards", async ({ page }) => {
  test.setTimeout(60_000);
  await onStart(page);
  const slow = page.getByTestId("start-slow");
  setFault(ROLE, "hang");
  await reload(page).click();
  await page.waitForTimeout(1_500);
  await expect(slow).toHaveText("");
  await expect(slow).toHaveText("Das kann bis zu 15 Sekunden dauern.", { timeout: 3_000 });
  await expect(slow).toHaveAttribute("role", "status");
  await expect(notice(page).getByRole("alert").getByText("Das kann bis zu 15 Sekunden dauern.")).toHaveCount(0);
  await expect(reload(page)).toBeVisible({ timeout: 20_000 });
  await expect(slow).toHaveText("");
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
});
