import { expect, test, type Browser, type Page } from "@playwright/test";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import {
  ASSIST_BS,
  KOLLEGIN_BS,
  PFLEGE_BS,
  TEAM_S,
  createCase,
  firstFreeSlot,
} from "./support/team2-fixture";
import { farSlotCandidates, nearSlotCandidates, ops1DayMonth, TEAM2_VISIT_MINUTES, type DaySlot } from "./support/team2-slots";

// TEAM-2 (brief docs/agents/briefs/TEAM-2.md, option C; acceptance A1–A3): absence and release inside one team, as one
// chain, in Testorganisation S (the seed's simulation organisation: QUAL1 decides with the PROPOSED matrix, synthetic).
// No product change: this spec proves what exists (ABS1 0046/0048, QUAL1-10 0121, OPS1 0019/0044).
//
//   A1  the care assistant (assistbs) is responsible for a C-only visit (QUAL1: C1 «E» for pflegehelfer_srk); she
//       records her absence on /field at 390 px → the visit is gone from her list and appears exactly once in «Offen im
//       Team»; the registered nurse (pflegebs) takes it with one tap at 390 px → it is hers (read back as her, RLS).
//   A2  a visit with A minutes, responsible kolleginbs, starting within 24 h; she records her absence → nobody takes
//       it → it stays open in «Offen im Team» for the team and Operations of the organisation sees the OPS1 exception
//       «Einsatz ohne Verantwortliche» for it, which closes only with its cause (closable false).
//   A3  for that A-minutes visit: the care assistant is not offered it (no «Übernehmen», QUAL1 A1 «-» for
//       pflegehelfer_srk) and the database refuses her take (`not_qualified`, QUAL1-10); a nurse of another organisation
//       (pflege.test, org A) neither sees it nor can take it; the client account of org S (kundebs) cannot take it.
//
// Isolation: the spec runs after every other spec that uses Testorganisation S (file order); its slots are chosen so no
// person is absent, inside a live take window or busy at that time (support/team2-fixture.ts firstFreeSlot). Clean-up
// in afterAll through the commands: both absences withdrawn, both visits removed («Testlauf beendet»). The case stays
// (local and CI database only; the seed never reaches staging, ADR-190).
// Absence data: period and person only; NAVORA stores no reason (0046 comment, TEAM-2 open question 1).

const PASSWORD = "navora-local-only";
const NURSE = "pflegebs.test@navora.test";
const ASSISTANT = "assistbs.test@navora.test";
const COLLEAGUE = "kolleginbs.test@navora.test";
const OPS = "opsbs.test@navora.test";
const CLIENT = "kundebs.test@navora.test"; // client account of org S, no organisation membership
const OTHER_ORG_NURSE = "pflege.test@navora.test"; // org A, Testteam Nord

// Letters only (a person's name holds no digits); one per run of the file.
const LAST = `Teamzwei${Date.now().toString(36).replace(/\d/g, (d) => String.fromCharCode(97 + Number(d)))}`;

type Planned = { id: string; slot: DaySlot };
const state: { caseId?: string; a1?: Planned; a2?: Planned; absences: { email: string; id: string }[] } = { absences: [] };

async function signIn(page: Page, email: string) {
  await page.goto("/login");
  await page.getByLabel("E-Mail").fill(email);
  await page.getByLabel("Passwort").fill(PASSWORD);
  await page.getByRole("button", { name: "Anmelden" }).click();
  await page.waitForURL((url) => !url.pathname.startsWith("/login"));
}

async function phone(browser: Browser, email: string): Promise<Page> {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const page = await context.newPage();
  await signIn(page, email);
  return page;
}

/** The stored facts, read and written through the API as the signed-in synthetic person (anon key + her session; RLS). */
async function asPerson(email: string): Promise<SupabaseClient> {
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_ANON_KEY;
  if (!url || !key) throw new Error("SUPABASE_URL and SUPABASE_ANON_KEY of the local stack are needed");
  const db = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
  const { error } = await db.auth.signInWithPassword({ email, password: PASSWORD });
  if (error) throw new Error(`sign-in for ${email} failed: ${error.message}`);
  return db;
}

async function planAs(db: SupabaseClient, caseId: string, slot: DaySlot, minutes: { a: number; c: number }, responsible: string): Promise<string> {
  const { data, error } = await db.rpc("plan_visit", {
    p_case_id: caseId, p_visit_date: slot.day, p_time_start: slot.from, p_time_end: slot.to,
    p_minutes_a: minutes.a, p_minutes_b: 0, p_minutes_c: minutes.c, p_needs_assessment: false,
    p_responsible_user_id: responsible, p_idempotency_key: crypto.randomUUID(),
  });
  expect(error, `plan_visit ${slot.day} ${slot.from}`).toBeNull();
  const res = data as { result?: string; reason?: string; visit_id?: string } | null;
  expect(res?.result, `plan_visit ${slot.day} ${slot.from}: ${JSON.stringify(res)}`).toBe("ok");
  const { data: rows, error: readError } = await db.from("care_visits").select("id")
    .eq("case_id", caseId).eq("visit_date", slot.day).eq("time_start", `${slot.from}:00`);
  expect(readError).toBeNull();
  expect(rows, "the planned visit is read back once").toHaveLength(1);
  return (rows as { id: string }[])[0].id;
}

async function responsibleOf(db: SupabaseClient, visitId: string): Promise<string | null | undefined> {
  const { data, error } = await db.from("care_visits").select("responsible_user_id").eq("id", visitId).maybeSingle();
  expect(error).toBeNull();
  return (data as { responsible_user_id: string | null } | null)?.responsible_user_id;
}

async function openRows(db: SupabaseClient, day: string, visitId: string) {
  const { data, error } = await db.rpc("team_open_visits", { p_from: day });
  expect(error).toBeNull();
  return ((data ?? []) as { visit_id: string; may_take: boolean }[]).filter((r) => r.visit_id === visitId);
}

/** Records her own absence for one whole day through the /field dialog («Ich kann nicht arbeiten»), at 390 px. */
async function recordOwnAbsence(page: Page, userId: string, day: string) {
  await page.goto(`/field?datum=${day}`);
  const absence = page.getByTestId("absence");
  const open = absence.getByTestId("absence-open");
  await expect(open).toBeInViewport();
  await open.click();
  const form = absence.getByRole("form", { name: "Abwesenheit erfassen" });
  await form.locator("select[name=who]").selectOption(`${TEAM_S}|${userId}`);
  await expect(form.getByLabel(/Grund|Begründung|Notiz/), "no reason is asked").toHaveCount(0);
  await form.getByLabel("Von", { exact: true }).fill(day);
  await form.getByLabel("Bis", { exact: true }).fill(day);
  await form.getByTestId("absence-save").click();
  await expect(form).toHaveCount(0);
  await expect(absence.getByTestId("command-error")).toHaveCount(0);
}

/** Her own live absence ids (team_absences, RLS: her teams only). */
async function ownAbsenceIds(email: string): Promise<string[]> {
  const db = await asPerson(email);
  const { data, error } = await db.rpc("team_absences");
  expect(error).toBeNull();
  return ((data ?? []) as { absence_id: string; is_me: boolean }[]).filter((a) => a.is_me).map((a) => a.absence_id);
}

/** Records the absence ids that appeared since `before` (this spec's own), for the clean-up. */
async function rememberNewAbsences(email: string, before: string[]) {
  const added = (await ownAbsenceIds(email)).filter((id) => !before.includes(id));
  expect(added.length, `${email}: her absence is stored`).toBeGreaterThan(0);
  for (const id of added) state.absences.push({ email, id });
}

const card = (page: Page, slot: DaySlot) =>
  page.getByRole("list", { name: "Einsätze" }).getByRole("article", { name: new RegExp(`${slot.from} – ${slot.to}.*${LAST}`) });

// The /field day list is the team's day (field_visits: every visit of her teams); a card names who is responsible in
// its «Verantwortlich» row: «du», «Teammitglied», or «noch niemand – im Team klären» (field-client.tsx Row).
const RELEASED = "noch niemand – im Team klären";
const responsibleRow = (page: Page, slot: DaySlot) =>
  card(page, slot).locator("div").filter({ has: page.locator("dt", { hasText: /^Verantwortlich$/ }) }).locator("dd");

async function openInTeam(page: Page) {
  const team = page.getByTestId("open-in-team");
  await expect(team).toBeVisible();
  const toggle = team.getByTestId("open-in-team-toggle");
  if ((await toggle.count()) && (await toggle.getAttribute("aria-expanded")) === "false") await toggle.click();
  return team;
}

const openEntry = (team: ReturnType<Page["getByTestId"]>, slot: DaySlot) =>
  team.getByTestId("open-visit").filter({ hasText: `${slot.from}–${slot.to}` }).filter({ hasText: LAST });

test.describe.configure({ mode: "serial" });

test.beforeAll(async () => {
  const now = Date.now();
  state.caseId = createCase(LAST);
  const nurse = await asPerson(NURSE);
  const farSlot = firstFreeSlot(farSlotCandidates(now), [PFLEGE_BS, ASSIST_BS]);
  state.a1 = { slot: farSlot, id: await planAs(nurse, state.caseId, farSlot, { a: 0, c: TEAM2_VISIT_MINUTES }, ASSIST_BS) };
  const nearSlot = firstFreeSlot(nearSlotCandidates(now), [PFLEGE_BS, ASSIST_BS, KOLLEGIN_BS]);
  state.a2 = { slot: nearSlot, id: await planAs(nurse, state.caseId, nearSlot, { a: TEAM2_VISIT_MINUTES, c: 0 }, KOLLEGIN_BS) };
});

test.afterAll(async () => {
  // Withdraw first (a withdrawn absence hands back what was not taken), then remove both visits. Best effort, named.
  for (const a of state.absences) {
    const db = await asPerson(a.email);
    const { error } = await db.rpc("change_absence", {
      p_absence_id: a.id, p_withdraw: true, p_until: null as unknown as string, p_until_time: null as unknown as string,
      p_idempotency_key: crypto.randomUUID(),
    });
    if (error) console.warn(`TEAM-2 clean-up: absence ${a.id} not withdrawn: ${error.message}`);
  }
  const nurse = await asPerson(NURSE);
  for (const v of [state.a1, state.a2]) {
    if (!v) continue;
    const { data, error } = await nurse.rpc("remove_planned_visit", {
      p_visit_id: v.id, p_reason: "Testlauf beendet (TEAM-2 e2e)", p_idempotency_key: crypto.randomUUID(),
    });
    if (error || (data as { result?: string } | null)?.result !== "ok") {
      console.warn(`TEAM-2 clean-up: visit ${v.id} not removed: ${error?.message ?? JSON.stringify(data)}`);
    }
  }
});

test("TEAM-2 A1 at 390 px: the care assistant's absence releases her visit once into «Offen im Team»; a colleague takes it with one tap", async ({ browser }) => {
  const { slot, id } = state.a1!;

  // Her day before: the visit is hers.
  const assistant = await phone(browser, ASSISTANT);
  await assistant.goto(`/field?datum=${slot.day}`);
  await expect(card(assistant, slot), "A1: the planned visit is in her day").toHaveCount(1);
  await expect(responsibleRow(assistant, slot), "A1: she is responsible before").toHaveText("du");

  const before = await ownAbsenceIds(ASSISTANT);
  await recordOwnAbsence(assistant, ASSIST_BS, slot.day);
  await rememberNewAbsences(ASSISTANT, before);
  await assistant.reload();
  // A1 «no longer has it»: the card stays in the team's day, no longer hers (the list is the team's day, not hers).
  await expect(responsibleRow(assistant, slot), "A1: the absent care assistant is no longer responsible").toHaveText(RELEASED);
  const team = await openInTeam(assistant);
  // She may still see it as open for the team, but never with «Übernehmen» (she is absent at its time).
  await expect(openEntry(team, slot).getByRole("button", { name: "Übernehmen" })).toHaveCount(0);
  await assistant.context().close();

  // Stored fact as the registered nurse (RLS): nobody responsible, listed exactly once, she may take it.
  const nurseDb = await asPerson(NURSE);
  expect(await responsibleOf(nurseDb, id), "A1: released (nobody responsible)").toBeNull();
  const rows = await openRows(nurseDb, slot.day, id);
  expect(rows, "A1: exactly once in team_open_visits").toHaveLength(1);
  expect(rows[0].may_take, "A1: the registered nurse may take it").toBe(true);

  // The registered nurse at 390 px: exactly once in «Offen im Team», one tap.
  const nurse = await phone(browser, NURSE);
  await nurse.goto(`/field?datum=${slot.day}`);
  const open = await openInTeam(nurse);
  const entry = openEntry(open, slot);
  await expect(entry, "A1: the released visit appears exactly once").toHaveCount(1);
  await entry.getByRole("button", { name: "Übernehmen" }).click();
  await expect(openEntry(open, slot), "A1: taken, no longer open").toHaveCount(0);
  await expect(open.getByTestId("command-error")).toHaveCount(0);
  await expect(responsibleRow(nurse, slot), "A1: the visit is now hers").toHaveText("du");
  expect(await nurse.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
  await nurse.context().close();
  expect(await responsibleOf(nurseDb, id), "A1: stored as hers").toBe(PFLEGE_BS);
});

test("TEAM-2 A2/A3: a released A-minutes visit nobody takes stays open and flagged; the care assistant, another organisation and the client account cannot take it", async ({ browser }) => {
  const { slot, id } = state.a2!;

  // kolleginbs records her own absence for the visit's day.
  const colleague = await phone(browser, COLLEAGUE);
  await colleague.goto(`/field?datum=${slot.day}`);
  await expect(responsibleRow(colleague, slot), "A2: she is responsible before").toHaveText("du");
  const before = await ownAbsenceIds(COLLEAGUE);
  await recordOwnAbsence(colleague, KOLLEGIN_BS, slot.day);
  await rememberNewAbsences(COLLEAGUE, before);
  await colleague.reload();
  await expect(responsibleRow(colleague, slot), "A2: the absent nurse is no longer responsible").toHaveText(RELEASED);
  await colleague.context().close();

  // A3 (QUAL1): the care assistant is not offered it on /field …
  const assistant = await phone(browser, ASSISTANT);
  await assistant.goto(`/field?datum=${slot.day}`);
  const team = assistant.getByTestId("open-in-team");
  if (await team.count()) {
    const expanded = await openInTeam(assistant);
    await expect(openEntry(expanded, slot).getByRole("button", { name: "Übernehmen" }), "A3: no «Übernehmen» for the care assistant").toHaveCount(0);
    await expect(expanded.getByTestId("open-visit-next").filter({ hasText: LAST })).toHaveCount(0);
  }
  await assistant.context().close();
  // … the database says so, and refuses her take.
  const assistantDb = await asPerson(ASSISTANT);
  const asRows = await openRows(assistantDb, slot.day, id);
  for (const r of asRows) expect(r.may_take, "A3: may_take false for the care assistant (QUAL1)").toBe(false);
  const refused = await assistantDb.rpc("take_open_visit", { p_visit_id: id, p_idempotency_key: crypto.randomUUID() });
  expect(refused.error).toBeNull();
  expect((refused.data as { result?: string } | null)?.result, "A3: QUAL1-10 refuses the care assistant").toBe("not_qualified");

  // A3: a nurse of another organisation neither sees nor takes it.
  const other = await phone(browser, OTHER_ORG_NURSE);
  await other.goto(`/field?datum=${slot.day}`);
  await expect(other.getByTestId("tab-bar")).toBeVisible();
  await expect(other.locator("body"), "A3: nothing of the other organisation's client").not.toContainText(LAST);
  await other.context().close();
  const otherDb = await asPerson(OTHER_ORG_NURSE);
  expect(await openRows(otherDb, slot.day, id), "A3: not in her open list").toHaveLength(0);
  const otherTake = await otherDb.rpc("take_open_visit", { p_visit_id: id, p_idempotency_key: crypto.randomUUID() });
  // CGR-335 minor (cra 2026-12-06 00:47): an explicit refusal, never a transport error that merely is «not ok».
  expect(otherTake.error, "A3: the call itself succeeds for another organisation").toBeNull();
  expect((otherTake.data as { result?: string } | null)?.result, "A3: another organisation is rejected (not a member)").toBe("rejected");

  // A3: the client account cannot take it.
  const clientDb = await asPerson(CLIENT);
  const clientTake = await clientDb.rpc("take_open_visit", { p_visit_id: id, p_idempotency_key: crypto.randomUUID() });
  expect(clientTake.error, "A3: the call itself succeeds for the client account").toBeNull();
  expect((clientTake.data as { result?: string } | null)?.result, "A3: the client account is rejected (not a member)").toBe("rejected");

  // Nothing above changed it: still nobody responsible.
  const nurseDb = await asPerson(NURSE);
  expect(await responsibleOf(nurseDb, id), "A2: still uncovered after the refusals").toBeNull();

  // A2: the team still sees it open (the registered nurse could take it, she does not).
  const nurse = await phone(browser, NURSE);
  await nurse.goto(`/field?datum=${slot.day}`);
  const open = await openInTeam(nurse);
  await expect(openEntry(open, slot), "A2: still open for the team").toHaveCount(1);
  await expect(openEntry(open, slot).getByRole("button", { name: "Übernehmen" })).toHaveCount(1);
  await nurse.context().close();

  // A2: Operations of org S sees the OPS1 exception for it, which closes only with its cause.
  const opsDb = await asPerson(OPS);
  const { data: exceptions, error } = await opsDb.rpc("operations_exceptions");
  expect(error).toBeNull();
  const mine = ((exceptions ?? []) as { exception_key: string; closable: boolean | null }[])
    .filter((e) => e.exception_key === `visit_uncovered:${id}`);
  expect(mine, "A2: one OPS1 uncovered exception for the visit").toHaveLength(1);
  expect(mine[0].closable, "A2: not closable by hand (CGR-22)").toBe(false);
  const ops = await browser.newPage();
  await signIn(ops, OPS);
  await ops.goto("/operations");
  const flagged = ops.getByTestId("exception").filter({ hasText: "Einsatz ohne Verantwortliche" })
    .filter({ hasText: `${ops1DayMonth(slot.day)} ${slot.from}` });
  await expect(flagged, "A2: visible on the exception list").toHaveCount(1);
  await expect(flagged.getByTestId("exception-closes-with-cause")).toBeVisible();
  await ops.close();
});
