import { execFileSync } from "node:child_process";
import { expect, test, type Page } from "@playwright/test";
import { zurichDay } from "./support/durchgang-time";
import { ORG_A_TEAM_REGION } from "./support/regions";

// TEAM-DEGRADE 1 (contract docs/agents/briefs/TEAM-DEGRADE-1.md; CGR-377, AUT-398, UXR-450, ADR-265): a list that could not
// be read says so. The cases T1–T5, W1, B1 and B2 were red on the base (probe #2727, e2e 153887890320).
//
// The failure is forced by taking the read right from `authenticated` (42501): the same path in the app as a time limit
// (57014), without depending on time (pattern of empty-form-guard.spec.ts). Local Supabase only; every right is given back
// in `finally` and again in afterAll (one worker, serial run). Synthetic accounts of supabase/seed.sql only.
const PASSWORD = "navora-local-only";
const DB_URL = process.env.E2E_DB_URL ?? "postgresql://postgres:postgres@127.0.0.1:54322/postgres";
const LOCAL_DB = /^postgres(ql)?:\/\/[^@]+@(127\.0\.0\.1|localhost):54322\//;

function psql(sql: string): string {
  if (!LOCAL_DB.test(DB_URL)) throw new Error("TEAM-DEGRADE fixture: only the local Supabase database (port 54322)");
  return execFileSync("psql", [DB_URL, "-X", "-q", "-At", "-v", "ON_ERROR_STOP=1", "-c", sql], { encoding: "utf8" }).trim();
}

// The read rights exactly as the migrations give them.
const READS = {
  leavers: "execute on function public.contract_end_handover()",
  successors: "execute on function public.team_successor_items()",
  lookback: "execute on function public.team_lookback_stops()",
  push: "execute on function public.team_push_status()",
  admissions: "execute on function public.team_admissions(uuid)",
  candidates: "execute on function public.team_take_candidates()",
  myContractEnd: "execute on function public.my_contract_end()",
  alertCategories: "execute on function public.active_safety_alert_categories()",
  contracts: "select on public.member_contract_events",
} as const;
type Read = keyof typeof READS;
const restore = (read: Read) => psql(`grant ${READS[read]} to authenticated`);

async function whileFailing(reads: readonly Read[], run: () => Promise<void>) {
  try {
    for (const read of reads) psql(`revoke ${READS[read]} from authenticated`);
    await run();
  } finally {
    for (const read of reads) restore(read);
  }
}

async function signIn(page: Page, email: string) {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/login");
  await page.getByLabel("E-Mail").fill(email);
  await page.getByLabel("Passwort").fill(PASSWORD);
  await page.getByRole("button", { name: "Anmelden" }).click();
  await page.waitForURL((url) => !url.pathname.startsWith("/login"));
}

const SUCCESSORS = "Offene Verantwortung nach Austritt";
const LEAVERS = "Austritte in den nächsten 14 Tagen";
const ADMISSIONS = "Aufnahme ins Team";
const NOBODY = "Niemand in eurem Team kann diese Schicht zurzeit übernehmen.";
const NOT_LOADED = "Wer diese Schicht übernehmen kann, konnte nicht geladen werden.";
const main = (page: Page) => page.getByRole("main");

test.afterAll(() => {
  for (const read of Object.keys(READS) as Read[]) restore(read);
});

test.describe("TEAM-DEGRADE 1: /team", () => {
  test("control: with every read working the lists stand and nothing is reported as missing", async ({ page }) => {
    await signIn(page, "teamc.test@navora.test");
    await page.goto("/team");
    await expect(page.getByRole("region", { name: SUCCESSORS })).toBeVisible();
    await expect(page.getByRole("region", { name: LEAVERS })).toBeVisible();
    await expect(page.getByTestId("push-team-status")).toBeVisible();
    await expect(main(page).getByText("Nicht geladen")).toHaveCount(0);
  });

  test("T1: three side lists fail in one load: one notice names all three, with one button; «Erneut laden» brings them back", async ({ page }) => {
    await signIn(page, "teamc.test@navora.test");
    const notice = main(page).getByRole("status").filter({ hasText: "Nicht geladen" });
    const box = page.getByTestId("side-lists-unavailable");
    const reload = box.getByRole("button", { name: "Erneut laden" });
    await whileFailing(["lookback", "successors", "leavers"], async () => {
      await page.goto("/team");
      await expect(page.getByTestId("reach-link")).toBeVisible(); // the page itself stands
      await expect(page.getByTestId("successor-item")).toHaveCount(0);
      await expect(page.getByTestId("leaver")).toHaveCount(0);
      await expect(notice).toHaveCount(1);
      await expect(notice).toContainText(`Nicht geladen: Rückblick nach einem Stopp · ${SUCCESSORS} · ${LEAVERS}`);
      await expect(notice).toContainText("Hier können Punkte fehlen, die ihr noch erledigen müsst.");
      await expect(reload).toHaveCount(1);
      expect((await reload.boundingBox())!.height).toBeGreaterThanOrEqual(44);
      await expect(page.getByRole("heading", { name: "Schichtangebote" })).toBeVisible(); // the rest of the page stands
      // A second failure: the notice stays and the page does not break.
      await reload.click();
      await expect(reload).not.toHaveAttribute("aria-busy", "true");
      await expect(notice).toContainText(SUCCESSORS);
    });
    await reload.click();
    await expect(box).toHaveCount(0);
    await expect(page.getByRole("region", { name: SUCCESSORS })).toBeVisible();
    await expect(page.getByRole("region", { name: LEAVERS })).toBeVisible();
  });

  test("T2: the look-back after a stopped assistant fails, and the page says so", async ({ page }) => {
    await signIn(page, "teamc.test@navora.test");
    await whileFailing(["lookback"], async () => {
      await page.goto("/team");
      await expect(page.getByTestId("reach-link")).toBeVisible();
      await expect(main(page).getByRole("status").filter({ hasText: "Nicht geladen" })).toContainText("Rückblick nach einem Stopp");
    });
  });

  test("T3: who receives signals outside the app fails, and the page says so", async ({ page }) => {
    await signIn(page, "teamc.test@navora.test");
    await whileFailing(["push"], async () => {
      await page.goto("/team");
      await expect(page.getByTestId("reach-link")).toBeVisible();
      await expect(page.getByTestId("push-team-status")).toHaveCount(0);
      await expect(main(page).getByText("Ob alle im Team Signale ausserhalb der App erhalten, konnte nicht geladen werden.")).toBeVisible();
      await expect(main(page).getByText(/Nicht geladen:/)).toHaveCount(0); // no list is missing
      await expect(main(page).getByRole("button", { name: "Erneut laden" })).toHaveCount(1);
    });
  });

  test("T4: the team admissions fail, and the page says so", async ({ page }) => {
    await signIn(page, "ohnequal.test@navora.test");
    await page.goto("/team");
    await expect(page.getByRole("region", { name: ADMISSIONS })).toBeVisible(); // control
    await whileFailing(["admissions"], async () => {
      await page.reload();
      await expect(page.getByTestId("reach-link")).toBeVisible();
      await expect(page.getByRole("region", { name: ADMISSIONS })).toHaveCount(0);
      await expect(main(page).getByRole("status").filter({ hasText: "Nicht geladen" })).toContainText(ADMISSIONS);
    });
  });

  test("T5: the possible persons of an open shift fail: the card says so, «Erneut laden» brings them back, «Ablehnen» works", async ({ page }) => {
    const day = zurichDay(Date.now(), 44).split("-").reverse().join(".");
    await signIn(page, "kundebs.test@navora.test");
    await page.goto("/order");
    const form = page.getByRole("form", { name: "Auftrag" });
    await form.getByLabel(/^Datum/).fill(day);
    await form.getByLabel("Beginn", { exact: true }).fill("07:00");
    await form.getByLabel("Ende", { exact: true }).fill("15:30");
    await form.getByLabel("Einsatzort (Postleitzahl)").selectOption("4051");
    await form.getByRole("radio", { name: "HF", exact: true }).check();
    await form.getByRole("checkbox", { name: "Grundpflege", exact: true }).check();
    await form.getByRole("button", { name: "Weiter zur Zusammenfassung" }).click();
    await page.getByTestId("order-summary").getByRole("button", { name: "Bestätigen & Absenden" }).click();
    await expect(page.getByTestId("order-done")).toContainText("Auftrag bestätigt");
    await page.context().clearCookies();

    await signIn(page, "pflegebs.test@navora.test");
    await page.goto("/team");
    const card = page.getByTestId("shift-offer-card").filter({ hasText: `${day} 07:00` }).last();
    await expect(card.getByRole("radio", { name: "Ich (Pflegekraft)" })).toBeVisible(); // control: she can take it
    await whileFailing(["candidates"], async () => {
      await page.reload();
      await expect(card.getByTestId("shift-offer-tag")).toHaveText("Neues Angebot");
      await expect(card.getByText(NOBODY)).toHaveCount(0);
      await expect(card.getByText(NOT_LOADED)).toBeVisible();
      await expect(card.getByRole("radio")).toHaveCount(0);
      await expect(card.getByRole("button", { name: /Übernehmen mit|Person wählen/ })).toHaveCount(0);
    });
    await card.getByRole("button", { name: "Erneut laden" }).click();
    await expect(card.getByText(NOT_LOADED)).toHaveCount(0);
    await expect(card.getByRole("radio", { name: "Ich (Pflegekraft)" })).toBeChecked(); // preselected, as on a first load
    await whileFailing(["candidates"], async () => {
      await page.reload();
      await expect(card.getByText(NOT_LOADED)).toBeVisible();
      // Other tests may have ordered a shift at the same time: exactly this one goes.
      const sameTime = page.getByTestId("shift-offer-card").filter({ hasText: `${day} 07:00` });
      const before = await sameTime.count();
      await card.getByRole("button", { name: "Ablehnen" }).click();
      await card.getByTestId("shift-offer-step").getByRole("button", { name: "Ablehnen" }).click();
      await expect(page.getByTestId("shift-offer-notice")).toContainText("Abgelehnt");
      await expect(sameTime).toHaveCount(before - 1);
    });
  });
});

test.describe("TEAM-DEGRADE 1: /work, /admin and /intake", () => {
  test("W1: the date her access ends fails, and /work says so", async ({ page }) => {
    await signIn(page, "teamc.test@navora.test");
    await page.goto("/work");
    await expect(page.getByTestId("contract-end-notice")).toBeVisible(); // control
    await whileFailing(["myContractEnd"], async () => {
      await page.reload();
      await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
      await expect(page.getByTestId("contract-end-notice")).toHaveCount(0);
      await expect(main(page).getByText(/konnte nicht geladen werden/)).toBeVisible();
    });
  });

  test("B1: the leavers fail, and /admin says so", async ({ page }) => {
    await signIn(page, "admind.test@navora.test");
    await whileFailing(["leavers"], async () => {
      await page.goto("/admin");
      await expect(page.getByRole("listitem", { name: "Mitglied Pflegekraft Vertrag D" })).toBeVisible();
      await expect(main(page).getByRole("status").filter({ hasText: "Nicht geladen" })).toContainText(LEAVERS);
    });
  });

  // EMPTY-FORM-GUARD (ADR-264) missed this form: an empty field could replace a recorded date.
  test("B2: the recorded contracts fail: no control for the contract end on any row; after «Erneut laden» the recorded date stands", async ({ page }) => {
    await signIn(page, "admind.test@navora.test");
    await page.goto("/admin");
    const member = page.getByRole("listitem", { name: "Mitglied Pflegekraft Vertrag D" });
    await expect(member.getByRole("button", { name: "Vertragsende ändern" })).toBeVisible(); // control: an end is recorded
    const recorded = await member.getByTestId("contract-end-line").textContent();
    await whileFailing(["contracts"], async () => {
      await page.reload();
      await expect(member).toBeVisible();
      await expect(main(page).getByRole("button", { name: /^Vertragsende / })).toHaveCount(0);
      await expect(member.getByTestId("contract-end-line")).toHaveText("Das Vertragsende konnte nicht geladen werden.");
      await expect(page.getByTestId("admin-lists-unavailable")).toContainText("Vertragsenden konnten nicht geladen werden.");
    });
    await page.getByTestId("admin-lists-unavailable").getByRole("button", { name: "Erneut laden" }).click();
    await expect(member.getByRole("button", { name: "Vertragsende ändern" })).toBeVisible();
    await expect(member.getByTestId("contract-end-line")).toHaveText(recorded!);
    await expect(page.getByTestId("admin-lists-unavailable")).toHaveCount(0);
  });

  test("I1: the categories of the safety alerts fail: /intake says so, typed text survives «Erneut laden», a referral can be recorded", async ({ page }) => {
    await signIn(page, "ops.test@navora.test");
    const notice = page.getByTestId("alert-categories-unavailable");
    await page.goto("/intake");
    await expect(page.getByRole("form", { name: "Neue Anfrage" })).toBeVisible();
    await expect(notice).toHaveCount(0); // control
    const form = page.getByRole("form", { name: "Neue Anfrage" });
    const need = form.getByLabel("Bedarf (Zusammenfassung)");
    await whileFailing(["alertCategories"], async () => {
      await page.reload();
      await expect(notice).toContainText("Sicherheitshinweise können zurzeit nicht erfasst werden");
      await form.getByLabel("Zuweisende Stelle").fill("Testspital Degrade");
      await form.getByLabel(/^Dringlichkeit/).selectOption("hoch");
      await form.getByLabel("Quelle der Dringlichkeit").selectOption({ label: "vom Zuweiser angegeben" });
      await form.getByLabel("Region").selectOption(ORG_A_TEAM_REGION);
      await form.getByLabel("Titel").fill("Austritt E2E Degrade");
      await need.fill("Synthetischer Bedarf, noch nicht gespeichert.");
      await notice.getByRole("button", { name: "Erneut laden" }).click(); // fails again
      await expect(notice.getByRole("button")).not.toHaveAttribute("aria-busy", "true");
      await expect(notice).toBeVisible();
      await expect(need).toHaveValue("Synthetischer Bedarf, noch nicht gespeichert.");
    });
    await notice.getByRole("button", { name: "Erneut laden" }).click();
    await expect(notice).toHaveCount(0);
    await expect(need).toHaveValue("Synthetischer Bedarf, noch nicht gespeichert.");
    await whileFailing(["alertCategories"], async () => {
      await form.getByRole("button", { name: "Anfrage speichern" }).click();
      await expect(page.getByRole("article", { name: "Anfrage Austritt E2E Degrade" })).toBeVisible();
    });
  });
});
