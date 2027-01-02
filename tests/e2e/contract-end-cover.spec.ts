import { execFileSync } from "node:child_process";
import { expect, test, type Page } from "@playwright/test";
import { zurichDay } from "./support/durchgang-time";
import { TAKE_ENDED_STATUS } from "@/features/field/take-end";

// CONTRACT-END-COVER (brief docs/agents/briefs/CONTRACT-END-COVER.md, migration 0232) at 390 px, the whole flow:
//   kundebs.test     orders one day shift;
//   kolleginbs.test  (Testteam Basel) takes it naming herself;
//   mitarbeit.test   records her contract end for the day before: the shift is listed first, «Abbrechen» saves nothing,
//                    confirming releases it and the notice names it;
//   kolleginbs.test  reads the true reason on her own card; the client no longer reads «Gedeckt»;
//   pflegebs.test    sees the offer again, with no word about a contract, and takes it.
// The administrator switches team admission on first and puts everything back at the end. Synthetic local-only accounts
// (supabase/seed.sql). The seed gives Testorganisation S no administrator on purpose (pgTAP 126, G-b), so this spec makes
// mitarbeit.test, an account without any membership, its administrator for the length of the test, in the local
// database only, and removes the membership afterwards. Day 96 ahead: no other spec orders there. The rules are in pgTAP 240.
const PASSWORD = "navora-local-only";
const ADMIN = "mitarbeit.test@navora.test";
const ADMIN_ID = "00000000-0000-4000-a000-000000000a02";
const ORG = "00000000-0000-4000-b000-000000000019";
const DB_URL = process.env.E2E_DB_URL ?? "postgresql://postgres:postgres@127.0.0.1:54322/postgres";

function psql(sql: string) {
  if (!/^postgresql:\/\/[^@/]+@(127\.0\.0\.1|localhost):54322\//.test(DB_URL)) {
    throw new Error("CONTRACT-END-COVER fixture: only the local Supabase database (port 54322)");
  }
  execFileSync("psql", [DB_URL, "-X", "-q", "-v", "ON_ERROR_STOP=1", "-c", sql], { encoding: "utf8" });
}

test.beforeAll(() => {
  psql(`insert into public.organization_memberships (organization_id, user_id, role) values ('${ORG}', '${ADMIN_ID}', 'admin') on conflict do nothing`);
});
test.afterAll(() => {
  psql(`delete from public.organization_memberships where organization_id = '${ORG}' and user_id = '${ADMIN_ID}'`);
});

async function signIn(page: Page, email: string) {
  await page.context().clearCookies();
  await page.goto("/login");
  await page.getByLabel("E-Mail").fill(email);
  await page.getByLabel("Passwort").fill(PASSWORD);
  await page.getByRole("button", { name: "Anmelden" }).click();
  await page.waitForURL((url) => !url.pathname.startsWith("/login"));
}

const deDate = (iso: string) => iso.split("-").reverse().join(".");

async function noSidewaysScroll(page: Page) {
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
}

async function setAdmission(page: Page, on: boolean) {
  const section = page.getByRole("region", { name: "Aufnahme durch das Team" });
  const state = section.getByTestId("admission-switch");
  const action = on ? "Einschalten" : "Ausschalten";
  await section.getByRole("button", { name: action }).click();
  await section.getByTestId("admission-confirm").getByRole("button", { name: action }).click();
  await expect(state).toHaveText(on ? "Eingeschaltet" : "Ausgeschaltet");
}

test("a contract end before a taken shift: the administrator confirms it, the carer reads why, another colleague takes it", async ({ page }) => {
  test.setTimeout(120_000);
  await page.setViewportSize({ width: 390, height: 844 });
  const day = zurichDay(Date.now(), 96);
  const lastDay = zurichDay(Date.now(), 95);
  const when = `${deDate(day)} 09:00`;

  await signIn(page, "kundebs.test@navora.test");
  await page.goto("/order");
  const form = page.getByRole("form", { name: "Auftrag" });
  await form.getByLabel(/^Datum/).fill(deDate(day));
  await form.getByLabel("Beginn", { exact: true }).fill("09:00");
  await form.getByLabel("Ende", { exact: true }).fill("13:00");
  await form.getByLabel("Einsatzort (Postleitzahl)").selectOption("4051");
  await form.getByRole("radio", { name: "HF", exact: true }).check();
  await form.getByRole("checkbox", { name: "Grundpflege", exact: true }).check();
  await form.getByRole("button", { name: "Weiter zur Zusammenfassung" }).click();
  await page.getByTestId("order-summary").getByRole("button", { name: "Bestätigen & Absenden" }).click();
  await expect(page.getByTestId("order-done")).toContainText("Auftrag bestätigt");

  await signIn(page, "kolleginbs.test@navora.test");
  await page.goto("/team");
  const offer = () => page.getByTestId("shift-offer-card").filter({ hasText: when }).last();
  await expect(offer().getByRole("radio", { name: /^Ich/ })).toBeChecked();
  await offer().getByRole("button", { name: /^Übernehmen mit/ }).click();
  await expect(offer().getByTestId("shift-offer-tag")).toHaveText("Übernommen");

  // The administrator enters the last contract day: nothing is saved before she confirms the listed shift.
  await signIn(page, ADMIN);
  await page.goto("/admin");
  await setAdmission(page, true);
  const control = page.getByRole("region", { name: "Mitglieder" })
    .locator('li[aria-label^="Mitglied "]', { hasText: "Kollegin Basel S" }).getByLabel("Vertragsende", { exact: true });
  const enter = async () => {
    const f = control.getByRole("form", { name: "Vertragsende erfassen" });
    await f.getByLabel("Letzter Vertragstag").fill(lastDay);
    await f.getByRole("button", { name: "Speichern" }).click();
  };
  await control.getByRole("button", { name: "Vertragsende erfassen" }).click();
  await enter();
  const shifts = control.getByTestId("contract-end-shifts").getByRole("listitem");
  await expect(shifts).toHaveText([`${deDate(day)}, 09:00–13:00`]);
  const step = control.getByTestId("contract-end-shifts-confirm");
  await expect(step.getByTestId("contract-end-shifts-confirm-sentence")).toBeFocused();
  await expect(step).toContainText(`Letzter Vertragstag ${deDate(lastDay)}.`);
  await expect(control).not.toContainText("Testheim");
  await noSidewaysScroll(page);
  await step.getByRole("button", { name: "Abbrechen" }).click();
  await expect(step).toHaveCount(0);
  await page.reload();
  await expect(control.getByTestId("contract-end-line")).toHaveCount(0);

  await control.getByRole("button", { name: "Vertragsende erfassen" }).click();
  await enter();
  await step.getByRole("button", { name: "Speichern und Schicht abgeben" }).click();
  await expect(control.getByTestId("contract-end-notice"))
    .toContainText(`1 übernommene Schicht ist abgegeben und wieder ausgeschrieben: ${deDate(day)}, 09:00–13:00.`);
  await noSidewaysScroll(page);

  // Her own card says why.
  await signIn(page, "kolleginbs.test@navora.test");
  await page.goto(`/field?datum=${day}`);
  const card = page.getByRole("article", { name: /09:00 – 13:00/ });
  await expect(card.getByTestId("visit-status")).toHaveText(TAKE_ENDED_STATUS);
  await expect(card.getByTestId("take-ended")).toHaveText(
    "Die Übernahme gilt nicht mehr: die Schicht liegt nach deinem Vertragsende. Das Angebot geht wieder an alle passenden Teams.",
  );
  await noSidewaysScroll(page);

  // The client and the colleague read that the offer runs again, never why.
  await signIn(page, "kundebs.test@navora.test");
  await page.goto("/order");
  const order = page.getByTestId("client-orders").locator("li", { hasText: when }).last();
  await expect(order.getByTestId("order-cover-state")).toHaveText(/^Nicht mehr gedeckt/);
  await expect(order).not.toContainText(/Vertrag/);

  await signIn(page, "pflegebs.test@navora.test");
  await page.goto("/team");
  await expect(offer()).not.toContainText(/Vertrag/);
  await offer().getByRole("button", { name: /^Übernehmen mit/ }).click();
  await expect(offer().getByTestId("shift-offer-tag")).toHaveText("Übernommen");

  // Back to the seed's state: no contract end, admission off. The other colleague keeps the shift.
  await signIn(page, ADMIN);
  await page.goto("/admin");
  await control.getByRole("button", { name: "Vertragsende entfernen" }).click();
  await control.getByTestId("contract-end-remove-confirm").getByRole("button", { name: "Vertragsende entfernen" }).click();
  await expect(control.getByTestId("contract-end-notice")).toHaveText("Vertragsende entfernt.");
  await setAdmission(page, false);
});
