import { execFileSync } from "node:child_process";
import { expect, test, type Locator, type Page, type Request } from "@playwright/test";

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

const breakCovers = () => psql("revoke execute on function public.my_covers() from authenticated");
const restoreCovers = () => psql("grant execute on function public.my_covers() to authenticated");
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

/**
 * The second layer of «never sends while its list is missing» (brief, negative case: button disabled AND the server action
 * not called): the form is submitted by script, past the disabled button, and no server action may leave the page.
 * Used on the alert note (an `onSubmit` form). The decision form is a React form action, which React resets after any
 * submit; a scripted submit there would empty her text, so its second layer is not driven this way (follow-up named in
 * the ready report of #2842).
 */
async function forcedSubmitSendsNothing(page: Page, form: Locator): Promise<void> {
  let actions = 0;
  const count = (r: Request) => {
    if (r.method() === "POST" && r.headers()["next-action"]) actions += 1;
  };
  page.on("request", count);
  try {
    await form.evaluate((f) => (f as HTMLFormElement).requestSubmit());
    await page.waitForTimeout(1_500);
  } finally {
    page.off("request", count);
  }
  expect(actions, "no server action is called while the list is missing").toBe(0);
}

test.describe("FIELD-DEGRADE-1-F1: typed text stays when its list cannot be read (390 px)", () => {
  test.afterAll(() => {
    restoreFollowups();
    restoreAlerts();
    restoreCovers();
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
      const alertsBox = firstOf(page, name).getByTestId("safety-alerts-missing");
      await expect(alertsBox, "the fixture: the alerts of the visit could not be read").toBeVisible();
      // UXR-487: a box with a border, as the missing look-back has, and it stays inside the 390 px page.
      await expect(alertsBox).toHaveClass(/\bborder-amber-600\b/);
      await expect(alertsBox).toHaveClass(/\bbg-amber-50\b/);
      expect(await alertsBox.evaluate((el) => getComputedStyle(el).borderTopWidth), "a visible border").not.toBe("0px");
      const box = await alertsBox.boundingBox();
      expect(box && box.x + box.width, "inside the page width").toBeLessThanOrEqual(page.viewportSize()?.width ?? 390);
      await expect(kept, "her form stays").toHaveCount(1);
      await expect(kept.getByLabel(/Notiz/)).toHaveValue(note);
      await expect(kept.getByLabel("ja", { exact: true })).toBeChecked();
      await expect(kept.getByRole("button", { name: "Speichern" }), "not sendable while the alerts are missing").toBeDisabled();
      await expect(kept).toContainText(FORM_KEPT);
      // The kept row does not show an earlier value as the current one.
      await expect(firstOf(page, name).getByTestId("alert-access_arrangement").getByTestId("alert-value")).not.toHaveText("nicht erfasst");
      await forcedSubmitSendsNothing(page, kept);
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

// FIELD-DEGRADE-1-F1 part 3 (ADR-279 points 9 to 11): UXR-484 (where the focus goes after a good «Erneut laden»), UXR-485
// (the line «erneut versucht» only for her tap, on its day) and UXR-486 (the hint list alone behaves like the box).
// `my_covers` fails by a revoked EXECUTE (42501), so the box stands; another list than the follow-ups, so «Zu erledigen» stays.
const TRIED_AGAIN = /Um \d{2}:\d{2} erneut versucht: Das fehlt weiterhin\./;
const anyBox = (page: Page) => page.getByTestId("field-not-loaded").or(page.getByTestId("visit-alerts-unavailable"));
/** UXR-484: the first link under «Zu erledigen», otherwise her first visit. */
async function backTarget(page: Page): Promise<Locator> {
  const links = page.getByTestId("todo-links").getByRole("link");
  return (await links.count()) > 0 ? links.first() : page.getByRole("list", { name: "Einsätze" }).getByRole("article").first();
}

test.describe("FIELD-DEGRADE-1-F1: after «Erneut laden» (390 px)", () => {
  test.afterAll(() => {
    restoreCovers();
    restoreFollowups();
  });

  test("UXR-484: back after her tap, with a link under «Zu erledigen»: the focus goes to that link", async ({ page }) => {
    test.setTimeout(150_000);
    const { name, client } = seedCase(`F${Date.now().toString(36)}`);
    await openField(page);
    await endNotCompleted(page, name, client);
    breakCovers();
    try {
      await page.reload();
      await expect(page.getByTestId("hydration-gate")).toHaveAttribute("data-hydrated", "true");
      await expect(page.getByTestId("todo-links").getByRole("link", { name: /Entscheid offen/ }), "the fixture: a link under «Zu erledigen»").toHaveCount(1);
      await page.getByTestId("field-not-loaded").getByRole("button", { name: "Erneut laden" }).click();
      await expect(page.getByTestId("field-not-loaded").getByRole("status")).toContainText(TRIED_AGAIN);
    } finally {
      restoreCovers();
    }
    await page.getByTestId("field-not-loaded").getByRole("button", { name: "Erneut laden" }).click();
    await expect(page.getByTestId("field-not-loaded")).toHaveCount(0, { timeout: 20_000 });
    const link = page.getByTestId("todo-links").getByRole("link").first();
    await expect(link).toBeFocused();
    await expect(link).toBeInViewport();
  });

  test("UXR-484: she scrolls on while «Erneut laden» reads: the page does not move when the box goes", async ({ page }) => {
    test.setTimeout(150_000);
    const { name } = seedCase(`S${Date.now().toString(36)}`);
    await openField(page);
    await page.setViewportSize({ width: 390, height: 520 });
    breakCovers();
    let restored = false;
    try {
      await page.reload();
      await expect(page.getByTestId("hydration-gate")).toHaveAttribute("data-hydrated", "true");
      // The read after her tap answers 3 s late, so that she can scroll meanwhile.
      await page.route((url) => url.pathname === "/field", async (route) => {
        if (route.request().headers()["rsc"] === "1") await new Promise((r) => setTimeout(r, 3_000));
        await route.continue();
      });
      restoreCovers();
      restored = true;
      await page.evaluate(() => window.scrollTo(0, 0));
      await page.getByTestId("field-not-loaded").getByRole("button", { name: "Erneut laden" }).click();
      await page.mouse.move(195, 300);
      await page.mouse.wheel(0, 240);
      await expect.poll(() => page.evaluate(() => window.scrollY), { message: "the fixture: she scrolled" }).toBeGreaterThan(0);
      const card = otherOf(page, name);
      const before = (await card.boundingBox())!.y;
      await expect(page.getByTestId("field-not-loaded")).toHaveCount(0, { timeout: 20_000 });
      await expect(await backTarget(page)).toBeFocused();
      const after = (await card.boundingBox())!.y;
      expect(Math.abs(after - before), `her visit stood at ${before} px and stands at ${after} px`).toBeLessThanOrEqual(4);
    } finally {
      await page.unroute((url) => url.pathname === "/field").catch(() => undefined);
      if (!restored) restoreCovers();
    }
  });

  test("UXR-485: the line «erneut versucht» is for her tap only: on «Folgetag» it is gone", async ({ page }) => {
    test.setTimeout(120_000);
    seedCase(`D${Date.now().toString(36)}`);
    await openField(page);
    breakCovers();
    try {
      await page.reload();
      await expect(page.getByTestId("hydration-gate")).toHaveAttribute("data-hydrated", "true");
      const box = page.getByTestId("field-not-loaded");
      await expect(box.getByRole("status")).not.toContainText("erneut versucht");
      await box.getByRole("button", { name: "Erneut laden" }).click();
      await expect(box.getByRole("status")).toContainText(TRIED_AGAIN);
      await page.getByRole("navigation", { name: "Tag wechseln" }).getByRole("link", { name: /Folgetag/ }).click();
      await expect(page).toHaveURL(/datum=/);
      await expect(box.getByRole("status"), "the covers are missing on the next day as well").toContainText("Übernahmen im Netzwerk");
      await expect(box.getByRole("status"), "no tap on this day").not.toContainText("erneut versucht");
    } finally {
      restoreCovers();
    }
  });

  test("UXR-486: only the hint list fails: a failed second try says so with the time and keeps the focus; back: the focus as in UXR-484", async ({ page }) => {
    test.setTimeout(120_000);
    seedCase(`H${Date.now().toString(36)}`);
    await openField(page);
    breakFollowups();
    try {
      await page.reload();
      await expect(page.getByTestId("hydration-gate")).toHaveAttribute("data-hydrated", "true");
      const notice = page.getByTestId("visit-alerts-unavailable");
      await expect(notice, "the fixture: only the hint list is missing").toHaveCount(1);
      await expect(page.getByTestId("field-not-loaded")).toHaveCount(0);
      const again = notice.getByRole("button", { name: "Erneut laden" });
      await again.click();
      await expect(notice.getByRole("status")).toContainText(TRIED_AGAIN);
      await expect(again).toBeFocused();
    } finally {
      restoreFollowups();
    }
    await page.getByTestId("visit-alerts-unavailable").getByRole("button", { name: "Erneut laden" }).click();
    await expect(anyBox(page)).toHaveCount(0, { timeout: 20_000 });
    const target = await backTarget(page);
    await expect(target).toBeFocused();
    await expect(target).toBeInViewport();
  });
});
