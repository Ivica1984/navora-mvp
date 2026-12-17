import { execFileSync } from "node:child_process";
import { expect, test, type Locator, type Page } from "@playwright/test";
import { zurichDay } from "./support/durchgang-time";

// TEAM-DEGRADE 2 (contract docs/agents/briefs/TEAM-DEGRADE-2.md; conditions of `cra` on #2623, 2026-12-16; ADR-266): a part
// of /team or /operations that could not be read says so in its own place, and the rest of the page stays. Before, each of
// these reads replaced the whole page with the error page.
//
// The failure is forced by taking the read right from `authenticated` (pattern of team-degrade-1.spec.ts). Local Supabase
// only; every right is given back in `finally` and again in afterAll (one worker, serial run). Synthetic seed accounts only.
// It stores two assessments of Testfall 08 (cases P3 and P4b), entered through the page.
const PASSWORD = "navora-local-only";
const NURSE = "pflege.test@navora.test"; // registered nurse, Testteam Nord
const NURSE_ID = "00000000-0000-4000-a000-000000000902";
const INSTRUMENT_ID = "00000000-0000-4000-a000-000000000971";
const DB_URL = process.env.E2E_DB_URL ?? "postgresql://postgres:postgres@127.0.0.1:54322/postgres";
const LOCAL_DB = /^postgres(ql)?:\/\/[^@]+@(127\.0\.0\.1|localhost):54322\//;

function psql(sql: string): string {
  if (!LOCAL_DB.test(DB_URL)) throw new Error("TEAM-DEGRADE fixture: only the local Supabase database (port 54322)");
  return execFileSync("psql", [DB_URL, "-X", "-q", "-At", "-v", "ON_ERROR_STOP=1", "-c", sql], { encoding: "utf8" }).trim();
}

// [privilege to take, privilege to give back]: the read rights exactly as the migrations give them (the two tables: by column).
const fn = (name: string) => [`execute on function public.${name}`, `execute on function public.${name}`] as const;
const READS = {
  estimate: fn("billing_preview(date)"),
  drafts: fn("my_team_invoice_drafts()"),
  prices: fn("my_team_prices()"),
  assessments: fn("team_case_assessments()"),
  lifecycle: fn("team_case_lifecycle()"),
  continuity: fn("continuity_by_case(date)"),
  instruments: ["select on public.assessment_instruments",
    "select (id, organization_id, name, version, valid_from, valid_to, third_party_mark, created_at) on public.assessment_instruments"],
  gpNotices: ["select on public.case_gp_notices",
    "select (id, organization_id, case_id, team_id, informed_on, channel, task_id, recorded_by, recorded_at) on public.case_gp_notices"],
} as const;
type Read = keyof typeof READS;
const restore = (read: Read) => psql(`grant ${READS[read][1]} to authenticated`);

async function whileFailing(reads: readonly Read[], run: () => Promise<void>) {
  try {
    for (const read of reads) psql(`revoke ${READS[read][0]} from authenticated`);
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

const main = (page: Page) => page.getByRole("main");
const cards = (page: Page) => page.getByRole("article", { name: /^Fall / });
const card08 = (page: Page) => page.getByRole("article", { name: /Fall Testfall 08/ });
const caseBox = (page: Page) => page.getByTestId("case-parts-unavailable");

/** The page itself stands: header, open requests and the case cards. */
async function pageStands(page: Page) {
  await expect(page.getByTestId("reach-link")).toBeVisible();
  await expect(page.getByTestId("route-error")).toHaveCount(0);
  await expect(page.getByRole("heading", { name: "Schichtangebote" })).toBeVisible();
  await expect(card08(page)).toBeVisible();
}

async function onEveryCard(page: Page, testId: string, text: string) {
  const lines = cards(page).getByTestId(testId);
  await expect(lines).toHaveCount(await cards(page).count());
  await expect(lines.first()).toContainText(text);
  await expect(lines.getByRole("button")).toHaveCount(0); // the cards carry the line only
}

/** Testfall 08 runs again; later specs plan visits on it. The card has «Serie fortsetzen» too, so: in its status part. */
async function resume(page: Page) {
  const status = card08(page).getByTestId("case-lifecycle");
  await status.getByRole("button", { name: "Fortsetzen" }).click();
  await expect(status.getByRole("button", { name: "Pausieren" })).toBeVisible();
}

async function reloads(box: Locator) {
  const button = box.getByRole("button", { name: "Erneut laden" });
  await expect(button).toHaveCount(1);
  expect((await button.boundingBox())!.height).toBeGreaterThanOrEqual(44);
  await button.click();
  await expect(box).toHaveCount(0);
}

test.afterAll(async ({ browser }) => {
  for (const read of Object.keys(READS) as Read[]) restore(read);
  // A case that failed half-way must not leave Testfall 08 paused for the specs after this one.
  if (psql("select lifecycle from public.cases where id = '00000000-0000-4000-a000-000000000208'") !== "paused") return;
  const page = await browser.newPage();
  await signIn(page, NURSE);
  await page.goto("/team");
  await resume(page);
  await page.close();
});

test.describe("TEAM-DEGRADE 2: /team", () => {
  test.beforeEach(async ({ page }) => signIn(page, NURSE));

  test("control: with every read working nothing is reported as missing", async ({ page }) => {
    await page.goto("/team");
    await pageStands(page);
    await expect(main(page).getByText(/nicht geladen/i)).toHaveCount(0);
    await expect(page.getByTestId("billing-team").filter({ hasText: "Testteam Nord" })).toBeVisible();
    await expect(card08(page).getByRole("button", { name: "Pausieren" })).toBeVisible();
  });

  test("P1: the monthly estimate fails: its section says so, without a figure; «Erneut laden» brings it back", async ({ page }) => {
    await whileFailing(["estimate"], async () => {
      await page.goto("/team");
      await pageStands(page);
      const section = page.getByRole("region", { name: "Abrechnungsvorschau" });
      await expect(section.getByTestId("estimate-unavailable")).toContainText("Die Schätzung für diesen Monat konnte nicht geladen werden.");
      await expect(section.getByText("Keine Teams.")).toHaveCount(0);
      await expect(section.getByTestId("insurer-chf")).toHaveCount(0);
      await expect(section.getByRole("button", { name: "Abrechnungsfakten erzeugen" })).toHaveCount(0); // she could not see its result
      await expect(caseBox(page)).toHaveCount(0);
    });
    await reloads(page.getByTestId("estimate-unavailable"));
    await expect(page.getByTestId("billing-team").filter({ hasText: "Testteam Nord" })).toBeVisible();
  });

  test("P2: invoice drafts and prices fail: one box names both; never «Noch kein Rechnungsentwurf» or «noch keiner»", async ({ page }) => {
    await whileFailing(["drafts", "prices"], async () => {
      await page.goto("/team");
      await pageStands(page);
      const section = page.getByTestId("invoice-drafts");
      const box = section.getByTestId("invoices-unavailable");
      await expect(box).toContainText("Die Rechnungsentwürfe konnten nicht geladen werden.");
      await expect(box).toContainText("Die Stundenpreise konnten nicht geladen werden.");
      await expect(section.getByText(/Noch kein Rechnungsentwurf/)).toHaveCount(0);
      await expect(section.getByTestId("team-price")).toHaveCount(0);
    });
    await reloads(page.getByTestId("invoices-unavailable"));
    await expect(page.getByTestId("team-price").first()).toBeVisible();
  });

  test("P3: the assessments fail: never «Noch keine …», no act, the care plan names it; an open form keeps its entries", async ({ page }) => {
    await page.goto("/team");
    const section = card08(page).getByRole("region", { name: "Bedarfsabklärung" });
    const record = section.getByRole("button", { name: "Bedarfsabklärung erfassen" });
    const form = section.getByRole("form", { name: "Bedarfsabklärung erfassen" });
    const save = form.getByRole("button", { name: "Bedarfsabklärung speichern" });
    const line = section.getByTestId("assessments-unavailable");
    const reload = caseBox(page).getByRole("button", { name: "Erneut laden" });

    await whileFailing(["assessments", "instruments"], async () => {
      await page.reload();
      await pageStands(page);
      await onEveryCard(page, "assessments-unavailable", "Die Bedarfsabklärungen konnten nicht geladen werden.");
      await onEveryCard(page, "plan-basis-unavailable", "Auf welcher Bedarfsabklärung der Pflegeplan beruht");
      await expect(main(page).getByText("Noch keine Bedarfsabklärung erfasst.")).toHaveCount(0);
      await expect(section.getByRole("button")).toHaveCount(0);
      await expect(page.getByTestId("plan-review-command")).toHaveCount(0);
      await expect(caseBox(page)).toContainText("Nicht geladen: Bedarfsabklärung · Liste der Instrumente");
      await expect(reload).toHaveCount(1);
    });
    await reloads(caseBox(page));

    // A form is open and a later read of its part fails: the entries stay, nothing can be sent, and then it goes on.
    await record.click();
    await form.getByLabel("Datum der Abklärung").fill(zurichDay(Date.now(), -1));
    await form.getByLabel("Instrument").selectOption(INSTRUMENT_ID);
    await form.getByLabel("Abklärende Pflegefachperson").selectOption(NURSE_ID);
    await form.getByLabel("Referenz der vollständigen Abklärung").fill("E2E-DEGRADE-2");
    await whileFailing(["assessments", "instruments"], async () => {
      // Another act of hers on the same card brings a new state of the page, and these two reads fail in it.
      await card08(page).getByRole("button", { name: "Pausieren" }).click();
      const pause = card08(page).getByRole("form", { name: "Fall pausieren" });
      await pause.locator("select[name=code]").selectOption("hospital_stay");
      await pause.getByRole("button", { name: "Pausieren" }).click();
      await expect(line).toContainText("Deine Eingaben bleiben stehen.");
      await expect(save).toBeDisabled();
      await expect(form.getByLabel("Instrument")).toHaveValue(INSTRUMENT_ID);
      await expect(form.getByLabel("Referenz der vollständigen Abklärung")).toHaveValue("E2E-DEGRADE-2");
      await reload.click(); // fails again: still there
      await expect(reload).not.toHaveAttribute("aria-busy", "true");
      await expect(form.getByLabel("Referenz der vollständigen Abklärung")).toHaveValue("E2E-DEGRADE-2");
    });
    await reloads(caseBox(page));
    await expect(form.getByLabel("Instrument")).toHaveValue(INSTRUMENT_ID);
    await expect(form.getByLabel("Referenz der vollständigen Abklärung")).toHaveValue("E2E-DEGRADE-2");
    await save.click();
    await expect(section.getByTestId("assessment-current")).toContainText("Referenz: E2E-DEGRADE-2");
    await resume(page);
  });

  test("P4: only the instruments fail: the records stay, recording and replacing are unavailable with the reason", async ({ page }) => {
    await page.goto("/team");
    const section = card08(page).getByRole("region", { name: "Bedarfsabklärung" });
    await expect(section.getByRole("button", { name: "Korrigieren (ersetzen)" }).first()).toBeVisible(); // control, from P3
    await whileFailing(["instruments"], async () => {
      await page.reload();
      await pageStands(page);
      await expect(section.getByTestId("assessment-current")).toBeVisible();
      await expect(section.getByTestId("instruments-unavailable")).toContainText("Erfassen und Ersetzen sind zurzeit nicht möglich");
      await expect(section.getByRole("button", { name: /Bedarfsabklärung erfassen|Korrigieren/ })).toHaveCount(0);
      await expect(section.getByRole("button", { name: "Irrtümlich erfasst" }).first()).toBeVisible();
      await expect(caseBox(page)).toContainText("Nicht geladen: Liste der Instrumente");
    });
  });

  test("P4b: without the instruments, the named nurse can still confirm a record", async ({ page }) => {
    const section = card08(page).getByRole("region", { name: "Bedarfsabklärung" });
    await page.context().clearCookies();
    await signIn(page, "assist.test@navora.test"); // care assistant of the same team: her record waits for the named nurse
    await page.goto("/team");
    await section.getByRole("button", { name: "Bedarfsabklärung erfassen" }).click();
    const form = section.getByRole("form", { name: "Bedarfsabklärung erfassen" });
    await form.getByLabel("Datum der Abklärung").fill(zurichDay());
    await form.getByLabel("Instrument").selectOption(INSTRUMENT_ID);
    await form.getByLabel("Abklärende Pflegefachperson").selectOption(NURSE_ID);
    await form.getByLabel("Referenz der vollständigen Abklärung").fill("E2E-DEGRADE-2B");
    await form.getByRole("button", { name: "Bedarfsabklärung speichern" }).click();
    const current = section.getByTestId("assessment-current");
    await expect(current).toContainText("Referenz: E2E-DEGRADE-2B");
    await page.context().clearCookies();

    await signIn(page, NURSE);
    await whileFailing(["instruments"], async () => {
      await page.goto("/team");
      await expect(section.getByTestId("instruments-unavailable")).toBeVisible();
      await expect(current.getByTestId("assessment-state")).toHaveText("Status: nicht bestätigt");
      await current.getByRole("button", { name: "Als abklärende Pflegefachperson bestätigen" }).click();
      await expect(current.getByTestId("assessment-state")).toHaveText("Status: bestätigt");
    });
  });

  test("P5: the case status fails: every card says unknown, no act on it, the closed cases say so, planning stays open", async ({ page }) => {
    await whileFailing(["lifecycle"], async () => {
      await page.goto("/team");
      await pageStands(page);
      await onEveryCard(page, "case-status-unavailable", "Fallstatus unbekannt");
      await expect(main(page).getByRole("button", { name: /^(Pausieren|Fortsetzen|Fall abschliessen|Wiedereröffnen)$/ })).toHaveCount(0);
      await expect(page.getByTestId("closed-cases-unavailable")).toContainText("Die abgeschlossenen Fälle konnten nicht geladen werden.");
      await expect(card08(page).getByRole("button", { name: "Einsatz planen" })).toBeEnabled();
    });
    await reloads(caseBox(page));
    await expect(card08(page).getByRole("button", { name: "Pausieren" })).toBeVisible();
  });

  test("P6: continuity and the doctor notices fail with the status: one box with one button for all cards, no sideways scroll", async ({ page }) => {
    await whileFailing(["continuity", "gpNotices", "lifecycle"], async () => {
      await page.goto("/team");
      await pageStands(page);
      await onEveryCard(page, "continuity-unavailable", "Die Kontinuität für diesen Monat konnte nicht geladen werden.");
      await onEveryCard(page, "gp-unavailable", "Ob die Hausärztin oder der Hausarzt informiert wurde");
      await expect(page.getByTestId("gp-informed")).toHaveCount(0);
      await expect(caseBox(page)).toContainText("Nicht geladen: Hausärztin/Hausarzt informiert · Fallstatus · Kontinuität");
      await expect(main(page).getByRole("button", { name: "Erneut laden" })).toHaveCount(1);
      expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
    });
    await reloads(caseBox(page));
    await expect(card08(page).getByTestId("continuity")).toBeVisible();
  });

  test("P7: she pauses the case and only the read after it fails: the saved line stays, no card looks active, planning is refused", async ({ page }) => {
    await page.goto("/team");
    const status = card08(page).getByTestId("case-lifecycle");
    const visits = card08(page).getByRole("list", { name: "Geplante Einsätze" }).getByRole("listitem");
    await status.getByRole("button", { name: "Pausieren" }).click();
    const pause = status.getByRole("form", { name: "Fall pausieren" });
    await pause.locator("select[name=code]").selectOption("hospital_stay");
    await whileFailing(["lifecycle"], async () => {
      await pause.getByRole("button", { name: "Pausieren" }).click();
      await expect(status.getByTestId("case-status-unavailable")).toContainText("Fallstatus unbekannt");
      await expect(status.getByTestId("saved-act")).toHaveText("Pausierung gespeichert.");
      await expect(status.getByRole("button")).toHaveCount(0);

      const before = await visits.count();
      await card08(page).getByRole("button", { name: "Einsatz planen" }).click();
      const plan = card08(page).getByRole("form", { name: "Einsatz planen" });
      await plan.getByLabel("Datum").fill(zurichDay(Date.now(), 12));
      await plan.getByLabel("Von").fill("04:30");
      await plan.getByLabel("Bis").fill("05:00");
      await plan.getByLabel("A", { exact: true }).fill("30");
      await plan.getByRole("button", { name: "Einsatz speichern" }).click();
      await expect(plan.getByTestId("command-error")).toBeVisible(); // the database refuses (0024)
      await expect(plan.getByTestId("command-error")).toContainText("Der Fall ist pausiert."); // PAUSE-MOVE: and says why
      await expect(visits).toHaveCount(before);
      await plan.getByRole("button", { name: "Abbrechen" }).click();
    });
    await reloads(caseBox(page));
    await expect(status.getByTestId("case-paused")).toBeVisible();
    await expect(status.getByTestId("saved-act")).toHaveCount(0);
    await resume(page);
  });

  for (const read of Object.keys(READS) as Read[]) {
    test(`P8: only «${read}» fails: the page stands and names one missing part`, async ({ page }) => {
      await whileFailing([read], async () => {
        await page.goto("/team");
        await pageStands(page);
        await expect(main(page).getByRole("button", { name: "Erneut laden" })).toHaveCount(1);
      });
    });
  }

  test("P9: all eight fail, with the link of /field to one record: one box for the cases, in view, no sideways scroll", async ({ page }) => {
    await whileFailing(Object.keys(READS) as Read[], async () => {
      await page.goto("/team#bedarfsabklaerung-00000000-0000-4000-a000-000000000000");
      await pageStands(page);
      await expect(caseBox(page)).toHaveCount(1);
      await expect(caseBox(page)).toBeInViewport();
      const button = caseBox(page).getByRole("button", { name: "Erneut laden" });
      expect((await button.boundingBox())!.height).toBeGreaterThanOrEqual(44);
      await expect(main(page).getByRole("button", { name: "Erneut laden" })).toHaveCount(3); // the cases, the invoices, the estimate
      expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
    });
  });

  for (const name of ["team_cases", "team_offers", "team_plan_status"]) {
    test(`control: when ${name} fails, the error page stands, as before`, async ({ page }) => {
      const right = `execute on function public.${name}()`;
      try {
        psql(`revoke ${right} from authenticated`);
        await page.goto("/team");
        await expect(page.getByTestId("route-error")).toBeVisible();
      } finally {
        psql(`grant ${right} to authenticated`);
      }
    });
  }
});

test("TEAM-DEGRADE 2, O1: on /operations the estimate and the continuity fail in their own panel", async ({ page }) => {
  await signIn(page, "ops.test@navora.test");
  await whileFailing(["estimate", "continuity"], async () => {
    await page.goto("/operations");
    await expect(page.getByTestId("ops-case-lifecycle")).toBeVisible(); // the page itself stands
    await expect(page.getByTestId("estimate-unavailable")).toContainText("Die Schätzung für diesen Monat konnte nicht geladen werden.");
    await expect(page.getByTestId("continuity-unavailable")).toContainText("Die Kontinuität für diesen Monat konnte nicht geladen werden.");
    await expect(main(page).getByText(/^(Keine Teams\.|Keine laufenden Fälle\.)$/)).toHaveCount(0);
  });
  await page.getByTestId("estimate-unavailable").getByRole("button", { name: "Erneut laden" }).click();
  await expect(page.getByTestId("estimate-unavailable")).toHaveCount(0);
  await expect(page.getByTestId("continuity-unavailable")).toHaveCount(0);
  await expect(page.getByTestId("continuity-row").first()).toBeVisible();
});
