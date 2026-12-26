import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { NOT_LOADED_RELOAD_LABEL } from "@/components/feedback/NotLoaded";
import * as W from "@/features/field/not-loaded";

// FIELD-DEGRADE-1b (contract docs/agents/briefs/FIELD-DEGRADE-1.md, ADR-272): a side list of /field that could not be read is
// named in one box and never looks like «nothing there». Synthetic values. The real path: tests/e2e/field-degrade.spec.ts.
type Answer = { data: unknown; error: { code: string; message: string } | null };
const FAILED: Answer = { data: null, error: { code: "57014", message: "canceling statement due to statement timeout" } };
const EMPTY: Answer = { data: [], error: null };
/** Which reads fail, by function or table name. */
let failing = new Set<string>();
const logged: string[] = [];
const answerOf = (name: string) => Promise.resolve(failing.has(name) ? FAILED : name === "team_memberships" ? MEMBERS : EMPTY);
const MEMBERS: Answer = { data: [{ team_id: "t", user_id: "me", teams: { name: "Team A" } }], error: null };
const table = (name: string) => {
  const chain: Record<string, unknown> = {};
  for (const step of ["select", "eq", "in", "order"]) chain[step] = () => chain;
  chain.then = (yes: (a: Answer) => unknown, no: (e: unknown) => unknown) => answerOf(name).then(yes, no);
  return chain;
};
vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({ revalidatePath: () => undefined }));
vi.mock("@/lib/auth/session", () => ({ requireUser: async () => ({ supabase: { rpc: answerOf, from: table }, user: { id: "me" } }) }));
vi.mock("@/lib/log", () => ({ logEvent: (_level: string, name: string) => logged.push(name), errorFields: () => ({}) }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: () => undefined, push: () => undefined }), usePathname: () => "/field" }));
beforeEach(() => {
  failing = new Set();
  logged.length = 0;
});
const count = (html: string, text: string) => html.split(text).length - 1;

describe("the reads", () => {
  it.each([
    ["field_countersign_queue", "getCountersignQueue"], ["field_returned_reports", "getReturnedReports"], ["team_open_reports", "getTeamOpenReports"],
  ] as const)("%s: a failure is said and logged; an empty list is an empty list", async (name, fn) => {
    const q = await import("@/features/field/queries");
    expect(await q[fn]()).toEqual({ rows: [], unavailable: false });
    failing.add(name);
    expect(await q[fn]()).toEqual({ rows: [], unavailable: true });
    expect(logged).toHaveLength(1);
  });

  it("the numbers and the list of event types are null, not 0 and not empty", async () => {
    const { getOpenTeamOfferCount } = await import("@/features/field/queries");
    const { getQualityEventTypes } = await import("@/features/quality/queries");
    expect([await getOpenTeamOfferCount(), await getQualityEventTypes()]).toEqual([0, []]);
    failing = new Set(["team_offers", "quality_event_types"]);
    expect([await getOpenTeamOfferCount(), await getQualityEventTypes()]).toEqual([null, null]);
  });

  it.each(["cover_offers", "my_covers"])("covers: %s fails, so neither half is shown as if it were all", async (name) => {
    const { getCover } = await import("@/features/cover/queries");
    expect(await getCover()).toEqual({ offers: [], mine: [] });
    failing.add(name);
    expect(await getCover()).toBeNull();
  });

  it("absences: one of three reads fails, the other two stay", async () => {
    const { getAbsenceView } = await import("@/features/absence/queries");
    const me = [{ teamId: "t", teamName: "Team A", userId: "me", name: "Ich", isMe: true }];
    expect(await getAbsenceView("2027-01-06")).toEqual({ absences: [], open: [], colleagues: me });
    for (const [name, want] of [
      ["team_absences", { absences: null, open: [], colleagues: me }],
      ["team_open_visits", { absences: [], open: null, colleagues: me }],
      ["team_memberships", { absences: [], open: [], colleagues: null }],
    ] as const) {
      failing = new Set([name]);
      expect(await getAbsenceView("2027-01-06"), name).toEqual(want);
    }
  });
});

describe("CGR-363: a visit of a case without any alert row", () => {
  const visit = (id: string, case_id: string | null, visit_date = "2027-01-06") => ({ visit_id: id, case_id, visit_date });
  it("is found; with a row, without a case, or before the first category it is not", () => {
    expect(W.visitsWithoutAlerts([visit("a", "c"), visit("b", "c"), visit("d", null), visit("e", "c", "2026-10-23")], [{ visit_id: "b" }])).toEqual(["a"]);
  });
  it("the first day is the one of migration 0073", () => {
    const sql = readFileSync("supabase/migrations/20261021000073_door1_safety_alert_categories_and_values.sql", "utf8");
    expect(sql).toContain(`'access_arrangement', 1, 'Schlüssel- und Zugangsregelung', 'organisational', date '${W.ALERTS_SINCE}'`);
  });
});

const VISIT = {
  visit_id: "v1", case_id: "c1", team_id: "t", team_name: "Team A", client_name: "Testfall 01", visit_date: "2027-01-06", time_start: "08:00", time_end: "08:30",
  status: "planned", events: [], services_provided: ["Grundpflege"], care_needs: [], care_goals: [], address: "Testweg 1", plz: "4051", ort: "Basel",
  planned_minutes_a: null, planned_minutes_b: null, planned_minutes_c: null, responsible_me: true, responsible_set: true, suspended: false,
};
const ALERT = { visit_id: "v1", case_id: "c1", category_code: "access_arrangement", category_label: "Zugang", category_class: "organisational", help_text: null, refuses_codes: true, value: null };
async function field(extra: Record<string, unknown>) {
  const { default: FieldClient } = await import("@/app/(protected)/field/field-client");
  return renderToStaticMarkup(createElement(FieldClient, {
    day: "2027-01-06", today: "2027-01-06", isToday: true, previousDay: "2027-01-05", nextDay: "2027-01-07", renderedAt: Date.parse("2027-01-06T06:00:00Z"),
    visits: [VISIT], notes: [], reports: [], quality: [], qualityTypes: [], statusNotes: [], countersign: [], cover: { offers: [], mine: [] }, sinceLast: [],
    safetyAlerts: [ALERT], signals: { rows: [], unavailable: false, notCurrentOrgs: [] },
    absence: { today: "2027-01-06", absences: [], open: [], colleagues: [{ teamId: "t", teamName: "Team A", userId: "me", name: "Ich", isMe: true }] },
    ...extra,
  } as never));
}
const ALL: W.FieldMissing[] = [...(Object.keys(W.FIELD_LIST_NAME) as W.FieldList[]), "visitAlerts", "safetyAlerts", "sinceLast", "colleagues", "qualityTypes"];

describe("/field", () => {
  it("control: nothing is missing, so no box, and the page looks as before", async () => {
    const html = await field({});
    expect(html).not.toMatch(/nicht geladen|field-not-loaded|visit-alerts-unavailable/);
    expect(html).toContain("Ich kann nicht arbeiten");
    expect(html).toContain("nicht erfasst");
  });

  it("everything fails at once: her visit stays, one box, one button, and every list is named", async () => {
    const html = await field({
      notLoaded: ALL, sinceLastMissing: ["v1"], alertsMissing: ["v1"], safetyAlerts: [], cover: null, qualityTypes: null,
      absence: { today: "2027-01-06", absences: null, open: null, colleagues: null },
    });
    expect(html).toContain("Testfall 01");
    expect(html).toContain("Einsatz starten");
    expect(count(html, 'data-testid="field-not-loaded"')).toBe(1);
    expect(html).not.toContain('data-testid="visit-alerts-unavailable"');
    expect(count(html, NOT_LOADED_RELOAD_LABEL)).toBe(1);
    expect(html).toContain("Nicht geladen: Zurückgegebene Berichte · Zur Gegenzeichnung · Zu bestätigen: Bedarfsabklärung · Anfragen an dein Team · Offen im Team · Übernahmen im Netzwerk · Offene Berichte im Team · Abwesenheiten im Team");
    for (const line of [W.SAFETY_ALERTS_BOX, W.COLLEAGUES_NOT_LOADED, W.COLLEAGUES_HINT, W.QUALITY_TYPES_NOT_LOADED]) expect(html).toContain(line);
    for (const gone of ["Offen im Team (0)", 'data-testid="cover"', 'data-testid="absence-list"', "Nichts Neues"]) expect(html, gone).not.toContain(gone);
  });

  it("only the hint list fails: its own notice, as before", async () => {
    const html = await field({ notLoaded: ["visitAlerts"] });
    expect(html).toContain('data-testid="visit-alerts-unavailable"');
    expect(html).not.toContain("field-not-loaded");
  });

  it("CGR-363: the card says «nicht geladen», never «nicht erfasst», and the intake note stays", async () => {
    const alerts = (html: string) => html.slice(html.indexOf('data-testid="safety-alerts"'), html.indexOf("</section>", html.indexOf('data-testid="safety-alerts"')));
    const missing = alerts(await field({ notLoaded: ["safetyAlerts"], alertsMissing: ["v1"], safetyAlerts: [] }));
    expect(missing).toContain(W.SAFETY_ALERTS_NOT_LOADED);
    expect(missing).toContain(">nicht geladen<");
    expect(missing).not.toContain("nicht erfasst");
    const note = alerts(await field({
      notLoaded: ["safetyAlerts"], alertsMissing: ["v1"], safetyAlerts: [],
      doorNotes: [{ visit_id: "v1", case_id: "c1", access_notes: "Synthetisch: Klingel links", language_notes: null, intake_on: "2026-12-01" }],
    }));
    expect(note).toContain("Synthetisch: Klingel links");
    expect(note).toContain(W.SAFETY_ALERTS_NOT_LOADED);
  });

  it("a step without an answer and a list that is missing: nothing is called «neu geladen» or «unverändert»", async () => {
    const { default: InterruptedAlert } = await import("@/app/(protected)/field/interrupted-alert");
    const html = (notLoaded: boolean) => renderToStaticMarkup(createElement(InterruptedAlert, { interruption: { kind: "take", key: "before" }, currentKey: "[]", notLoaded }));
    expect(html(false)).toContain("neu geladen");
    expect(html(true)).toContain("ist nicht bestätigt");
    expect(html(true)).not.toMatch(/ist neu geladen|unverändert/);
  });
});

it("UXR-482: the line after a second failure names the time of that read, in Swiss time", () => {
  expect(W.triedAgainText(Date.parse("2027-01-06T19:31:00Z"))).toBe("Um 20:31 erneut versucht: Das fehlt weiterhin.");
});

it("no word of the notice claims that a list is empty or names a cause nobody knows", () => {
  const words = W.fieldNoticeLines(ALL).flatMap((l) => [l.text, l.hint ?? ""]).join(" ");
  expect(words).not.toMatch(/keine |nichts |nicht erfasst|Verbindung|Datenbank/i);
  expect(W.fieldNoticeLines([])).toEqual([]);
});

describe("UXR-487 (FIELD-DEGRADE-1-F1, ADR-279 point 12): missing safety alerts and missing look-back share one box", () => {
  /** The class attribute of the element with this test id, without its outer margin (the place on the card). */
  const boxClass = (html: string, testId: string) => {
    const m = html.match(new RegExp(`<(div|section)[^>]*data-testid="${testId}"[^>]*>`));
    expect(m, testId).not.toBeNull();
    const cls = (m as RegExpMatchArray)[0].match(/class="([^"]*)"/)?.[1] ?? "";
    return cls.split(/\s+/).filter((c) => c && !/^m[trblxy]?-/.test(c)).sort().join(" ");
  };

  it("both have the same look: same tone, border and background classes", async () => {
    const html = await field({ notLoaded: ["safetyAlerts", "sinceLast"], alertsMissing: ["v1"], safetyAlerts: [], sinceLastMissing: ["v1"] });
    const alerts = boxClass(html, "safety-alerts-missing");
    expect(alerts).toBe(boxClass(html, "since-last-missing"));
    for (const c of ["rounded-xl", "border", "border-amber-600", "bg-amber-50", "text-amber-900"]) expect(alerts.split(" "), c).toContain(c);
    expect(html).toMatch(/data-testid="safety-alerts-missing" data-tone="warning"/);
  });

  it("the place stays: the alerts box is inside the safety-alert section, ahead of its rows, and adds no button", async () => {
    const html = await field({ notLoaded: ["safetyAlerts"], alertsMissing: ["v1"], safetyAlerts: [] });
    const start = html.indexOf('data-testid="safety-alerts"');
    const box = html.indexOf('data-testid="safety-alerts-missing"');
    expect(start).toBeGreaterThan(-1);
    expect(box).toBeGreaterThan(start);
    expect(box).toBeLessThan(html.indexOf("</section>", start));
    expect(count(html, NOT_LOADED_RELOAD_LABEL)).toBe(1);
    expect(html).toContain(W.SAFETY_ALERTS_NOT_LOADED);
    expect(html).toContain(W.SAFETY_ALERTS_HINT);
  });
});
