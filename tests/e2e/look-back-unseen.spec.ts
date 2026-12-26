import { execFileSync } from "node:child_process";
import { expect, test, type Locator, type Page } from "@playwright/test";

// LOOK-BACK-UNSEEN (contract docs/agents/briefs/LOOK-BACK-UNSEEN.md; AUT-406, UXR-479, CGR-399; words PROPOSED by `uxa`,
// `cra` confirms; ADR-283). After «Einsatz starten» the section «Seit deinem letzten Einsatz» closes; a note that came after
// her page was loaded used to arrive in the closed section without a word (red on recovery/main in probe #2866: the two
// AUT-406 cases). Now one line under the closed title names how many entries were not on her screen; only her tap counts as
// shown. The control and her-own-note cases were green on the base and stay so. Fixture pattern of `field-degrade-look-back.spec.ts`: Testorganisation C, local Supabase only, one
// synthetic case per test so that one start does not cut the look-back of the next. The build may change the PROPOSED words
// in the matchers; the cases stay.
const NURSE = "teamc.test@navora.test";
const PASSWORD = "navora-local-only";
const ORG_C = "00000000-0000-4000-b000-000000000013";
const TEAM_C = "00000000-0000-4000-a000-000000000161";
const NURSE_ID = "00000000-0000-4000-a000-000000000960";
const COLLEAGUE_ID = "00000000-0000-4000-a000-000000000962";
const DB_URL = process.env.E2E_DB_URL ?? "postgresql://postgres:postgres@127.0.0.1:54322/postgres";
const LOCAL_DB = /^postgres(ql)?:\/\/[^@]+@(127\.0\.0\.1|localhost):54322\//;
const ONE_LINE = "1 Eintrag war vorher nicht zu sehen. Zum Lesen antippen.";
const ANY_LINE = /(Eintrag war|Einträge waren) vorher nicht zu sehen/;

function psql(sql: string): string {
  if (!LOCAL_DB.test(DB_URL)) throw new Error("LOOK-BACK-UNSEEN fixture: only the local Supabase database (port 54322)");
  return execFileSync("psql", [DB_URL, "-X", "-q", "-At", "-v", "ON_ERROR_STOP=1", "-c", sql], { encoding: "utf8" }).trim();
}

type Slot = { k: number; start: string; end: string };
const caseId = (k: number) => `00000000-0000-4000-a000-0000000fe6c${k}`;
const yesterdayId = (k: number) => `00000000-0000-4000-a000-0000000fe60${k}`;
const visitId = (k: number) => `00000000-0000-4000-a000-0000000fe61${k}`;
const nextVisitId = (k: number) => `00000000-0000-4000-a000-0000000fe64${k}`;
const firstNote = (k: number) => `00000000-0000-4000-a000-0000000fe62${k}`;
const laterNote = (k: number) => `00000000-0000-4000-a000-0000000fe63${k}`;
const SLOTS = { added: { k: 1, start: "10:31", end: "10:39" }, reload: { k: 2, start: "10:41", end: "10:49" },
  control: { k: 3, start: "10:51", end: "10:59" }, own: { k: 4, start: "11:01", end: "11:09" },
  unread: { k: 5, start: "11:11", end: "11:19" }, notLoaded: { k: 6, start: "11:41", end: "11:49" },
  readFails: { k: 7, start: "11:51", end: "11:59" } } satisfies Record<string, Slot>;
/** CGR-399: her next visit of the same client, later the same day (slot `unread` only). */
const NEXT = { start: "13:11", end: "13:19" };

const note = (s: Slot, id: string, author: string, text: string) => psql(`
  insert into public.visit_observations (organization_id, id, visit_id, case_id, team_id, author_id, recorded_at, content, for_handover, idempotency_key)
  values ('${ORG_C}', '${id}', '${yesterdayId(s.k)}', '${caseId(s.k)}', '${TEAM_C}', '${author}', private.now(), '${text}', true, gen_random_uuid())
  on conflict (id) do nothing`);
/** Whether the record holds note `id` for visit k as shown to her, in any row. */
const recorded = (s: Slot, id: string) => psql(`
  select exists (select 1 from public.handover_shown where visit_id = '${visitId(s.k)}'
                 and entries @> jsonb_build_array(jsonb_build_object('id', '${id}')))`) === "t";

function seed(s: Slot) {
  const today = `(private.now() at time zone 'Europe/Zurich')::date`;
  psql(`begin;
    insert into public.cases (organization_id, id, created_at, name, first_name, last_name, region, plz, status, urgency,
                              bedarf, care_needs, next_step, assigned_team, assigned_team_id, needs_assessment_done_at)
    values ('${ORG_C}', '${caseId(s.k)}', private.now() - interval '30 days', 'Testfall C-LBU${s.k}', 'Testfall', 'C-LBU${s.k}', 'Basel-Stadt', '4052',
            'laufend', 'mittel', 'Grundpflege', array['Grundpflege'], 'Laufende Versorgung', 'Testteam C', '${TEAM_C}', private.now() - interval '29 days')
    on conflict (id) do nothing;
    insert into public.care_visits (organization_id, id, created_at, case_id, team_id, visit_date, time_start, time_end,
                                    services_provided, billable, status, planned_minutes_a, responsible_user_id)
    values ('${ORG_C}', '${yesterdayId(s.k)}', private.now() - interval '2 days', '${caseId(s.k)}', '${TEAM_C}', ${today} - 1, '09:00', '09:08',
            array['Grundpflege'], false, 'completed', 8, '${COLLEAGUE_ID}'),
           ('${ORG_C}', '${visitId(s.k)}', private.now() - interval '1 day', '${caseId(s.k)}', '${TEAM_C}', ${today}, '${s.start}', '${s.end}',
            array['Grundpflege'], false, 'planned', 8, '${NURSE_ID}')${s.k === SLOTS.unread.k ? `,
           ('${ORG_C}', '${nextVisitId(s.k)}', private.now() - interval '1 day', '${caseId(s.k)}', '${TEAM_C}', ${today}, '${NEXT.start}', '${NEXT.end}',
            array['Grundpflege'], false, 'planned', 8, '${NURSE_ID}')` : ""}
    on conflict (id) do nothing;
    insert into public.visit_events (organization_id, visit_id, team_id, event_type, from_status, to_status, occurred_at, actor_id, command)
    select '${ORG_C}', '${yesterdayId(s.k)}', '${TEAM_C}', 'started', 'planned', 'started', (${today} - 1 + time '09:00') at time zone 'Europe/Zurich',
           '${COLLEAGUE_ID}', 'start_visit'
    where not exists (select 1 from public.visit_events where visit_id = '${yesterdayId(s.k)}' and event_type = 'started');
    commit;`);
  note(s, firstNote(s.k), COLLEAGUE_ID, `Synthetisch: LBU${s.k} schon da`);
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
async function reload(page: Page) {
  await page.reload();
  await expect(page.getByTestId("route-error")).toHaveCount(0);
  await expect(page.getByTestId("hydration-gate")).toHaveAttribute("data-hydrated", "true");
}
/** Grants of a read, to make it fail for the app's role and to give it back (as `field-degrade-look-back.spec.ts`). */
const breakRead = (name: "field_since_last" | "field_look_back_seen") => psql(`revoke execute on function public.${name}(date) from authenticated`);
const restoreRead = (name: "field_since_last" | "field_look_back_seen") => psql(`grant execute on function public.${name}(date) to authenticated`);
/** Completes visit k as the nurse herself, through the same command as the app (local database only). */
const completeAsHer = (s: Slot) => psql(`begin;
  select set_config('request.jwt.claims', json_build_object('sub', '${NURSE_ID}', 'role', 'authenticated')::text, true);
  select set_config('request.jwt.claim.sub', '${NURSE_ID}', true);
  set local role authenticated;
  select public.complete_visit('${visitId(s.k)}', gen_random_uuid());
  commit;`);
const cardOf = (page: Page, s: Slot): Locator => page.getByRole("article", { name: new RegExp(`${s.start} – ${s.end}`) });

/** Loads /field with the section open, lets `before()` write while the page stands, starts, and waits for the next read. */
async function startAfter(page: Page, s: Slot, before: () => void, arrived: string) {
  await openField(page);
  const card = cardOf(page, s);
  const section = card.getByTestId("since-last");
  await expect(section).toHaveAttribute("open", "");
  await expect(section).toContainText(`Synthetisch: LBU${s.k} schon da`);
  before();
  await card.getByRole("button", { name: "Einsatz starten" }).click();
  await expect(card.getByTestId("visit-status")).toHaveText("Gestartet");
  await expect(section).not.toHaveAttribute("open", "");
  // LOOK-BACK-UNSEEN-F1 (UXR-503): where «Einsatz abschliessen» stood before the later note arrived, if it had not yet.
  const doneBefore = (await section.getByText(ANY_LINE).count()) === 0
    ? await card.getByRole("button", { name: "Einsatz abschliessen" }).boundingBox()
    : null;
  // The next read after the start brings the later note into the closed section (text is in the DOM while closed).
  await expect(section).toContainText(arrived);
  return { card, section, doneBefore };
}

test.describe("LOOK-BACK-UNSEEN: after the start the closed section says what was not on her screen (390 px)", () => {
  test.beforeAll(() => Object.values(SLOTS).forEach(seed));

  test("AUT-406 / UXR-479 [red]: a colleague's note added after loading is named under the closed title; only her tap counts", async ({ page }) => {
    const s = SLOTS.added;
    const { section, doneBefore } = await startAfter(page, s, () => note(s, laterNote(s.k), COLLEAGUE_ID, "Synthetisch: LBU1 kam später"), "Synthetisch: LBU1 kam später");
    expect(recorded(s, laterNote(s.k)), "[control] the start did not record the later note").toBe(false);
    const line = section.getByText(ONE_LINE);
    await expect(line, "[red] the line stands under the closed title").toBeVisible();
    // LOOK-BACK-UNSEEN-F1 (UXR-503, TEAM-FOLLOWUPS): when the line arrived by a later read, it moved the controls down.
    // Name what now stands under her finger at the old place of «Einsatz abschliessen»; it must not be another button
    // that writes (then space would have to be reserved). Recorded as an annotation for the `uxa` gate.
    if (doneBefore) {
      const x = doneBefore.x + doneBefore.width / 2;
      const y = doneBefore.y + doneBefore.height / 2;
      const under = await page.evaluate(([px, py]) => {
        const el = document.elementFromPoint(px, py)?.closest("button, a, summary, input, select, textarea");
        return el ? { tag: el.tagName.toLowerCase(), name: (el.getAttribute("aria-label") ?? el.textContent ?? "").trim().slice(0, 80) } : null;
      }, [x, y] as const);
      const movedBy = ((await cardOf(page, s).getByRole("button", { name: "Einsatz abschliessen" }).boundingBox())?.y ?? doneBefore.y) - doneBefore.y;
      test.info().annotations.push({ type: "UXR-503", description: `moved by ${Math.round(movedBy)} px; under the old place: ${under ? `${under.tag} «${under.name}»` : "no control"}` });
      const writesInOneTap = under?.tag === "button" && under.name !== "Einsatz abschliessen";
      expect(writesInOneTap, `UXR-503: another button under her finger: ${JSON.stringify(under)}`).toBe(false);
    }
    // The buttons of the running visit come with the line in the same render, and nothing moves them after it.
    const done = cardOf(page, s).getByRole("button", { name: "Einsatz abschliessen" });
    const first = await done.boundingBox();
    await page.waitForTimeout(1500);
    expect((await done.boundingBox())?.y, "the button did not move").toBe(first?.y);
    // UXR-480: the summary keeps the browser's arrow, as «Zeiten ansehen und korrigieren» does (no flex).
    const display = (sel: Locator) => sel.evaluate((el) => getComputedStyle(el).display);
    expect(await display(section.locator("summary"))).toBe("list-item");
    // Screen reader: the line is part of the summary's name (no live region).
    await expect(section.locator("summary")).toContainText(ONE_LINE);
    await expect(section.locator("[aria-live]")).toHaveCount(0);
    expect(recorded(s, laterNote(s.k)), "a line on the screen records nothing").toBe(false);
    // At 320 px the line stands in full under the title.
    await page.setViewportSize({ width: 320, height: 640 });
    await expect(line).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth), "no sideways scroll").toBeLessThanOrEqual(0);
    await page.setViewportSize({ width: 390, height: 844 });
    await section.locator("summary").click();
    await expect(section.getByText("Synthetisch: LBU1 kam später")).toBeVisible();
    await expect(section.getByText(ANY_LINE)).toHaveCount(0);
    await expect.poll(() => recorded(s, laterNote(s.k)), "[control] her tap records it").toBe(true);
  });

  test("AUT-406 [red]: after a reload before her tap the line stands with the same number; after her tap it does not come back", async ({ page }) => {
    const s = SLOTS.reload;
    const { card } = await startAfter(page, s, () => note(s, laterNote(s.k), COLLEAGUE_ID, "Synthetisch: LBU2 kam später"), "Synthetisch: LBU2 kam später");
    await reload(page);
    const section = card.getByTestId("since-last");
    await expect(section).not.toHaveAttribute("open", "");
    await expect(section.getByText(ONE_LINE), "[red] the line survives the reload").toBeVisible();
    await section.locator("summary").click();
    await expect.poll(() => recorded(s, laterNote(s.k))).toBe(true);
    await reload(page);
    await expect(card.getByTestId("since-last").getByText(ANY_LINE)).toHaveCount(0);
  });

  test("control: everything was on her screen at the start, the section closes without a line", async ({ page }) => {
    const s = SLOTS.control;
    const { section } = await startAfter(page, s, () => undefined, `Synthetisch: LBU${s.k} schon da`);
    await expect(section.getByText(ANY_LINE)).toHaveCount(0);
  });

  test("control: a note she wrote herself after loading never makes the line appear", async ({ page }) => {
    const s = SLOTS.own;
    const { section } = await startAfter(page, s, () => note(s, laterNote(s.k), NURSE_ID, "Synthetisch: LBU4 eigene Notiz"), `Synthetisch: LBU${s.k} schon da`);
    // Her own entries are not listed in her look-back (CGR-397, pgTAP 247 (5)), so there is no arrival to wait for; the
    // build pins this case on the rule (unit) and here only checks that no line appears.
    await expect(section.getByText(ANY_LINE)).toHaveCount(0);
  });
  test("CGR-399: she does not tap and completes; nothing is recorded, and her next visit lists the note as older", async ({ page }) => {
    const s = SLOTS.unread;
    const { section } = await startAfter(page, s, () => note(s, laterNote(s.k), COLLEAGUE_ID, "Synthetisch: LBU5 kam später"), "Synthetisch: LBU5 kam später");
    await expect(section.getByText(ONE_LINE)).toBeVisible();
    completeAsHer(s);
    expect(recorded(s, laterNote(s.k)), "no row of the record names the note").toBe(false);
    await reload(page);
    const next = page.getByRole("article", { name: new RegExp(`${NEXT.start} – ${NEXT.end}`) });
    const look = next.getByTestId("since-last");
    await expect(look).toHaveAttribute("open", "");
    const entry = look.locator("li").filter({ hasText: "Synthetisch: LBU5 kam später" });
    const hint = entry.getByTestId("since-last-missed");
    await expect(hint).toHaveText("Von früher, vielleicht neu für dich");
    // UXR-481: one line at 320 px.
    await page.setViewportSize({ width: 320, height: 640 });
    const box = await hint.boundingBox();
    const lineHeight = await hint.evaluate((el) => parseFloat(getComputedStyle(el).lineHeight));
    expect(box!.height, "the hint takes one line at 320 px").toBeLessThan(lineHeight * 1.5);
  });

  test("not loaded at the start: after the next read the line names every entry not hers; her tap shows them", async ({ page }) => {
    const s = SLOTS.notLoaded;
    await openField(page);
    const card = cardOf(page, s);
    breakRead("field_since_last");
    try {
      await reload(page);
      await expect(card.getByTestId("since-last-missing")).toBeVisible();
      await card.getByRole("button", { name: "Einsatz starten" }).click();
      await expect(card.getByTestId("visit-status")).toHaveText("Gestartet");
    } finally {
      restoreRead("field_since_last");
    }
    await reload(page);
    const section = card.getByTestId("since-last");
    await expect(section).not.toHaveAttribute("open", "");
    await expect(section.getByText(ONE_LINE)).toBeVisible();
    await section.locator("summary").click();
    await expect(section.getByText(`Synthetisch: LBU${s.k} schon da`)).toBeVisible();
    await expect(section.getByText(ANY_LINE)).toHaveCount(0);
    await expect.poll(() => recorded(s, firstNote(s.k))).toBe(true);
  });

  test("the record of what was shown cannot be read: every entry not hers counts as unseen, never as shown", async ({ page }) => {
    const s = SLOTS.readFails;
    const { card } = await startAfter(page, s, () => undefined, `Synthetisch: LBU${s.k} schon da`);
    // Everything was on her screen at the start: no line.
    await expect(card.getByTestId("since-last").getByText(ANY_LINE)).toHaveCount(0);
    breakRead("field_look_back_seen");
    try {
      await reload(page);
      const section = card.getByTestId("since-last");
      await expect(section).not.toHaveAttribute("open", "");
      await expect(section.getByText(ONE_LINE), "the page says more, never «nothing new»").toBeVisible();
      await section.locator("summary").click();
      await expect(section.getByText(ANY_LINE)).toHaveCount(0);
    } finally {
      restoreRead("field_look_back_seen");
    }
    await reload(page);
    await expect(card.getByTestId("since-last").getByText(ANY_LINE)).toHaveCount(0);
  });
});
