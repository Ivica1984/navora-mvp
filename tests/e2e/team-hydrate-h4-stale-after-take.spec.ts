import { execFileSync } from "node:child_process";
import { expect, test, type Page } from "@playwright/test";
import { ORG_A_TEAM_REGION } from "./support/regions";
import { tapWrite } from "./support/write-tap";

// TEAM-HYDRATE H4 (brief `docs/agents/briefs/TEAM-HYDRATE.md`; staging case: path 24 on 03ae4a1c, #2272): a take is
// committed, the reload of /team that follows fails, and the screen must not stay silent or show the old card as open.
//
// The take's server action calls `revalidatePath("/team")`, so /team is re-rendered inside the action's own response.
// The failure is forced deterministically as in order-f1-f3-team-offers-degrade.spec.ts: after the offer is on screen
// and before the tap, EXECUTE on `public.team_offers()` is revoked from `authenticated`, so every /team render throws
// (`getTeamOffers`, PostgREST 42501), while the take itself (`decide_matching_request`) still commits. On staging the
// same state comes from a `57014` statement timeout, which cannot be triggered on purpose: CI only (named limit).
//
// Asserts: the request is accepted in the database; the screen shows one line «Deine Änderung wurde gespeichert. Die
// Ansicht ist nicht aktuell.» with «Erneut laden»; no «Fall übernehmen» button and no open offer card is left; the shell
// stays; no side scroll at 390 px. After the restore, «Erneut laden» brings /team back without the offer.
// Fixture: local Supabase only (port 54322); the grant is restored in `finally` and in afterAll (one worker, serial).
// Synthetic local-only accounts from supabase/seed.sql.
const OPS = "ops.test@navora.test";
const NURSE = "pflege.test@navora.test";
const PASSWORD = "navora-local-only";
const TITLE = "H4 Übernahme bei Ladefehler";
const DB_URL = process.env.E2E_DB_URL ?? "postgresql://postgres:postgres@127.0.0.1:54322/postgres";
const LOCAL_DB = /^postgres(ql)?:\/\/[^@]+@(127\.0\.0\.1|localhost):54322\//;

function psql(sql: string): string {
  if (!LOCAL_DB.test(DB_URL)) throw new Error("TEAM-HYDRATE H4 fixture: only the local Supabase database (port 54322)");
  return execFileSync("psql", [DB_URL, "-X", "-q", "-At", "-v", "ON_ERROR_STOP=1", "-c", sql], { encoding: "utf8" }).trim();
}
// Exactly the grant of migrations 0011 / 0086.
const breakOffers = () => psql("revoke execute on function public.team_offers() from authenticated");
const restoreOffers = () => psql("grant execute on function public.team_offers() to authenticated");

async function signIn(page: Page, email: string, landing: RegExp) {
  await page.goto("/login");
  await page.getByLabel("E-Mail").fill(email);
  await page.getByLabel("Passwort").fill(PASSWORD);
  await page.getByRole("button", { name: "Anmelden" }).click();
  await page.waitForURL(landing);
}

async function signOut(page: Page) {
  await page.goto("/operations");
  await page.getByRole("button", { name: "Abmelden" }).click();
  await page.waitForURL(/\/login$/);
}

test.afterAll(() => {
  restoreOffers();
});

test("TEAM-HYDRATE H4: a committed take whose /team reload fails says «gespeichert» and «nicht aktuell», never the open card", async ({ page }) => {
  test.setTimeout(180_000);
  // A new synthetic request for the nurse's team (same steps as team1-f3-write-tap-before-hydration.spec.ts).
  await signIn(page, OPS, /\/operations$/);
  await page.goto("/intake");
  const form = page.getByRole("form", { name: "Neue Anfrage" });
  await form.getByLabel("Zuweisende Stelle").fill("Testheim H4");
  await form.getByLabel(/^Dringlichkeit/).selectOption("mittel");
  await form.getByLabel("Quelle der Dringlichkeit").selectOption({ label: "vom Zuweiser angegeben" });
  await form.getByLabel("Region").selectOption(ORG_A_TEAM_REGION);
  await form.getByLabel("Titel").fill(TITLE);
  await form.getByLabel("Bedarf (Zusammenfassung)").fill("Synthetischer Bedarf, H4-Regressionstest.");
  await form.getByLabel("Leistungen (mit Komma getrennt)").fill("Grundpflege");
  await form.getByRole("button", { name: "Anfrage speichern" }).click();
  const card = page.getByRole("article", { name: `Anfrage ${TITLE}` });
  await card.getByRole("button", { name: "Prüfen und in Fall überführen" }).click();
  await card.getByLabel("Vorname").fill("Hilde");
  await card.getByLabel("Nachname").fill("Ladefehlertest");
  await card.getByLabel("Wohngemeinde").fill("Teststadt");
  await card.getByLabel("Kanton").selectOption("BE");
  await card.getByLabel("Krankenversicherer").fill("Testkasse");
  await card.getByLabel("Versicherungsart").selectOption("KVG");
  await card.getByLabel("Ärztliche Verordnung").selectOption("present");
  await card.getByLabel("Verordnung gültig bis").fill(new Date(Date.now() + 90 * 86_400_000).toISOString().slice(0, 10));
  await card.getByLabel("Gewünschter Beginn").fill(new Date(Date.now() + 86_400_000).toISOString().slice(0, 10));
  await card.getByLabel("Erwartete Stunden pro Woche").fill("6");
  await card.getByRole("checkbox").check();
  await card.getByRole("button", { name: "Fall eröffnen" }).click();
  await expect(card).toHaveCount(0);
  await signOut(page);

  await page.setViewportSize({ width: 390, height: 844 });
  await signIn(page, NURSE, /\/field$/);
  await page.goto("/team");
  const offer = page.getByRole("article", { name: `Anfrage Teamsuche: ${TITLE}` });
  const take = offer.getByRole("button", { name: "Fall übernehmen" });
  await expect(take).toBeEnabled({ timeout: 30_000 });
  await expect(page.getByTestId("stale-view")).toHaveCount(0);

  breakOffers();
  try {
    await tapWrite(page, take, "take case");
    // The take committed although the page cannot be loaded.
    await expect
      .poll(() => psql(`select status from public.matching_requests where request_title = 'Teamsuche: ${TITLE}'`), { timeout: 20_000 })
      .toBe("accepted");

    const line = page.getByTestId("stale-view");
    await expect(line).toHaveCount(1, { timeout: 20_000 });
    await expect(line).toHaveRole("alert");
    await expect(line).toHaveAttribute("data-saved", "true");
    await expect(line.getByTestId("stale-view-text")).toHaveText("Deine Änderung wurde gespeichert. Die Ansicht ist nicht aktuell.");
    const reload = line.getByRole("button", { name: "Erneut laden" });
    await expect(reload).toBeVisible();
    expect((await reload.boundingBox())?.height ?? 0).toBeGreaterThanOrEqual(44);
    // Never the old card as open: no take button and no open offer card for this request.
    await expect(page.getByRole("button", { name: "Fall übernehmen" })).toHaveCount(0);
    await expect(offer.getByRole("button", { name: "Ablehnen" })).toHaveCount(0);
    // The shell stays (the boundary replaces the page content only).
    await expect(page.getByTestId("shell-content")).toHaveCount(1);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  } finally {
    restoreOffers();
  }

  // With the read back, «Erneut laden» shows the current /team: the case is taken, the offer is gone, no stale line.
  await page.getByTestId("stale-view").getByRole("button", { name: "Erneut laden" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible({ timeout: 30_000 });
  await expect(page.getByTestId("stale-view")).toHaveCount(0);
  await expect(offer).toHaveCount(0);
});

test("TEAM-HYDRATE H4: a /team load error without a write of this tab claims nothing about saving", async ({ page }) => {
  await signIn(page, NURSE, /\/field$/);
  breakOffers();
  try {
    await page.goto("/team");
    const line = page.getByTestId("stale-view");
    await expect(line).toHaveCount(1);
    await expect(line).toHaveAttribute("data-saved", "false");
    await expect(line.getByTestId("stale-view-text")).toHaveText("Die Ansicht konnte nicht geladen werden. Die Ansicht ist nicht aktuell.");
    await expect(line.getByRole("button", { name: "Erneut laden" })).toBeVisible();
  } finally {
    restoreOffers();
  }
});
