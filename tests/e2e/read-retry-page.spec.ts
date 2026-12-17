import { spawn, type ChildProcess } from "node:child_process";
import { createServer, request, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { expect, test, type Page } from "@playwright/test";

// READ-RETRY (brief docs/agents/briefs/READ-RETRY.md): one lost connection while /team or /field loads shows the page,
// not the error page; a second loss shows the error page as before. A second `next start` of the same build talks to
// the local Supabase through a small pass-through that closes the connection of one named function without an answer
// (R6 window 22: `team_case_assessments` took /team down). Reads only, synthetic seed; no row is changed.
const NURSE = "pflege.test@navora.test"; // org A, nurse, Testteam Nord (supabase/seed.sql)
const PASSWORD = "navora-local-only";
const PORT = 3001;
const APP = `http://127.0.0.1:${PORT}`;

let pass: Server;
let app: ChildProcess;
let output = "";
let drop: { fn: string; times: number } = { fn: "", times: 0 };
let calls = 0; // calls of `drop.fn` that arrived since the last setDrop

const setDrop = (fn: string, times: number) => {
  drop = { fn, times };
  calls = 0;
  output = "";
};

test.beforeAll(async () => {
  test.setTimeout(90_000);
  const upstream = new URL(process.env.SUPABASE_URL ?? "http://127.0.0.1:54321");
  if (!["127.0.0.1", "localhost"].includes(upstream.hostname)) throw new Error("READ-RETRY fixture: local Supabase only");
  pass = createServer((req, res) => {
    if (drop.fn && req.url === `/rest/v1/rpc/${drop.fn}`) {
      calls += 1;
      if (calls <= drop.times) return void req.socket.destroy();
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
  app.stdout?.on("data", (d) => (output += d));
  app.stderr?.on("data", (d) => (output += d));
  await expect(async () => expect((await fetch(`${APP}/login`)).status).toBe(200)).toPass({ timeout: 60_000 });
});

test.afterAll(async () => {
  app?.kill();
  pass?.closeAllConnections();
  await new Promise((done) => (pass ? pass.close(done) : done(null)));
});

async function signIn(page: Page) {
  setDrop("", 0);
  await page.goto(`${APP}/login`);
  await page.getByLabel("E-Mail").fill(NURSE);
  await page.getByLabel("Passwort").fill(PASSWORD);
  await page.getByRole("button", { name: "Anmelden" }).click();
  await page.waitForURL(/\/field$/);
}
const logged = (fn: string) =>
  output.split("\n").filter((l) => l.includes('"db.no_answer"') && l.includes(`"op":"${fn}"`)).map((l) => JSON.parse(l).code);

// TEAM-DEGRADE 2 (ADR-266): the assessments no longer take /team away, so after a second loss the page stays and names them.
// `team_cases` stands for the reads of /team that still do.
for (const [path, fn, after] of [
  ["/team", "team_cases", "route-error"], ["/team", "team_case_assessments", "case-parts-unavailable"], ["/field", "field_visits", "route-error"],
] as const) {
  test(`${path}: one lost connection of ${fn} shows the page, a second loss ${after === "route-error" ? "the error page" : "what is missing"}`, async ({ page }) => {
    await signIn(page);

    setDrop(fn, 1);
    await page.goto(`${APP}${path}`);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await expect(page.getByTestId("route-error")).toHaveCount(0);
    await expect(page.getByTestId(after)).toHaveCount(0);
    expect(calls).toBeGreaterThanOrEqual(2); // the dropped call and its repeat
    await expect.poll(() => logged(fn)).toEqual(["REPEAT_OK"]);

    setDrop(fn, Number.POSITIVE_INFINITY);
    await page.goto(`${APP}${path}`);
    await expect(page.getByTestId(after)).toBeVisible();
    if (after !== "route-error") await expect(page.getByTestId("route-error")).toHaveCount(0);
    await expect.poll(() => logged(fn)).toContain("REPEAT_LOST");
    expect(logged(fn)).not.toContain("REPEAT_OK");
  });
}
