import { execFileSync } from "node:child_process";
import { expect, test, type Locator, type Page } from "@playwright/test";

// FIELD-DEGRADE-1-F1 (brief docs/agents/briefs/FIELD-DEGRADE-1-F1.md, approved by `po` 2026-12-18 19:39; ADR-279), «Typed
// text». The first two cases were shown RED on `recovery/main` on the probe #2835 (`eb9ca456`, `ci` 50441970146, e2e:
// both failed at «her form stays», 484 passed). Text she typed in a form whose list cannot be read at the next carried
// reload stays: the form keeps her text, cannot send, says `FORM_KEPT`; once the list is read again one tap sends it.
// With nothing typed the form goes with its list (no empty kept form).
//
// How the next read fails while the page stays (the tab memory of FIELD-TEXT-KEEP survives only a client reload):
// - follow-up decision: EXECUTE on `team_visit_alerts()` is revoked from `authenticated` (42501, as perf1-field-degrade);
// - safety alert note: `field_safety_alerts(date)` answers with no row (CGR-363, as field-degrade.spec.ts).
// Then she taps «Einsatz starten» at another of her visits: the step's carried reload reads the page again.
// Local Supabase only (port 54322); grants and the renamed function come back in `finally` and in afterAll.
// Own synthetic case per test in Testorganisation S (new ids every run; visit_events append-only, nothing deleted).
const ORG_S = "00000000-0000-4000-b000-000000000019";
const TEAM_S = "00000000-0000-4000-a000-0000000001b9"; // Testteam Basel
const NURSE_S = "00000000-0000-4000-a000-0000000009e6"; // pflegebs.test, registered nurse HF (seed, ADR-180)
const NURSE = "pflegebs.test@navora.test";
const PASSWORD = "navora-local-only";
const DB_URL = process.env.E2E_DB_URL ?? "postgresql://postgres:postgres@127.0.0.1:54322/postgres";
const LOCAL_DB = /^postgres(ql)?:\/\/[^@]+@(127\.0\.0\.1|localhost):54322\//;
const FORM_KEPT = "Deine Eingaben bleiben stehen. Speichern geht wieder, sobald die Angaben geladen sind.";

function psql(sql: string): string {
  if (!LOCAL_DB.test(DB_URL)) throw new Error("FIELD-DEGRADE-1-F1 probe: only the local Supabase database (port 54322)");
  return execFileSync("psql", [DB_URL, "-X", "-q", "-At", "-v", "ON_ERROR_STOP=1", "-c", sql], { encoding: "utf8" }).trim();
}

const breakFollowups = () => psql("revoke execute on function public.team_visit_alerts() from authenticated");
const restoreFollowups = () => psql("grant execute on function public.team_visit_alerts() to authenticated");

const ALERTS = "public.field_safety_alerts(date)";
const KEPT = "field_safety_alerts_kept_fd1f1";
const alertsWithoutRows = () => psql(`begin;
  alter function ${ALERTS} rename to ${KEPT};
  create function public.field_safety_alerts(p_date date) returns table (visit_id uuid, category_code text) language sql stable
    as $$ select null::uuid, null::text where false $$;
  grant execute on function ${ALERTS} to authenticated;
  commit;`);
const restoreAlerts = () => psql(`do $$ begin
  if to_regprocedure('public.${KEPT}(date)') is not null then
    drop function ${ALERTS};
    alter function public.${KEPT}(date) rename to field_safety_alerts;
  end if;
end $$`);

/** Her own case with two planned visits today: `first` gets the typed text, `other` takes the step. */
function seedCase(tag: string): { name: string; client: string } {
  const name = `Testfall FDF1 ${tag}`;
  const caseId = psql(`insert into public.cases (organization_id, created_at, name, first_name, last_name, region, plz,
      status, urgency, bedarf, care_needs, next_step, assigned_team, assigned_team_id, needs_assessment_done_at)
    values ('${ORG_S}', private.now() - interval '30 days', '${name}', 'Testfall', 'FDF1 ${tag}', 'Basel-Stadt', '4051',
      'laufend', 'mittel', 'Grundpflege', array['Grundpflege'], 'Laufende Versorgung', 'Testteam Basel', '${TEAM_S}',
      private.now() - interval '29 days')
    returning id`);
  psql(`insert into public.care_visits (organization_id, created_at, case_id, team_id, visit_date, time_start, time_end,
      services_provided, billable, status, planned_minutes_a, responsible_user_id)
    values ('${ORG_S}', private.now() - interval '1 day', '${caseId}', '${TEAM_S}', (private.now() at time zone 'Europe/Zurich')::date,
            '22:41', '22:47', array['Grundpflege'], false, 'planned', 6, '${NURSE_S}'),
           ('${ORG_S}', private.now() - interval '1 day', '${caseId}', '${TEAM_S}', (private.now() at time zone 'Europe/Zurich')::date,
            '22:51', '22:57', array['Grundpflege'], false, 'planned', 6, '${NURSE_S}')`);
  return { name, client: `FDF1 ${tag}` };
}

async function openField(page: Page) {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/login");
  await page.getByLabel("E-Mail").fill(NURSE);
  await page.getByLabel("Passwort").fill(PASSWORD);
  await page.getByRole("button", { name: "Anmelden" }).click();
  await page.waitForURL((url) => !url.pathname.startsWith("/login"));
  await page.goto("/field");
  await expect(page.getByTestId("hydration-gate")).toHaveAttribute("data-hydrated", "true");
}

const firstOf = (page: Page, name: string): Locator => page.getByRole("article", { name: new RegExp(`22:41 – 22:47, ${name}`) });
const otherOf = (page: Page, name: string): Locator => page.getByRole("article", { name: new RegExp(`22:51 – 22:57, ${name}`) });

/** The step at her other visit; its carried reload reads the page again while the tab stays. */
async function stepElsewhere(page: Page, name: string) {
  const other = otherOf(page, name);
  await other.getByRole("button", { name: "Einsatz starten" }).click();
  await expect(other.getByTestId("visit-status")).toHaveText("Gestartet", { timeout: 20_000 });
}

/** Her visit `first` ended as not completed: its follow-up stands in «Entscheid offen». */
async function endNotCompleted(page: Page, name: string, client: string): Promise<Locator> {
  const first = firstOf(page, name);
  await first.getByRole("button", { name: "Einsatz starten" }).click();
  await expect(first.getByTestId("visit-status")).toHaveText("Gestartet");
  await first.getByRole("button", { name: "Nicht abgeschlossen beenden" }).click();
  const endForm = first.getByRole("form", { name: "Einsatz nicht abgeschlossen beenden" });
  await endForm.locator("select[name=code]").selectOption("client_transferred");
  await endForm.getByRole("button", { name: "Nicht abgeschlossen speichern" }).click();
  await expect(first.getByTestId("visit-status")).toHaveText("Nicht abgeschlossen");
  const row = page.getByTestId("followup-queue").getByTestId("followup-item").filter({ hasText: client });
  await expect(row, "the fixture: her follow-up stands in the list").toHaveCount(1);
  return row;
}

test.describe("FIELD-DEGRADE-1-F1: typed text stays when its list cannot be read (390 px)", () => {
  test.afterAll(() => {
    restoreFollowups();
    restoreAlerts();
  });

  test("a decision typed in «Entscheid offen», then the follow-up list cannot be read: form and text stay, not sendable; back: one tap sends", async ({ page }) => {
    test.setTimeout(150_000);
    const { name, client } = seedCase(`E${Date.now().toString(36)}`);
    const text = `Synthetisch: Angehörige informiert, Folgeeinsatz morgen (FDF1 ${name}).`;
    const stored = () => psql(`select count(*) from public.visit_status_notes where note = '${text}'`);
    await openField(page);
    const row = await endNotCompleted(page, name, client);
    await row.getByRole("button", { name: "Entscheid erfassen" }).click();
    const form = row.getByRole("form", { name: "Entscheid zur noch fälligen Pflege" });
    await form.locator("select[name=decision]").selectOption("follow_up_planned");
    await form.locator("textarea[name=note]").fill(text);

    const kept = page.getByRole("form", { name: "Entscheid zur noch fälligen Pflege" });
    breakFollowups();
    try {
      await stepElsewhere(page, name);
      await expect(page.getByTestId("visit-alerts-unavailable").or(page.getByTestId("field-not-loaded")),
        "the fixture: the follow-up list could not be read").toBeVisible();
      await expect(kept, "her form stays").toHaveCount(1);
      await expect(kept.locator("textarea[name=note]")).toHaveValue(text);
      await expect(kept.locator("select[name=decision]")).toHaveValue("follow_up_planned");
      const save = kept.getByRole("button", { name: "Entscheid speichern" });
      await expect(save, "not sendable while the list is missing").toBeDisabled();
      await expect(kept).toContainText(FORM_KEPT);
      await expect(page.getByTestId("todo-links").getByRole("link", { name: /Entscheid offen/ }), "no count for a list that failed").toHaveCount(0);
      expect(stored(), "nothing was sent").toBe("0");
    } finally {
      restoreFollowups();
    }

    // The list comes back: one tap sends what she typed; nothing was sent without it.
    await page.getByTestId("visit-alerts-unavailable").or(page.getByTestId("field-not-loaded")).getByRole("button", { name: "Erneut laden" }).click();
    await expect(page.getByTestId("visit-alerts-unavailable").or(page.getByTestId("field-not-loaded"))).toHaveCount(0, { timeout: 20_000 });
    await expect(kept).not.toContainText(FORM_KEPT);
    await expect(kept.locator("textarea[name=note]")).toHaveValue(text);
    expect(stored(), "nothing was sent before her tap").toBe("0");
    await kept.getByRole("button", { name: "Entscheid speichern" }).click();
    await expect.poll(stored, { timeout: 20_000 }).toBe("1");
  });

  test("nothing typed in the open decision form, then the follow-up list cannot be read: the form goes (no empty kept form)", async ({ page }) => {
    test.setTimeout(120_000);
    const { name, client } = seedCase(`N${Date.now().toString(36)}`);
    await openField(page);
    const row = await endNotCompleted(page, name, client);
    await row.getByRole("button", { name: "Entscheid erfassen" }).click();
    await expect(row.getByRole("form", { name: "Entscheid zur noch fälligen Pflege" })).toHaveCount(1);

    breakFollowups();
    try {
      await stepElsewhere(page, name);
      await expect(page.getByTestId("visit-alerts-unavailable").or(page.getByTestId("field-not-loaded")),
        "the fixture: the follow-up list could not be read").toBeVisible();
      await expect(page.getByRole("form", { name: "Entscheid zur noch fälligen Pflege" })).toHaveCount(0);
      await expect(page.getByTestId("followup-queue"), "no list that failed is shown as empty").toHaveCount(0);
    } finally {
      restoreFollowups();
    }
  });

  test("a note typed on the access alert, then that visit's alerts cannot be read: form and text stay, not sendable; back: one tap sends", async ({ page }) => {
    test.setTimeout(150_000);
    const { name } = seedCase(`A${Date.now().toString(36)}`);
    const note = `Synthetisch: Schlüssel im Kasten links (FDF1 ${name}).`;
    const stored = () => psql(`select count(*) from public.case_safety_alert_values where note = '${note}'`);
    await openField(page);
    const alert = firstOf(page, name).getByTestId("alert-access_arrangement");
    await alert.getByRole("button", { name: "Ändern" }).click();
    const form = alert.getByRole("form");
    await form.getByLabel("ja", { exact: true }).check();
    await form.getByLabel(/Notiz/).fill(note);

    const kept = firstOf(page, name).getByRole("form", { name: "Schlüssel- und Zugangsregelung" });
    alertsWithoutRows();
    try {
      await stepElsewhere(page, name);
      await expect(firstOf(page, name).getByTestId("safety-alerts-missing"), "the fixture: the alerts of the visit could not be read").toBeVisible();
      await expect(kept, "her form stays").toHaveCount(1);
      await expect(kept.getByLabel(/Notiz/)).toHaveValue(note);
      await expect(kept.getByLabel("ja", { exact: true })).toBeChecked();
      await expect(kept.getByRole("button", { name: "Speichern" }), "not sendable while the alerts are missing").toBeDisabled();
      await expect(kept).toContainText(FORM_KEPT);
      // The kept row does not show an earlier value as the current one.
      await expect(firstOf(page, name).getByTestId("alert-access_arrangement").getByTestId("alert-value")).not.toHaveText("nicht erfasst");
      expect(stored(), "nothing was sent").toBe("0");
    } finally {
      restoreAlerts();
    }

    await page.getByTestId("field-not-loaded").getByRole("button", { name: "Erneut laden" }).click();
    await expect(firstOf(page, name).getByTestId("safety-alerts-missing")).toHaveCount(0, { timeout: 20_000 });
    await expect(kept).not.toContainText(FORM_KEPT);
    await expect(kept.getByLabel(/Notiz/)).toHaveValue(note);
    expect(stored(), "nothing was sent before her tap").toBe("0");
    await kept.getByRole("button", { name: "Speichern" }).click();
    await expect.poll(stored, { timeout: 20_000 }).toBe("1");
  });
});
