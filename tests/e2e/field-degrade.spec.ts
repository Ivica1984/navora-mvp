import { execFileSync } from "node:child_process";
import { expect, test, type Page } from "@playwright/test";

// FIELD-DEGRADE-1, part 1b (contract docs/agents/briefs/FIELD-DEGRADE-1.md; ADR-272; red first #2621): a side list of /field
// cannot be read. Her visits stay, one box names what is missing, and nothing missing looks like «nothing there».
// On staging the failure was a statement timeout (57014); here EXECUTE is revoked from `authenticated` (42501): the same path
// in the app, without depending on a time. The controls (visits, safety alerts) stand in `field-degrade-look-back.spec.ts`.
// Local Supabase only (port 54322); grants and the one swapped function come back in `finally` and in afterAll. Own synthetic
// case of Testorganisation C with three visits: one is hers, one is open and she takes
// it, one (tomorrow) she covers.
const NURSE = "teamc.test@navora.test";
const PASSWORD = "navora-local-only";
const ORG_C = "00000000-0000-4000-b000-000000000013";
const TEAM_C = "00000000-0000-4000-a000-000000000161";
const CASE = "00000000-0000-4000-a000-0000000fd1c2";
const NURSE_ID = "00000000-0000-4000-a000-000000000960";
const HERS = "00000000-0000-4000-a000-0000000fd202";
const COVERED = "00000000-0000-4000-a000-0000000fd203";
const OPEN = { id: "00000000-0000-4000-a000-0000000fd201", start: "23:41", end: "23:49" };
const DB_URL = process.env.E2E_DB_URL ?? "postgresql://postgres:postgres@127.0.0.1:54322/postgres";
const LOCAL_DB = /^postgres(ql)?:\/\/[^@]+@(127\.0\.0\.1|localhost):54322\//;

/** Each list, and the words the box uses for it. */
const LISTS = [
  ["field_returned_reports", "Zurückgegebene Berichte"], // UXR-483 (FIELD-DEGRADE-1-F1)
  ["field_countersign_queue", "Zur Gegenzeichnung"],
  ["my_assessments_to_confirm", "Zu bestätigen: Bedarfsabklärung"],
  ["team_offers", "Anfragen an dein Team"],
  ["team_open_visits", "Offen im Team"],
  ["cover_offers", "Übernahmen im Netzwerk"],
  ["my_covers", "Übernahmen im Netzwerk"],
  ["team_open_reports", "Offene Berichte im Team"],
  ["team_absences", "Abwesenheiten im Team"],
  ["quality_event_types", "Die Liste der Qualitätsereignisse"],
] as const;
const ALL = [...LISTS.map(([name]) => name), "field_since_last", "team_visit_alerts"];

function psql(sql: string): string {
  if (!LOCAL_DB.test(DB_URL)) throw new Error("FIELD-DEGRADE-1b fixture: only the local Supabase database (port 54322)");
  return execFileSync("psql", [DB_URL, "-X", "-q", "-At", "-v", "ON_ERROR_STOP=1", "-c", sql], { encoding: "utf8" }).trim();
}
/** The right to read `name`: EXECUTE on the one function of that name, or SELECT on the one table. */
function right(name: string): string {
  if (name === "quality_event_types") return "select on public.quality_event_types";
  const found = psql(`select p.oid::regprocedure from pg_proc p where p.pronamespace = 'public'::regnamespace and p.proname = '${name}'`);
  if (found === "" || found.includes("\n")) throw new Error(`expected exactly one public.${name}, got «${found}»`);
  return `execute on function public.${found.replace(/^public\./, "")}`;
}
const breakRead = (name: string) => psql(`revoke ${right(name)} from authenticated`);
const restoreRead = (name: string) => psql(`grant ${right(name)} to authenticated`);

/** CGR-363: the read works and has no row, as when a visit appears between two reads. The real function is only renamed. */
const ALERTS = "public.field_safety_alerts(date)";
const KEPT = "field_safety_alerts_kept_fd1b";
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

function seed() {
  psql(`begin;
    insert into public.cases (organization_id, id, created_at, name, first_name, last_name, region, plz, status, urgency,
                              bedarf, care_needs, next_step, assigned_team, assigned_team_id, needs_assessment_done_at)
    values ('${ORG_C}', '${CASE}', private.now() - interval '30 days', 'Testfall C-FD2', 'Testfall', 'C-FD2', 'Basel-Stadt', '4052',
            'laufend', 'mittel', 'Grundpflege', array['Grundpflege'], 'Laufende Versorgung', 'Testteam C', '${TEAM_C}', private.now() - interval '29 days')
    on conflict (id) do nothing;
    insert into public.care_visits (organization_id, id, created_at, case_id, team_id, visit_date, time_start, time_end,
                                    services_provided, billable, status, planned_minutes_a, responsible_user_id)
    values ('${ORG_C}', '${OPEN.id}', private.now() - interval '1 day', '${CASE}', '${TEAM_C}', (private.now() at time zone 'Europe/Zurich')::date,
            '${OPEN.start}', '${OPEN.end}', array['Grundpflege'], false, 'planned', 8, null),
           ('${ORG_C}', '${HERS}', private.now() - interval '1 day', '${CASE}', '${TEAM_C}', (private.now() at time zone 'Europe/Zurich')::date,
            '23:31', '23:39', array['Grundpflege'], false, 'planned', 8, '${NURSE_ID}')
    on conflict (id) do nothing;
    insert into public.care_visits (organization_id, id, created_at, case_id, team_id, visit_date, time_start, time_end,
                                    services_provided, billable, status, planned_minutes_a, covered_by, cover_team_id, covered_at)
    values ('${ORG_C}', '${COVERED}', private.now() - interval '1 day', '${CASE}', '${TEAM_C}', (private.now() at time zone 'Europe/Zurich')::date + 1,
            '23:21', '23:29', array['Grundpflege'], false, 'planned', 8, '${NURSE_ID}', '${TEAM_C}', private.now())
    on conflict (id) do nothing;
    commit;`);
}

async function openField(page: Page) {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/login");
  await page.getByLabel("E-Mail").fill(NURSE);
  await page.getByLabel("Passwort").fill(PASSWORD);
  await page.getByRole("button", { name: "Anmelden" }).click();
  await page.waitForURL((url) => !url.pathname.startsWith("/login"));
  await page.goto("/field");
  await ready(page);
}
async function ready(page: Page) {
  await expect(page.getByTestId("hydration-gate").or(page.getByTestId("route-error"))).toBeVisible();
  await expect(page.getByTestId("route-error")).toHaveCount(0);
  await expect(page.getByTestId("hydration-gate")).toHaveAttribute("data-hydrated", "true");
}
const boxOf = (page: Page) => page.getByTestId("field-not-loaded");

test.describe("FIELD-DEGRADE-1b: /field when a side list cannot be read (390 px)", () => {
  test.beforeAll(() => seed());
  test.afterAll(() => {
    restoreAlerts();
    ALL.forEach(restoreRead);
  });

  for (const [name, words] of LISTS) {
    test(`${name} fails: her visits stay, and the box names the list`, async ({ page }) => {
      await openField(page);
      const cards = page.locator("article");
      const before = await cards.count();
      expect(before, "she has a visit today").toBeGreaterThan(0);
      await expect(boxOf(page)).toHaveCount(0);
      breakRead(name);
      try {
        await page.reload();
        await ready(page);
        await expect(cards).toHaveCount(before);
        await expect(boxOf(page)).toHaveCount(1);
        await expect(boxOf(page).getByRole("status")).toContainText(words);
      } finally {
        restoreRead(name);
      }
      await boxOf(page).getByRole("button", { name: "Erneut laden" }).click();
      await expect(boxOf(page)).toHaveCount(0);
      await expect(cards).toHaveCount(before);
    });
  }

  test("all of them fail at once: one box, one button of 44 px, no sideways scroll, and her day is usable", async ({ page }) => {
    await openField(page);
    const cards = page.locator("article");
    const before = await cards.count();
    ALL.forEach(breakRead);
    try {
      await page.reload();
      await ready(page);
      await expect(cards).toHaveCount(before);
      await expect(boxOf(page)).toHaveCount(1);
      await expect(page.getByTestId("visit-alerts-unavailable")).toHaveCount(0);
      for (const [, words] of LISTS) await expect(boxOf(page)).toContainText(words);
      await expect(boxOf(page)).toContainText("Seit deinem letzten Einsatz");
      await expect(boxOf(page)).toContainText("Hinweise zu Einsätzen");
      const again = page.getByRole("button", { name: "Erneut laden" });
      await expect(again).toHaveCount(1);
      expect((await again.boundingBox())!.height).toBeGreaterThanOrEqual(44);
      expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
      const [box, first] = [await boxOf(page).boundingBox(), await cards.first().boundingBox()];
      expect(box!.y + box!.height, "the box stands above her visits").toBeLessThanOrEqual(first!.y);
      // Not «the list is not approved yet»: nobody knows that now.
      await cards.first().getByRole("button", { name: "Ereignis melden" }).click();
      await expect(cards.first().getByTestId("types-not-loaded")).toBeVisible();
      await expect(page.getByTestId("no-types")).toHaveCount(0);
      // She can still say that she cannot work.
      await page.getByTestId("absence-open").click();
      await expect(page.getByTestId("absence-save")).toBeEnabled();
    } finally {
      ALL.forEach(restoreRead);
    }
  });

  // FIELD-DEGRADE-1-F1 (brief docs/agents/briefs/FIELD-DEGRADE-1-F1.md), CGR-402: an accepted cover stands only in
  // «Übernahmen im Netzwerk»; when it is missing the box says that a visit she took over may be missing. Words PROPOSED (B1).
  test("CGR-402: the covers fail, the box says a visit she took over may be missing; other lists alone do not say it", async ({ page }) => {
    const COVER_MISSING = "Auch ein Einsatz, den du übernommen hast, kann fehlen.";
    await openField(page);
    breakRead("my_covers");
    try {
      await page.reload();
      await ready(page);
      await expect(boxOf(page).getByRole("status")).toContainText(COVER_MISSING);
    } finally {
      restoreRead("my_covers");
    }
    breakRead("team_open_reports");
    breakRead("team_absences");
    try {
      await page.reload();
      await ready(page);
      await expect(boxOf(page).getByRole("status")).toContainText("Offene Berichte im Team");
      await expect(boxOf(page)).not.toContainText(COVER_MISSING);
    } finally {
      restoreRead("team_open_reports");
      restoreRead("team_absences");
    }
  });

  // UXR-483: with every list missing «Erneut laden» is fully above the tab bar (390 and 320 px); the sentence «Das steht auch
  // beim Einsatz.» is gone (default of B3) and the returned list is named «Zurückgegebene Berichte».
  for (const width of [390, 320]) {
    test(`UXR-483: every list fails at ${width} px: «Erneut laden» stands fully above the tab bar, and the box is shorter in words`, async ({ page }) => {
      await openField(page);
      await page.setViewportSize({ width, height: 844 });
      ALL.forEach(breakRead);
      try {
        await page.reload();
        await ready(page);
        await page.evaluate(() => window.scrollTo(0, 0));
        const again = boxOf(page).getByRole("button", { name: "Erneut laden" });
        const [button, bar] = [await again.boundingBox(), await page.getByTestId("tab-bar").boundingBox()];
        expect(bar, "the tab bar is there at this width").not.toBeNull();
        expect(button!.y + button!.height, `«Erneut laden» ends at ${button!.y + button!.height} px, the tab bar starts at ${bar!.y} px`)
          .toBeLessThanOrEqual(bar!.y);
        expect(button!.y, "«Erneut laden» is in the first view").toBeGreaterThanOrEqual(0);
        await expect(boxOf(page)).not.toContainText("Das steht auch beim Einsatz.");
        await expect(boxOf(page).getByRole("status")).toContainText("Nicht geladen: Zurückgegebene Berichte");
        expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
      } finally {
        ALL.forEach(restoreRead);
      }
    });
  }

  test("UXR-482/UXR-484: «Erneut laden» fails again, the box says so with the time; it works, and the focus goes to her first visit", async ({ page }) => {
    await openField(page);
    const again = page.getByRole("button", { name: "Erneut laden" });
    breakRead("my_covers");
    try {
      await page.reload();
      await ready(page);
      await expect(boxOf(page)).not.toContainText("erneut versucht");
      await again.click();
      await expect(boxOf(page).getByRole("status")).toContainText(/Um \d{2}:\d{2} erneut versucht: Das fehlt weiterhin\./);
      await expect(again).toBeFocused();
    } finally {
      restoreRead("my_covers");
    }
    await expect(page.getByTestId("todo-links"), "the fixture: nothing under «Zu erledigen»").toHaveCount(0);
    await again.click();
    await expect(boxOf(page)).toHaveCount(0);
    // UXR-484 (FIELD-DEGRADE-1-F1, replaces the focus of UXR-482): no link under «Zu erledigen», so the focus goes to her
    // first visit, not to the list that came back.
    const first = page.getByRole("list", { name: "Einsätze" }).getByRole("article").first();
    await expect(first).toBeFocused();
    await expect(first).toBeInViewport();
  });

  test("she takes an open visit, and only the read after it fails: the line that confirms it stays", async ({ page }) => {
    await openField(page);
    const section = page.getByTestId("open-in-team");
    await section.getByTestId("open-in-team-toggle").click();
    const item = section.getByTestId("open-visit").filter({ hasText: `${OPEN.start}–${OPEN.end}` });
    breakRead("team_open_visits");
    try {
      await item.getByRole("button", { name: "Übernehmen" }).click();
      await expect(boxOf(page)).toContainText("Offen im Team");
      await expect(section.getByTestId("saved-act")).toHaveText("Übernahme gespeichert.");
      await expect(section).not.toContainText("(0)");
      expect(psql(`select responsible_user_id is not null from public.care_visits where id = '${OPEN.id}'`)).toBe("t");
      await expect(page.getByRole("article", { name: new RegExp(`${OPEN.start} – ${OPEN.end}`) })).toBeVisible();
    } finally {
      restoreRead("team_open_visits");
    }
  });

  test("she types why she gives a cover back, and the covers fail: her text stays, and it cannot be sent meanwhile", async ({ page }) => {
    await openField(page);
    const form = page.getByRole("list", { name: "Meine Übernahmen" }).getByRole("listitem").filter({ hasText: "23:21" });
    const reason = form.getByRole("textbox", { name: "Grund für die Rückgabe" });
    const send = form.getByRole("button", { name: "Zurückgeben" });
    // Another list is missing already, so that «Erneut laden» is there and reads the page without leaving it.
    breakRead("team_open_reports");
    try {
      await page.reload();
      await ready(page);
      await reason.fill("Synthetisch: Termin verschoben");
      breakRead("my_covers");
      await page.getByRole("button", { name: "Erneut laden" }).click();
      await expect(boxOf(page)).toContainText("Übernahmen im Netzwerk");
      await expect(reason).toHaveValue("Synthetisch: Termin verschoben");
      await expect(send).toBeDisabled();
      await expect(page.getByTestId("cover-form-kept")).toBeVisible();
    } finally {
      restoreRead("my_covers");
      restoreRead("team_open_reports");
    }
    await page.getByRole("button", { name: "Erneut laden" }).click();
    await expect(boxOf(page)).toHaveCount(0);
    await expect(reason).toHaveValue("Synthetisch: Termin verschoben");
    await expect(send).toBeEnabled();
  });

  test("CGR-363: a visit without any alert row says «nicht geladen», never «nicht erfasst»", async ({ page }) => {
    await openField(page);
    const alerts = page.locator("article").first().getByTestId("safety-alerts");
    await expect(page.getByTestId("safety-alerts-missing")).toHaveCount(0);
    alertsWithoutRows();
    try {
      await page.reload();
      await ready(page);
      await expect(alerts.getByTestId("safety-alerts-missing")).toBeVisible();
      await expect(alerts).not.toContainText("nicht erfasst");
      await expect(boxOf(page)).toContainText("Sicherheitshinweise");
    } finally {
      restoreAlerts();
    }
    await boxOf(page).getByRole("button", { name: "Erneut laden" }).click();
    await expect(page.getByTestId("safety-alerts-missing")).toHaveCount(0);
  });
});
